import Foundation
import LimaKit
import Observation

/// The map tab: routes, live trucks, the selected route and the citizen's pickup point.
@MainActor
@Observable
final class CitizenModel {
  private(set) var routes: [Route] = []
  private(set) var positions: [TruckPosition] = []
  private(set) var selectedId: String?
  private(set) var route: RouteDetail?
  /// Nil until the first answer for the current pickup arrives.
  private(set) var arrivals: [Arrival]?
  private(set) var picking = false
  private(set) var locating = false
  /// The last request failed, so what shows may be old.
  private(set) var stale = false
  var notice: String?

  private(set) var pickup: LatLng? {
    didSet { pickupStore.value = pickup }
  }

  private let api: LimaApi
  private let locator: Locator
  private let pickupStore = Stored<LatLng>("pickup")

  init(api: LimaApi, locator: Locator) {
    self.api = api
    self.locator = locator
    pickup = pickupStore.value
  }

  /// Refreshes trucks every 10 s and arrivals every third tick, until the task is cancelled.
  func poll() async {
    var tick = 0
    while !Task.isCancelled {
      if routes.isEmpty, let loaded = await attempt({ try await self.api.routes() }) { routes = loaded }
      if let loaded = await attempt({ try await self.api.positions() }) { positions = loaded }
      if tick > 0, tick % 3 == 0 { await refreshArrivals() }
      tick += 1
      try? await Task.sleep(for: .seconds(10))
    }
  }

  func selectRoute(_ id: String) {
    selectedId = id
    route = nil
    picking = false
    Task {
      guard let detail = await attempt({ try await self.api.route(id: id) }) else { return }
      guard selectedId == id else { return }
      if let detail {
        route = detail
      } else if !stale {
        selectedId = nil
        notice = "Esta ruta ya no está activa."
      }
    }
  }

  func closeRoute() {
    selectedId = nil
    route = nil
  }

  func startPicking() {
    closeRoute()
    picking = true
  }

  func cancelPicking() {
    picking = false
  }

  func pick(_ point: LatLng) {
    picking = false
    setPickup(point)
  }

  func locate() {
    guard !locating else { return }
    locating = true
    Task {
      defer { locating = false }
      do {
        setPickup(try await locator.locate())
      } catch {
        picking = true
        notice = "No pudimos ubicarte. Toca tu calle en el mapa."
      }
    }
  }

  func trucks(on routeId: String) -> [TruckPosition] {
    positions.filter { $0.routeId == routeId }
  }

  /// Trucks that are on their way to the pickup point draw larger on the map.
  var approachingTruckIds: Set<String> {
    var ids = Set<String>()
    for arrival in arrivals ?? [] {
      if case let .approaching(truckId, _, _) = arrival.status { ids.insert(truckId) }
    }
    return ids
  }

  private func setPickup(_ point: LatLng) {
    pickup = point
    arrivals = nil
    Task { await refreshArrivals() }
  }

  private func refreshArrivals() async {
    guard let point = pickup else { return }
    guard let loaded = await attempt({ try await self.api.arrivals(at: point) }) else { return }
    if pickup == point { arrivals = loaded }
  }

  private func attempt<T>(_ call: @escaping () async throws -> T) async -> T? {
    do {
      let value = try await call()
      stale = false
      return value
    } catch {
      stale = true
      return nil
    }
  }
}
