import LimaKit
import SwiftUI

/// A round of the sorting quiz: one item at a time, the tip after each answer, then the score.
struct QuizScreen: View {
  let onClose: @MainActor () -> Void

  @Environment(QuizModel.self) private var quiz

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 12) {
          if let result = quiz.round.result {
            Results(score: quiz.round.score, questions: quiz.round.order.count, streak: result.streak, onRestart: quiz.restart, onDone: onClose)
          } else {
            Question(round: quiz.round, onAnswer: quiz.answer, onNext: quiz.next)
          }
        }
        .padding(20)
      }
      .background(Palette.background)
      .navigationTitle("Aprende a reciclar")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .topBarLeading) {
          Button(action: onClose) { Image(systemName: "xmark") }
            .accessibilityLabel("Volver")
        }
      }
    }
  }
}

private struct Question: View {
  let round: Round
  let onAnswer: @MainActor (WasteType) -> Void
  let onNext: @MainActor () -> Void

  var body: some View {
    let lesson = round.lesson
    let answered = round.chosen != nil
    ProgressView(value: Double(round.index + (answered ? 1 : 0)), total: Double(round.order.count))
    Text("Pregunta \(round.index + 1) de \(round.order.count)")
      .font(.subheadline.weight(.medium))
      .foregroundStyle(Palette.onSurfaceVariant)
    Text("¿Dónde va?")
    Text(lesson.item)
      .font(.largeTitle.weight(.semibold))
      .padding(.bottom, 4)
    ForEach(WasteType.allCases, id: \.self) { type in
      Option(type: type, answer: lesson.answer, chosen: round.chosen) { onAnswer(type) }
    }
    if let chosen = round.chosen {
      let right = chosen == lesson.answer
      VStack(alignment: .leading, spacing: 4) {
        Text(right ? "¡Correcto!" : "Va en \(lesson.answer.label.lowercased())")
          .font(.headline)
        Text(lesson.tip)
      }
      .foregroundStyle(right ? Palette.onPrimaryContainer : Palette.onErrorContainer)
      .padding(16)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(right ? Palette.primaryContainer : Palette.errorContainer, in: RoundedRectangle(cornerRadius: 16))
      .transition(.opacity.combined(with: .offset(y: 8)))
      Button(round.isLast ? "Ver resultado" : "Siguiente", action: onNext)
        .buttonStyle(PrimaryButtonStyle())
    }
  }
}

private struct Option: View {
  let type: WasteType
  let answer: WasteType
  let chosen: WasteType?
  let action: @MainActor () -> Void

  var body: some View {
    // After an answer the right option turns green and a wrong pick turns red; the rest fade.
    let (border, content): (Color, Color) = switch true {
    case chosen == nil: (Palette.outlineVariant, Palette.onSurface)
    case type == answer: (Palette.primary, Palette.primary)
    case type == chosen: (Palette.error, Palette.error)
    default: (Palette.outlineVariant, Palette.onSurfaceVariant)
    }
    let marked = chosen != nil && (type == answer || type == chosen)
    Button(action: action) {
      Text(type.label)
        .font(.headline)
        .foregroundStyle(content)
        .frame(maxWidth: .infinity, minHeight: 56)
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(border, lineWidth: marked ? 2 : 1))
        .contentShape(RoundedRectangle(cornerRadius: 12))
    }
    .buttonStyle(.plain)
    .disabled(chosen != nil)
  }
}

private struct Results: View {
  let score: Int
  let questions: Int
  let streak: Int
  let onRestart: @MainActor () -> Void
  let onDone: @MainActor () -> Void

  var body: some View {
    VStack(spacing: 12) {
      Text("Acertaste \(score) de \(questions)")
        .font(.largeTitle.weight(.semibold))
        .padding(.top, 24)
      Text(message)
      Text(streak == 1 ? "Racha de 1 día" : "Racha de \(streak) días")
        .font(.headline)
        .foregroundStyle(Palette.primary)
      Button("Volver a jugar", action: onRestart)
        .buttonStyle(PrimaryButtonStyle())
        .padding(.top, 12)
      Button("Listo", action: onDone)
        .buttonStyle(OutlinedButtonStyle())
    }
    .multilineTextAlignment(.center)
    .frame(maxWidth: .infinity)
  }

  private var message: String {
    if score == questions { return "¡Perfecto! Ya sabes separar tus residuos." }
    if score * 2 >= questions { return "¡Bien! Repasa los consejos y vuelve a intentarlo." }
    return "Cada ronda ayuda. Lee los consejos y vuelve a jugar."
  }
}
