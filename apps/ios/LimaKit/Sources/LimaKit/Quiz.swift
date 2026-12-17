import Foundation

public enum WasteType: String, CaseIterable, Sendable {
  case general, recyclable, organic, hazardous

  public var label: String {
    switch self {
    case .general: "Basura general"
    case .recyclable: "Reciclables"
    case .organic: "Orgánicos"
    case .hazardous: "Peligrosos"
    }
  }
}

/// One item to sort. `tip` is shown after the answer, right or wrong.
public struct Lesson: Hashable, Sendable {
  public var item: String
  public var answer: WasteType
  public var tip: String
}

public let lessons = [
  Lesson(item: "Botella de plástico", answer: .recyclable, tip: "Enjuágala y aplástala antes de separarla."),
  Lesson(item: "Cáscara de plátano", answer: .organic, tip: "Las cáscaras de frutas y verduras sirven para hacer compost."),
  Lesson(item: "Pila usada", answer: .hazardous, tip: "Las pilas contaminan el suelo y el agua. Llévalas a un punto de acopio."),
  Lesson(item: "Periódico", answer: .recyclable, tip: "El papel seco y limpio se recicla. Si está mojado o con grasa, va a la basura general."),
  Lesson(item: "Restos de comida", answer: .organic, tip: "Sepáralos de bolsas y envolturas antes de botarlos."),
  Lesson(item: "Lata de aluminio", answer: .recyclable, tip: "El aluminio se recicla una y otra vez sin perder calidad."),
  Lesson(item: "Envase de medicamentos", answer: .hazardous, tip: "Llévalo a una farmacia o a un punto de acopio que reciba medicamentos."),
  Lesson(item: "Cartón", answer: .recyclable, tip: "Desármalo y guárdalo seco para que se pueda reciclar."),
]

/// A calendar day with no time zone, in the phone's own zone.
public struct Day: Hashable, Sendable, Codable {
  public var year: Int
  public var month: Int
  public var day: Int

  public init(year: Int, month: Int, day: Int) {
    self.year = year
    self.month = month
    self.day = day
  }

  public init(_ date: Date, calendar: Calendar = .current) {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    self.init(year: parts.year!, month: parts.month!, day: parts.day!)
  }

  public func adding(days: Int) -> Day {
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(identifier: "UTC")!
    let date = utc.date(from: DateComponents(year: year, month: month, day: day))!
    return Day(utc.date(byAdding: .day, value: days, to: date)!, calendar: utc)
  }
}

/// The citizen's quiz record. It stays on the phone and needs no account.
public struct QuizProgress: Hashable, Sendable, Codable {
  public var streak = 0
  public var answered = 0
  public var correct = 0
  public var lastPlayed: Day?

  public init(streak: Int = 0, answered: Int = 0, correct: Int = 0, lastPlayed: Day? = nil) {
    self.streak = streak
    self.answered = answered
    self.correct = correct
    self.lastPlayed = lastPlayed
  }

  /// Whole percent of right answers, or nil before the first round.
  public var accuracy: Int? {
    answered == 0 ? nil : correct * 100 / answered
  }

  /// Adds a finished round played on `today`. The streak counts consecutive days: a second round
  /// the same day keeps it, a round the next day adds one, and a skipped day starts it over.
  public func afterRound(score: Int, questions: Int, today: Day) -> QuizProgress {
    let next = switch lastPlayed {
    case today: streak
    case today.adding(days: -1): streak + 1
    default: 1
    }
    return QuizProgress(streak: next, answered: answered + questions, correct: correct + score, lastPlayed: today)
  }
}
