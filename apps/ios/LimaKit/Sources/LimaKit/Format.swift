import Foundation

/// Schedules, pass times and the API's `day_of_week` are all in Lima time.
public enum Format {
  public static let lima = TimeZone(identifier: "America/Lima")!

  /// Indexed by the API's `day_of_week`, where 0 is Sunday.
  public static let dayNames = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
  static let dayShort = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"]

  /// Monday first, as a Peruvian calendar reads.
  public static let weekOrder = [1, 2, 3, 4, 5, 6, 0]

  // Spelled out so the text never depends on the phone's locale data.
  static let monthShort = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"]

  static var calendar: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = lima
    return calendar
  }

  /// "Lun, Mié, Vie · 07:00", one group per start time, or "Sin horario".
  public static func scheduleSummary(_ schedules: [Schedule]) -> String {
    if schedules.isEmpty { return "Sin horario" }
    let byTime = Dictionary(grouping: schedules, by: \.startTime)
    return byTime.keys.sorted().map { time in
      let days = Set(byTime[time]!.map(\.dayOfWeek)).sorted { weekOrder.firstIndex(of: $0)! < weekOrder.firstIndex(of: $1)! }
      return days.map { dayShort[$0] }.joined(separator: ", ") + " · " + time
    }.joined(separator: " / ")
  }

  /// The headline and detail line of an arrival on the pickup card.
  public static func arrivalText(_ arrival: Arrival, now: Date) -> (headline: String, detail: String) {
    switch arrival.status {
    case .approaching(_, let truckName, let eta):
      (eta <= 1 ? "El camión está llegando" : "Camión a ~\(eta) min", "\(truckName) · \(arrival.routeName)")
    case .passed:
      ("El camión ya pasó", arrival.routeName)
    case .scheduled(let at):
      ("Pasa " + dayAndTime(at, now: now), arrival.routeName)
    case .unscheduled:
      ("Sin horario publicado", arrival.routeName)
    }
  }

  /// "hoy ~07:40", "mañana ~07:40" or "el jueves ~07:40".
  public static func dayAndTime(_ at: Date, now: Date) -> String {
    let calendar = calendar
    let today = calendar.startOfDay(for: now)
    let target = calendar.startOfDay(for: at)
    let days = calendar.dateComponents([.day], from: today, to: target).day ?? 0
    let day = switch days {
    case 0: "hoy"
    case 1: "mañana"
    default: "el " + dayNames[calendar.component(.weekday, from: at) - 1]
    }
    return "\(day) ~\(clock(at, calendar))"
  }

  /// "17 dic, 09:30" in Lima time: when a report was sent.
  public static func dateAndTime(_ at: Date) -> String {
    let calendar = calendar
    let parts = calendar.dateComponents([.day, .month], from: at)
    return "\(parts.day!) \(monthShort[parts.month! - 1]), \(clock(at, calendar))"
  }

  /// "hace 20 s", "hace 3 min": how old a truck's last position is.
  public static func age(_ recordedAt: Date, now: Date) -> String {
    let seconds = max(0, Int(now.timeIntervalSince(recordedAt)))
    return seconds < 60 ? "hace \(seconds) s" : "hace \(seconds / 60) min"
  }

  private static func clock(_ at: Date, _ calendar: Calendar) -> String {
    let parts = calendar.dateComponents([.hour, .minute], from: at)
    return String(format: "%02d:%02d", parts.hour!, parts.minute!)
  }
}
