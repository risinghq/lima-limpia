import Foundation

/// A run of consecutive stops on one street, and where it starts along the path, 0 to 1.
public struct StreetStep: Hashable, Sendable {
  public var name: String
  public var fraction: Double
}

public enum StreetTimeline {
  /// The streets a route visits in order. Consecutive stops on the same street merge into one
  /// step; a stop with no street name becomes "Punto N". Each step's fraction compares directly
  /// with a truck's `progress`, which the API measures the same way: length along the path.
  public static func steps(path: [LatLng], stops: [Stop]) -> [StreetStep] {
    var steps: [StreetStep] = []
    for (index, stop) in stops.enumerated() {
      let street = stop.streetName?.trimmingCharacters(in: .whitespaces) ?? ""
      let name = street.isEmpty ? "Punto \(index + 1)" : street
      if steps.last?.name != name {
        steps.append(StreetStep(name: name, fraction: fractionAlong(path, stop.point)))
      }
    }
    return steps
  }

  /// Where along `path` the spot nearest to `point` lies, as a fraction of the path's length.
  public static func fractionAlong(_ path: [LatLng], _ point: LatLng) -> Double {
    guard path.count >= 2 else { return 0 }
    // An equirectangular projection around the point: exact enough within a district.
    let metersPerLat = 111_320.0
    let metersPerLng = metersPerLat * cos(point.lat * .pi / 180)
    func x(_ p: LatLng) -> Double { (p.lng - point.lng) * metersPerLng }
    func y(_ p: LatLng) -> Double { (p.lat - point.lat) * metersPerLat }

    var travelled = 0.0
    var bestDistance = Double.greatestFiniteMagnitude
    var bestAt = 0.0
    for (a, b) in zip(path, path.dropFirst()) {
      let dx = x(b) - x(a)
      let dy = y(b) - y(a)
      let length = hypot(dx, dy)
      let t = length == 0 ? 0 : min(max((-x(a) * dx - y(a) * dy) / (length * length), 0), 1)
      let distance = hypot(x(a) + t * dx, y(a) + t * dy)
      if distance < bestDistance {
        bestDistance = distance
        bestAt = travelled + t * length
      }
      travelled += length
    }
    return travelled == 0 ? 0 : bestAt / travelled
  }
}
