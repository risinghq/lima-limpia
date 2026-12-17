import Foundation
import LimaKit
import Observation

/// Sign-in, sign-up and sign-out. The session itself lives in SessionStore.
@MainActor
@Observable
final class AccountModel {
  private(set) var session: Session?
  private(set) var busy = false
  private(set) var error: String?

  private let api: LimaApi
  private let store: SessionStore

  init(api: LimaApi, store: SessionStore) {
    self.api = api
    self.store = store
    session = store.session
  }

  func signIn(email: String, password: String) {
    run(signingUp: false) { try await self.api.signIn(email: email.trimmed, password: password) }
  }

  func signUp(name: String, email: String, password: String) {
    run(signingUp: true) { try await self.api.signUp(name: name.trimmed, email: email.trimmed, password: password) }
  }

  /// Runs before the server ends the session, while the token still authorizes requests.
  var beforeSignOut: (@MainActor () async -> Void)?

  /// The session ends on the server first: the request needs the token that `end` clears.
  func signOut() {
    guard !busy else { return }
    busy = true
    Task {
      defer { busy = false }
      await beforeSignOut?()
      await api.signOut()
      end()
    }
  }

  /// Drops the session without calling the server, for a token the server already refused.
  func end() {
    store.save(nil)
    session = nil
  }

  func clearError() {
    error = nil
  }

  private func run(signingUp: Bool, _ call: @escaping () async throws -> Session) {
    guard !busy else { return }
    busy = true
    error = nil
    Task {
      defer { busy = false }
      do {
        let session = try await call()
        store.save(session)
        self.session = session
      } catch {
        self.error = Failure(error).authMessage(signingUp: signingUp)
      }
    }
  }
}

extension String {
  var trimmed: String { trimmingCharacters(in: .whitespacesAndNewlines) }
}
