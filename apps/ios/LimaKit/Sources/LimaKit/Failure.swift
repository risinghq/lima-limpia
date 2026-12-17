import Foundation
import OpenAPIRuntime

#if canImport(FoundationNetworking)
  import FoundationNetworking
#endif

/// Why a call failed, in the terms the screens explain to the citizen.
public enum Failure: Hashable, Sendable {
  /// The server answered with this status.
  case status(Int)
  /// The phone could not reach the server.
  case offline
  /// The server answered with something the app cannot read.
  case other

  public init(_ error: any Error) {
    // The generated client wraps transport and decoding errors in ClientError.
    let error = (error as? ClientError)?.underlyingError ?? error
    if let api = error as? ApiError {
      self = .status(api.status)
    } else if error is URLError {
      self = .offline
    } else {
      self = .other
    }
  }

  /// The message for a failed sign-in or sign-up.
  public func authMessage(signingUp: Bool) -> String {
    switch self {
    case .status(401): "Correo o contraseña incorrectos."
    case .status(422) where signingUp: "Ya existe una cuenta con ese correo. Inicia sesión."
    case .status(429): "Demasiados intentos. Espera un momento e intenta de nuevo."
    case .status(400..<500): "Revisa tus datos e intenta de nuevo."
    case .offline: "Sin conexión. Revisa tu internet e intenta de nuevo."
    default: "No pudimos conectar con el servidor. Intenta de nuevo."
    }
  }

  /// The message for a failed report call. `fallback` names what failed.
  public func reportMessage(fallback: String) -> String {
    switch self {
    case .status(401): "Tu sesión venció. Inicia sesión de nuevo."
    case .status(403): "Esta cuenta no puede enviar reportes. Usa una cuenta de vecino."
    case .status(413): "La foto pesa demasiado. Elige otra."
    case .status(429): "Demasiados intentos. Espera un momento."
    case .offline: "Sin conexión. Revisa tu internet e intenta de nuevo."
    default: fallback
    }
  }

  /// The message for a failed switch of the truck alert.
  public var alertMessage: String {
    switch self {
    case .status(401): "Tu sesión venció. Inicia sesión de nuevo."
    case .offline: "Sin conexión. Revisa tu internet e intenta de nuevo."
    default: "No pudimos cambiar el aviso. Intenta de nuevo."
    }
  }

  /// The session token is no longer valid, so the app should forget it.
  public var endsSession: Bool { self == .status(401) }
}
