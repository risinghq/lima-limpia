import CoreLocation
import LimaKit

enum LocatorError: Error {
  case denied
  case unavailable
}

/// One location fix on demand. Asks for permission the first time.
@MainActor
final class Locator: NSObject {
  private let manager = CLLocationManager()
  private var authorization: CheckedContinuation<Void, Never>?
  private var fix: CheckedContinuation<CLLocation, any Error>?

  override init() {
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
  }

  func locate() async throws -> LatLng {
    if manager.authorizationStatus == .notDetermined {
      await withCheckedContinuation { continuation in
        authorization = continuation
        manager.requestWhenInUseAuthorization()
      }
    }
    switch manager.authorizationStatus {
    case .denied, .restricted: throw LocatorError.denied
    default: break
    }
    // A second call while one is pending fails the first rather than leaking it.
    fix?.resume(throwing: LocatorError.unavailable)
    let location = try await withCheckedThrowingContinuation { continuation in
      fix = continuation
      manager.requestLocation()
    }
    return LatLng(location.coordinate.latitude, location.coordinate.longitude)
  }
}

extension Locator: @preconcurrency CLLocationManagerDelegate {
  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    guard manager.authorizationStatus != .notDetermined else { return }
    authorization?.resume()
    authorization = nil
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let location = locations.last else { return }
    fix?.resume(returning: location)
    fix = nil
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: any Error) {
    fix?.resume(throwing: LocatorError.unavailable)
    fix = nil
  }
}
