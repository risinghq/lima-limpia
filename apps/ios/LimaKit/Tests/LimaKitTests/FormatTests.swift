import Foundation
import Testing
@testable import LimaKit

private func instant(_ iso: String) -> Date { ISO8601DateFormatter().date(from: iso)! }

// Wednesday 2026-12-16, 22:30 in Lima (UTC-5).
private let now = instant("2026-12-17T03:30:00Z")

@Test func passTimesReadAsTodayTomorrowOrAWeekdayInLimaTime() {
  #expect(Format.dayAndTime(instant("2026-12-17T04:10:00Z"), now: now) == "hoy ~23:10")
  #expect(Format.dayAndTime(instant("2026-12-17T12:00:00Z"), now: now) == "mañana ~07:00")
  #expect(Format.dayAndTime(instant("2026-12-18T12:00:00Z"), now: now) == "el viernes ~07:00")
}

@Test func eachArrivalStatusGetsItsOwnHeadline() {
  func arrival(_ status: Arrival.Status) -> Arrival {
    Arrival(routeId: "r", routeName: "Ruta 4", municipalityName: "Miraflores", distanceM: 80, status: status)
  }
  let approaching = Format.arrivalText(arrival(.approaching(truckId: "t", truckName: "Camión 2", etaMinutes: 6)), now: now)
  let arriving = Format.arrivalText(arrival(.approaching(truckId: "t", truckName: "Camión 2", etaMinutes: 1)), now: now)
  let scheduled = Format.arrivalText(arrival(.scheduled(nextPassAt: instant("2026-12-17T12:00:00Z"))), now: now)

  #expect(approaching == ("Camión a ~6 min", "Camión 2 · Ruta 4"))
  #expect(arriving.headline == "El camión está llegando")
  #expect(scheduled == ("Pasa mañana ~07:00", "Ruta 4"))
}

@Test func schedulesGroupTheDaysThatShareAStartTimeMondayFirst() {
  let schedules = [(0, "19:00"), (5, "07:00"), (1, "07:00"), (3, "07:00")].map { Schedule(dayOfWeek: $0, startTime: $1) }

  #expect(Format.scheduleSummary(schedules) == "Lun, Mié, Vie · 07:00 / Dom · 19:00")
}

@Test func reportTimesAndTruckAgesReadInLimaTime() {
  #expect(Format.dateAndTime(instant("2026-12-17T14:30:00Z")) == "17 dic, 09:30")
  #expect(Format.age(now.addingTimeInterval(-20), now: now) == "hace 20 s")
  #expect(Format.age(now.addingTimeInterval(-200), now: now) == "hace 3 min")
}

@Test func searchMatchesRouteAndDistrictWordsRegardlessOfAccentsAndCase() {
  func route(_ name: String, _ district: String) -> Route {
    Route(id: name, name: name, durationMinutes: 90, municipalityName: district, schedules: [])
  }
  let routes = [route("Ruta Centro", "San Martín de Porres"), route("Ruta Playa", "Miraflores")]

  #expect(filterRoutes(routes, query: "martin centro").map(\.name) == ["Ruta Centro"])
  #expect(filterRoutes(routes, query: "MIRA").map(\.name) == ["Ruta Playa"])
  #expect(filterRoutes(routes, query: "  ") == routes)
}
