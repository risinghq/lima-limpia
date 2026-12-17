import Foundation

public enum ReportPlace: Sendable {
  case pickup, here
}

/// A report being written. `problem` says why it cannot go out yet.
public struct ReportDraft: Hashable, Sendable {
  public static let maxDescription = 500
  public static let minOther = 10

  public var type: IssueType = .missedCollection
  public var description = ""
  public var place: ReportPlace = .pickup
  public var pickup: LatLng?
  /// Where the phone was when the citizen chose "here"; nil until a fix arrives.
  public var here: LatLng?

  public init() {}

  public var point: LatLng? { place == .pickup ? pickup : here }

  public var problem: String? {
    if description.count > Self.maxDescription { return "Usa como máximo \(Self.maxDescription) caracteres." }
    if type == .other && description.trimmingCharacters(in: .whitespacesAndNewlines).count < Self.minOther {
      return "Cuéntanos qué pasó en al menos \(Self.minOther) caracteres."
    }
    if point == nil {
      return place == .pickup ? "Marca tu punto de recojo en el mapa o usa dónde estás." : "Aún no tenemos tu ubicación."
    }
    return nil
  }
}

/// The sign-in or sign-up fields. Each error is nil when its field is fine.
public struct AuthFields: Hashable, Sendable {
  public static let minPassword = 8

  public var signingUp = false
  public var name = ""
  public var email = ""
  public var password = ""

  public init() {}

  public var nameError: String? {
    signingUp && name.trimmingCharacters(in: .whitespaces).count < 2 ? "Escribe tu nombre." : nil
  }

  public var emailError: String? {
    let email = email.trimmingCharacters(in: .whitespaces)
    return email.wholeMatch(of: /[^@\s]+@[^@\s]+\.[^@\s]+/) == nil ? "Escribe un correo válido." : nil
  }

  public var passwordError: String? {
    if password.isEmpty { return "Escribe tu contraseña." }
    if signingUp && password.count < Self.minPassword { return "Usa al menos \(Self.minPassword) caracteres." }
    return nil
  }

  public var isValid: Bool { nameError == nil && emailError == nil && passwordError == nil }
}
