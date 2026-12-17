import Foundation
import LimaKit
import Observation

/// The quiz record, kept on the phone. It needs no account.
@MainActor
@Observable
final class QuizModel {
  private(set) var progress: QuizProgress
  private(set) var round = Round()

  private let store = Stored<QuizProgress>("quiz")

  init() {
    progress = store.value ?? QuizProgress()
  }

  func restart() {
    round = Round()
  }

  func answer(_ type: WasteType) {
    guard round.chosen == nil, round.result == nil else { return }
    round.chosen = type
    if type == round.lesson.answer { round.score += 1 }
  }

  func next() {
    guard round.chosen != nil, round.result == nil else { return }
    if round.isLast {
      let today = Day(Date(), calendar: Self.calendar)
      progress = progress.afterRound(score: round.score, questions: round.order.count, today: today)
      store.value = progress
      round.result = progress
    } else {
      round.index += 1
      round.chosen = nil
    }
  }

  /// Streak days follow the Lima calendar, as on Android.
  private static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = Format.lima
    return calendar
  }()
}

/// One pass through the lessons in a shuffled order.
struct Round {
  var order = lessons.shuffled()
  var index = 0
  var chosen: WasteType?
  var score = 0
  /// The record after this round, set once the last answer is in.
  var result: QuizProgress?

  var lesson: Lesson { order[index] }
  var isLast: Bool { index == order.count - 1 }
}
