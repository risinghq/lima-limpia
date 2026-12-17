import Testing
@testable import LimaKit

// An L: 0.01° north, then 0.01° east. Near the equator both legs are about the same length.
private let path = [LatLng(0, 0), LatLng(0.01, 0), LatLng(0.01, 0.01)]

@Test func aPointBesideThePathMapsToTheNearestSpotAlongIt() {
  #expect(abs(StreetTimeline.fractionAlong(path, LatLng(0.005, 0.001)) - 0.25) < 0.01)
  #expect(abs(StreetTimeline.fractionAlong(path, LatLng(0.011, 0.005)) - 0.75) < 0.01)
  #expect(abs(StreetTimeline.fractionAlong(path, LatLng(0.02, 0.02)) - 1) < 0.0001)
}

@Test func consecutiveStopsOnOneStreetMergeAndUnnamedStopsGetANumber() {
  let stops = [("Av. Arequipa", LatLng(0.002, 0)), ("Av. Arequipa", LatLng(0.006, 0)), (nil, LatLng(0.01, 0.002)), ("Jr. Ica", LatLng(0.01, 0.008))]
    .enumerated().map { Stop(order: $0.offset, point: $0.element.1, streetName: $0.element.0) }

  let steps = StreetTimeline.steps(path: path, stops: stops)

  #expect(steps.map(\.name) == ["Av. Arequipa", "Punto 3", "Jr. Ica"])
  #expect(steps.map { ($0.fraction * 10).rounded() / 10 } == [0.1, 0.6, 0.9])
}

private let monday = Day(year: 2026, month: 12, day: 14)

@Test func theFirstRoundStartsAOneDayStreak() {
  let progress = QuizProgress().afterRound(score: 6, questions: 8, today: monday)

  #expect(progress == QuizProgress(streak: 1, answered: 8, correct: 6, lastPlayed: monday))
  #expect(progress.accuracy == 75)
}

@Test func aRoundTheNextDayExtendsTheStreakAndASecondRoundThatDayKeepsIt() {
  let tuesday = monday.adding(days: 1)
  let progress = QuizProgress(streak: 3, answered: 24, correct: 20, lastPlayed: monday)
    .afterRound(score: 8, questions: 8, today: tuesday)
    .afterRound(score: 8, questions: 8, today: tuesday)

  #expect(progress.streak == 4)
  #expect(progress.answered == 40)
}

@Test func aSkippedDayStartsTheStreakOver() {
  #expect(QuizProgress(streak: 5, answered: 40, correct: 30, lastPlayed: monday).afterRound(score: 8, questions: 8, today: monday.adding(days: 2)).streak == 1)
}

@Test func streaksCrossMonthEnds() {
  #expect(Day(year: 2026, month: 12, day: 31).adding(days: 1) == Day(year: 2027, month: 1, day: 1))
}

@Test func aReportNeedsAPlaceAndAnOtherReportNeedsWords() {
  var draft = ReportDraft()
  #expect(draft.problem == "Marca tu punto de recojo en el mapa o usa dónde estás.")

  draft.pickup = LatLng(-12.1, -77.0)
  #expect(draft.problem == nil)

  draft.type = .other
  draft.description = "  basura  "
  #expect(draft.problem == "Cuéntanos qué pasó en al menos 10 caracteres.")

  draft.place = .here
  draft.description = "Dejaron desmonte en la esquina"
  #expect(draft.problem == "Aún no tenemos tu ubicación.")
}

@Test func signUpAsksForANameAndALongerPassword() {
  var fields = AuthFields()
  fields.email = "vecina@correo.pe"
  fields.password = "corta"
  #expect(fields.isValid)

  fields.signingUp = true
  #expect(fields.nameError == "Escribe tu nombre.")
  #expect(fields.passwordError == "Usa al menos 8 caracteres.")

  fields.email = "vecina@correo"
  #expect(fields.emailError == "Escribe un correo válido.")
}
