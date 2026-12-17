@preconcurrency import FirebaseCore
@preconcurrency import FirebaseMessaging
import LimaKit
import Observation
import UIKit
import UserNotifications

/// The "truck is 10 minutes away" alert. The server sends it to every push token whose
/// citizen has a home within reach of the route, so turning it on stores the token and
/// the pickup point on the account.
@MainActor
@Observable
final class ArrivalAlerts {
  /// The token the server holds for this phone, or nil while alerts are off.
  private(set) var token: String? {
    didSet { tokenStore.value = token }
  }

  private(set) var busy = false
  private(set) var denied = false
  private(set) var error: String?

  var enabled: Bool { token != nil }

  /// A build without GoogleService-Info.plist has no Firebase project, so no alerts.
  var available: Bool { FirebaseApp.app() != nil }

  private let api: LimaApi
  private let citizen: CitizenModel
  private let account: AccountModel
  private let tokenStore = Stored<String>("pushToken")
  private var syncedHome: LatLng?
  private var apnsWaiters: [CheckedContinuation<Void, any Error>] = []

  init(api: LimaApi, citizen: CitizenModel, account: AccountModel) {
    self.api = api
    self.citizen = citizen
    self.account = account
    token = tokenStore.value
    syncedHome = citizen.pickup
  }

  /// Keeps the account's home in step with the pickup point while alerts are on.
  func start() {
    guard available else { return }
    withObservationTracking {
      _ = citizen.pickup
    } onChange: {
      Task { @MainActor in
        self.pickupChanged()
        self.start()
      }
    }
  }

  func setEnabled(_ on: Bool) {
    guard !busy else { return }
    busy = true
    error = nil
    Task {
      defer { busy = false }
      do {
        if on { try await enable() } else { try await disable() }
      } catch {
        let failure = Failure(error)
        if failure.endsSession { account.end() }
        self.error = failure.alertMessage
      }
    }
  }

  /// Drops this phone's token before the account signs out, so alerts stop with the account.
  func signOut() async {
    guard let token else { return }
    _ = try? await api.removePushToken(token)
    await forget()
  }

  /// FCM issued a new token; the server must learn it while alerts are on.
  func tokenChanged(_ newToken: String) {
    guard let token, token != newToken, account.session != nil else { return }
    self.token = newToken
    Task { _ = try? await api.registerPushToken(newToken) }
  }

  func apnsRegistered(_ deviceToken: Data) {
    Messaging.messaging().apnsToken = deviceToken
    resumeApnsWaiters(with: .success(()))
  }

  func apnsFailed(_ error: any Error) {
    resumeApnsWaiters(with: .failure(error))
  }

  private func enable() async throws {
    guard let point = citizen.pickup else { return }
    let granted = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
    denied = !granted
    guard granted else { return }
    try await registerWithApns()
    let messaging = Messaging.messaging()
    messaging.isAutoInitEnabled = true
    let token = try await messaging.token()
    try await api.registerPushToken(token)
    try await api.updateHomeLocation(point)
    syncedHome = point
    self.token = token
  }

  /// Throws when the server cannot drop the token, so the switch stays on.
  private func disable() async throws {
    guard let token else { return }
    do {
      try await api.removePushToken(token)
    } catch let error as ApiError where error.status == 401 {}
    await forget()
  }

  private func forget() async {
    let messaging = Messaging.messaging()
    messaging.isAutoInitEnabled = false
    try? await messaging.deleteToken()
    token = nil
  }

  /// FCM cannot issue a token until APNs has given this phone one.
  private func registerWithApns() async throws {
    if Messaging.messaging().apnsToken != nil { return }
    try await withCheckedThrowingContinuation { continuation in
      apnsWaiters.append(continuation)
      UIApplication.shared.registerForRemoteNotifications()
    }
  }

  private func resumeApnsWaiters(with result: Result<Void, any Error>) {
    let waiters = apnsWaiters
    apnsWaiters = []
    for waiter in waiters { waiter.resume(with: result) }
  }

  private func pickupChanged() {
    guard enabled, let point = citizen.pickup, point != syncedHome else { return }
    syncedHome = point
    Task { _ = try? await api.updateHomeLocation(point) }
  }
}
