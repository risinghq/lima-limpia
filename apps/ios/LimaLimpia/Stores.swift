import Foundation
import LimaKit
import os
import Security

/// The signed-in session. The token also sits behind a lock, so the API client reads it from any thread.
@MainActor
final class SessionStore {
  private let token = OSAllocatedUnfairLock<String?>(initialState: nil)
  private let account = "session"
  private let service = "sh.rising.limalimpia.citizen"

  private(set) var session: Session?

  init() {
    let saved = load()
    session = saved
    token.withLock { $0 = saved?.token }
  }

  /// The closure LimaApi calls before each request.
  nonisolated var tokenReader: @Sendable () -> String? {
    { [token] in token.withLock { $0 } }
  }

  func save(_ session: Session?) {
    self.session = session
    token.withLock { $0 = session?.token }
    let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: account]
    SecItemDelete(query as CFDictionary)
    guard let session, let data = try? JSONEncoder().encode(session) else { return }
    var item = query
    item[kSecValueData as String] = data
    item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
    SecItemAdd(item as CFDictionary, nil)
  }

  private func load() -> Session? {
    let query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: account,
      kSecReturnData as String: true,
    ]
    var result: AnyObject?
    guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess, let data = result as? Data else { return nil }
    return try? JSONDecoder().decode(Session.self, from: data)
  }
}

/// A Codable value kept in UserDefaults as JSON.
@MainActor
final class Stored<Value: Codable> {
  private let key: String
  private let defaults: UserDefaults

  init(_ key: String, defaults: UserDefaults = .standard) {
    self.key = key
    self.defaults = defaults
  }

  var value: Value? {
    get { defaults.data(forKey: key).flatMap { try? JSONDecoder().decode(Value.self, from: $0) } }
    set {
      if let newValue, let data = try? JSONEncoder().encode(newValue) {
        defaults.set(data, forKey: key)
      } else {
        defaults.removeObject(forKey: key)
      }
    }
  }
}
