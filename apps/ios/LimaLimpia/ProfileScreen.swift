import LimaKit
import SwiftUI

/// The account, and the quiz record, which needs no account.
struct ProfileScreen: View {
  let onQuiz: @MainActor () -> Void

  @Environment(AccountModel.self) private var account
  @Environment(QuizModel.self) private var quiz
  @Environment(ArrivalAlerts.self) private var alerts

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(alignment: .leading, spacing: 8) {
          QuizCard(progress: quiz.progress, onQuiz: onQuiz)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
          if let session = account.session {
            if alerts.available {
              AlertCard()
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
            }
            AccountCard(
              session: session,
              signOutNote: alerts.available ? " Dejarás de recibir el aviso del camión." : "",
              busy: account.busy,
              onSignOut: { account.signOut() }
            )
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
          } else {
            AuthForm(
              reason: alerts.available
                ? "Con una cuenta puedes enviar reportes a la municipalidad, seguir su estado y recibir un aviso cuando llegue el camión."
                : "Con una cuenta puedes enviar reportes a la municipalidad y seguir su estado."
            )
          }
        }
      }
      .scrollDismissesKeyboard(.interactively)
      .background(Palette.background)
      .navigationTitle("Perfil")
    }
  }
}

private struct QuizCard: View {
  let progress: QuizProgress
  let onQuiz: @MainActor () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Aprende a reciclar")
        .font(.title2.weight(.semibold))
      Text("Ocho preguntas para separar bien tus residuos en casa.")
        .font(.subheadline)
      HStack(spacing: 24) {
        Stat(label: "Racha", value: progress.streak == 1 ? "1 día" : "\(progress.streak) días")
        Stat(label: "Precisión", value: progress.accuracy.map { "\($0) %" } ?? "-")
        Stat(label: "Respuestas", value: "\(progress.answered)")
      }
      Button(progress.answered == 0 ? "Comenzar quiz" : "Jugar otra ronda", action: onQuiz)
        .buttonStyle(PrimaryButtonStyle())
    }
    .foregroundStyle(Palette.onPrimaryContainer)
    .padding(20)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(Palette.primaryContainer, in: RoundedRectangle(cornerRadius: 20))
  }
}

private struct Stat: View {
  let label: String
  let value: String

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(value)
        .font(.title2.weight(.semibold))
        .monospacedDigit()
      Text(label)
        .font(.caption)
    }
    .accessibilityElement(children: .combine)
  }
}

/// The switch for the push alert sent when the truck is about 10 minutes from the pickup point.
private struct AlertCard: View {
  @Environment(ArrivalAlerts.self) private var alerts
  @Environment(CitizenModel.self) private var citizen

  var body: some View {
    let hasPickup = citizen.pickup != nil
    VStack(alignment: .leading, spacing: 8) {
      Toggle(
        "Avísame cuando el camión esté a 10 min",
        isOn: Binding(get: { alerts.enabled }, set: { alerts.setEnabled($0) })
      )
      .font(.headline)
      .tint(Palette.primary)
      .disabled(alerts.busy || (!hasPickup && !alerts.enabled))
      Hint(
        hasPickup
          ? "Guardamos tu punto de recojo en tu cuenta para saber cuándo avisarte."
          : "Primero elige tu punto de recojo en el mapa."
      )
      if alerts.denied {
        Hint("Activa las notificaciones de Lima Limpia en los ajustes del teléfono.")
      }
      if let error = alerts.error {
        Text(error)
          .font(.subheadline)
          .foregroundStyle(Palette.error)
      }
    }
    .padding(.top, 8)
  }
}

private struct AccountCard: View {
  let session: Session
  let signOutNote: String
  let busy: Bool
  let onSignOut: @MainActor () -> Void

  @State private var confirming = false

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Tu cuenta")
        .font(.headline)
      Text(session.name)
      Text(session.email)
        .font(.subheadline)
        .foregroundStyle(Palette.onSurfaceVariant)
      Button("Cerrar sesión") { confirming = true }
        .buttonStyle(OutlinedButtonStyle())
        .disabled(busy)
        .padding(.top, 12)
    }
    .padding(.top, 8)
    .alert("¿Cerrar sesión?", isPresented: $confirming) {
      Button("Cerrar sesión", role: .destructive, action: onSignOut)
      Button("Cancelar", role: .cancel) {}
    } message: {
      Text("Tu punto de recojo y tu racha se quedan en este teléfono.\(signOutNote)")
    }
  }
}
