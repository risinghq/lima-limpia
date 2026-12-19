import Foundation

public struct LatLng: Hashable, Sendable, Codable {
  public var lat: Double
  public var lng: Double

  public init(_ lat: Double, _ lng: Double) {
    self.lat = lat
    self.lng = lng
  }
}

/// A weekly pass. `dayOfWeek` counts from Sunday = 0; `startTime` is "HH:mm" in Lima time.
public struct Schedule: Hashable, Sendable {
  public var dayOfWeek: Int
  public var startTime: String

  public init(dayOfWeek: Int, startTime: String) {
    self.dayOfWeek = dayOfWeek
    self.startTime = startTime
  }
}

public struct Route: Hashable, Sendable, Identifiable {
  public var id: String
  public var name: String
  public var durationMinutes: Int
  public var municipalityName: String
  public var schedules: [Schedule]

  public init(id: String, name: String, durationMinutes: Int, municipalityName: String, schedules: [Schedule]) {
    self.id = id
    self.name = name
    self.durationMinutes = durationMinutes
    self.municipalityName = municipalityName
    self.schedules = schedules
  }
}

public struct Stop: Hashable, Sendable {
  public var order: Int
  public var point: LatLng
  public var name: String
  public var arrivalOffsetMinutes: Int
  public var windowMinutes: Int

  public init(order: Int, point: LatLng, name: String, arrivalOffsetMinutes: Int, windowMinutes: Int) {
    self.order = order
    self.point = point
    self.name = name
    self.arrivalOffsetMinutes = arrivalOffsetMinutes
    self.windowMinutes = windowMinutes
  }
}

public struct RouteDetail: Hashable, Sendable {
  public var route: Route
  public var stops: [Stop]

  public init(route: Route, stops: [Stop]) {
    self.route = route
    self.stops = stops
  }
}

public struct TruckPosition: Hashable, Sendable, Identifiable {
  public var routeId: String
  public var truckId: String
  public var truckName: String
  public var point: LatLng
  public var heading: Double?
  public var recordedAt: Date
  /// How far along its route the truck is, from 0 to 1.
  public var progress: Double

  public var id: String { truckId }

  public init(routeId: String, truckId: String, truckName: String, point: LatLng, heading: Double?, recordedAt: Date, progress: Double) {
    self.routeId = routeId
    self.truckId = truckId
    self.truckName = truckName
    self.point = point
    self.heading = heading
    self.recordedAt = recordedAt
    self.progress = progress
  }
}

public struct Arrival: Hashable, Sendable, Identifiable {
  public enum Status: Hashable, Sendable {
    case approaching(truckId: String, truckName: String, etaMinutes: Int)
    case passed
    case scheduled(nextPassAt: Date)
    case unscheduled
  }

  public var routeId: String
  public var routeName: String
  public var municipalityName: String
  /// Distance from the pickup point to the route, in metres.
  public var distanceM: Int
  public var status: Status

  public var id: String { routeId }

  public init(routeId: String, routeName: String, municipalityName: String, distanceM: Int, status: Status) {
    self.routeId = routeId
    self.routeName = routeName
    self.municipalityName = municipalityName
    self.distanceM = distanceM
    self.status = status
  }
}

public enum IssueType: String, CaseIterable, Sendable {
  case missedCollection = "missed_collection"
  case illegalDumping = "illegal_dumping"
  case other

  public var label: String {
    switch self {
    case .missedCollection: "Recolección perdida"
    case .illegalDumping: "Vertido ilegal"
    case .other: "Otro"
    }
  }
}

public enum IssueStatus: String, Sendable {
  case open
  case inProgress = "in_progress"
  case resolved

  public var label: String {
    switch self {
    case .open: "Abierto"
    case .inProgress: "En proceso"
    case .resolved: "Resuelto"
    }
  }
}

public struct IssueReport: Hashable, Sendable, Identifiable {
  public var id: String
  public var type: IssueType
  public var status: IssueStatus
  public var description: String?
  public var point: LatLng
  public var createdAt: Date

  public init(id: String, type: IssueType, status: IssueStatus, description: String?, point: LatLng, createdAt: Date) {
    self.id = id
    self.type = type
    self.status = status
    self.description = description
    self.point = point
    self.createdAt = createdAt
  }
}

public struct Session: Hashable, Sendable, Codable {
  public var token: String
  public var name: String
  public var email: String

  public init(token: String, name: String, email: String) {
    self.token = token
    self.name = name
    self.email = email
  }
}

/// The server answered with a status the caller must handle. A network failure is thrown as the
/// transport's own error instead.
public struct ApiError: Error, Hashable, Sendable {
  public var status: Int

  public init(status: Int) {
    self.status = status
  }
}
