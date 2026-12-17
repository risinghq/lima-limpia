import LimaKit
import SwiftUI

/// One route in the map panel: when it reaches the pickup point, its trucks, its streets in
/// order and its weekly schedule.
struct RouteSheet: View {
  @Environment(CitizenModel.self) private var citizen
  let routeId: String
  let now: Date
  @State private var tab = Tab.arrivals

  enum Tab: String, CaseIterable {
    case arrivals = "Llegadas"
    case streets = "Calles"
    case schedule = "Horarios"
  }

  var body: some View {
    let summary = citizen.route?.route ?? citizen.routes.first { $0.id == routeId }
    let trucks = citizen.trucks(on: routeId)
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .top, spacing: 4) {
        Button(action: citizen.closeRoute) {
          Image(systemName: "chevron.backward")
            .font(.body.weight(.semibold))
            .frame(width: 44, height: 44)
        }
        .accessibilityLabel("Volver")
        VStack(alignment: .leading, spacing: 2) {
          Text(summary?.name ?? "").font(.title3.weight(.semibold))
          Text([summary?.municipalityName, summary.map { "~\($0.durationMinutes) min de recorrido" }].compactMap(\.self).joined(separator: " · "))
            .font(.subheadline)
            .foregroundStyle(Palette.onSurfaceVariant)
        }
        .padding(.top, 10)
        Spacer(minLength: 8)
        if !trucks.isEmpty { LiveBadge().padding(.top, 12) }
      }
      .padding(.leading, 4)
      .padding(.trailing, 20)
      .padding(.bottom, 8)

      if let route = citizen.route {
        Picker("Vista", selection: $tab) {
          ForEach(Tab.allCases, id: \.self) { Text($0.rawValue) }
        }
        .pickerStyle(.segmented)
        .padding(.horizontal, 16)
        .padding(.bottom, 4)
        switch tab {
        case .arrivals: ArrivalsTab(routeId: routeId, trucks: trucks, now: now)
        case .streets: StreetsTab(route: route, trucks: trucks)
        case .schedule: ScheduleTab(route: route.route, now: now)
        }
      } else {
        ProgressView().frame(maxWidth: .infinity).padding(24)
      }
    }
  }
}

private struct ArrivalsTab: View {
  @Environment(CitizenModel.self) private var citizen
  let routeId: String
  let trucks: [TruckPosition]
  let now: Date

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("En tu punto de recojo").font(.subheadline.weight(.medium))
      if citizen.pickup == nil {
        Text("Marca tu calle en el inicio para ver cuándo pasa.")
      } else if let arrivals = citizen.arrivals {
        if let arrival = arrivals.first(where: { $0.routeId == routeId }) {
          ArrivalLine(arrival: arrival, now: now, prominent: true)
        } else {
          Text("Esta ruta no pasa a menos de 200 m de tu punto.")
        }
      } else {
        ProgressView().padding(8)
      }
    }
    .padding(.horizontal, 20)
    .padding(.vertical, 12)

    Text("Camiones")
      .font(.subheadline.weight(.medium))
      .padding(.horizontal, 20)
      .padding(.top, 8)
    if trucks.isEmpty {
      Hint("Ningún camión hace esta ruta ahora.")
    } else {
      ForEach(trucks) { truck in
        VStack(alignment: .leading, spacing: 2) {
          Text(truck.truckName)
          Text("Lleva \(Int((truck.progress * 100).rounded())) % del recorrido · \(Format.age(truck.recordedAt, now: now))")
            .font(.subheadline)
            .foregroundStyle(Palette.onSurfaceVariant)
            .monospacedDigit()
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 10)
        .accessibilityElement(children: .combine)
      }
    }
  }
}

private struct StreetsTab: View {
  let route: RouteDetail
  let trucks: [TruckPosition]

  var body: some View {
    let steps = StreetTimeline.steps(path: route.path, stops: route.stops.sorted { $0.order < $1.order })
    // The furthest truck sets what is done: a street behind it has been collected.
    let progress = trucks.map(\.progress).max()
    if steps.isEmpty {
      Hint("Esta ruta no tiene calles registradas.")
    } else {
      Text(progress == nil ? "Orden en que pasa el camión" : "Punto lleno: el camión ya pasó por esa calle")
        .font(.caption)
        .foregroundStyle(Palette.onSurfaceVariant)
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
      ForEach(Array(steps.enumerated()), id: \.offset) { _, step in
        let passed = progress.map { step.fraction <= $0 } ?? false
        HStack(spacing: 16) {
          Circle()
            .strokeBorder(Palette.primary, lineWidth: 2)
            .background(Circle().fill(passed ? Palette.primary : .clear))
            .frame(width: 12, height: 12)
          Text(step.name)
            .foregroundStyle(passed ? Palette.onSurfaceVariant : Palette.onSurface)
        }
        .padding(.horizontal, 24)
        .padding(.vertical, 10)
        .accessibilityElement(children: .combine)
        .accessibilityValue(passed ? "Ya pasó" : "")
      }
    }
  }
}

private struct ScheduleTab: View {
  let route: Route
  let now: Date

  var body: some View {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = Format.lima
    let today = calendar.component(.weekday, from: now) - 1
    return ForEach(Format.weekOrder, id: \.self) { day in
      let times = route.schedules.filter { $0.dayOfWeek == day }.map(\.startTime).sorted()
      let isToday = day == today
      HStack {
        Text(Format.dayNames[day].capitalized + (isToday ? " (hoy)" : ""))
        Spacer()
        Text(times.isEmpty ? "Sin recojo" : times.joined(separator: ", "))
          .monospacedDigit()
          .foregroundStyle(times.isEmpty ? Palette.onSurfaceVariant : isToday ? Palette.primary : Palette.onSurface)
      }
      .fontWeight(isToday ? .semibold : .regular)
      .foregroundStyle(isToday ? Palette.primary : Palette.onSurface)
      .padding(.horizontal, 20)
      .padding(.vertical, 12)
      .accessibilityElement(children: .combine)
    }
  }
}

/// One arrival at the pickup point: the headline says when, the detail says which truck or route.
struct ArrivalLine: View {
  let arrival: Arrival
  let now: Date
  let prominent: Bool

  var body: some View {
    let text = Format.arrivalText(arrival, now: now)
    VStack(alignment: .leading, spacing: 2) {
      Text(text.headline)
        .font(prominent ? .title2.weight(.semibold) : .headline)
      Text(text.detail).font(.subheadline)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.vertical, 4)
    .accessibilityElement(children: .combine)
  }
}
