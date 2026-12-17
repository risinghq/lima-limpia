@preconcurrency import FirebaseCore
@preconcurrency import FirebaseMessaging
import LimaKit
import SwiftUI
import UserNotifications

@main
struct LimaLimpiaApp: App {
  @UIApplicationDelegateAdaptor private var delegate: AppDelegate

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(delegate.app.citizen)
        .environment(delegate.app.account)
        .environment(delegate.app.report)
        .environment(delegate.app.quiz)
        .environment(delegate.app.alerts)
        .tint(Palette.primary)
    }
  }
}

/// Owns the app state, because push tokens and notifications arrive through the delegate.
final class AppDelegate: NSObject, UIApplicationDelegate, MessagingDelegate, UNUserNotificationCenterDelegate {
  let app = AppState()

  func application(_: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    // Each deployment supplies its own Firebase project; without one the alert stays hidden.
    if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
      FirebaseApp.configure()
      Messaging.messaging().delegate = self
      UNUserNotificationCenter.current().delegate = self
      app.alerts.start()
    }
    return true
  }

  func application(_: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    app.alerts.apnsRegistered(deviceToken)
  }

  func application(_: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: any Error) {
    app.alerts.apnsFailed(error)
  }

  nonisolated func messaging(_: Messaging, didReceiveRegistrationToken token: String?) {
    guard let token else { return }
    Task { @MainActor in self.app.alerts.tokenChanged(token) }
  }

  /// iOS hides a notification that arrives while the app is open unless the delegate asks for it.
  nonisolated func userNotificationCenter(_: UNUserNotificationCenter, willPresent _: UNNotification) async -> UNNotificationPresentationOptions {
    [.banner, .list, .sound]
  }
}

/// Builds the services once and wires each model to the ones it needs.
@MainActor
final class AppState {
  let citizen: CitizenModel
  let account: AccountModel
  let report: ReportModel
  let alerts: ArrivalAlerts
  let quiz = QuizModel()

  init() {
    let sessions = SessionStore()
    let api = LimaApi(baseURL: Self.apiBaseURL, token: sessions.tokenReader)
    let locator = Locator()
    citizen = CitizenModel(api: api, locator: locator)
    account = AccountModel(api: api, store: sessions)
    report = ReportModel(api: api, locator: locator, account: account)
    alerts = ArrivalAlerts(api: api, citizen: citizen, account: account)
    account.beforeSignOut = { [alerts] in await alerts.signOut() }
  }

  /// A debug build reads `LIMA_API_URL` from the scheme's environment, so the simulator can
  /// call a local API. ATS lets plain http through to localhost and bare IP addresses.
  private static var apiBaseURL: URL {
    #if DEBUG
      if let value = ProcessInfo.processInfo.environment["LIMA_API_URL"], let url = URL(string: value) {
        return url
      }
    #endif
    return LimaApi.production
  }
}

struct RootView: View {
  @Environment(QuizModel.self) private var quiz
  @State private var quizOpen = false

  var body: some View {
    TabView {
      MapScreen()
        .tabItem { Label("Mapa", systemImage: "map") }
      ReportScreen()
        .tabItem { Label("Reportar", systemImage: "flag") }
      ProfileScreen(onQuiz: {
        quiz.restart()
        quizOpen = true
      })
      .tabItem { Label("Perfil", systemImage: "person") }
    }
    .fullScreenCover(isPresented: $quizOpen) {
      QuizScreen(onClose: { quizOpen = false })
    }
  }
}
