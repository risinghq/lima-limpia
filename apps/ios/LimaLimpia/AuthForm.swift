import LimaKit
import SwiftUI

/// Sign-in and sign-up in one form. The reason says why this tab needs an account.
struct AuthForm: View {
  let reason: String

  @Environment(AccountModel.self) private var account
  @State private var fields = AuthFields()
  @State private var submitted = false
  @FocusState private var focus: Field?

  private enum Field { case name, email, password }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text(fields.signingUp ? "Crea tu cuenta" : "Inicia sesión")
        .font(.title2.weight(.semibold))
      Text(reason)
        .font(.subheadline)
        .foregroundStyle(Palette.onSurfaceVariant)

      if fields.signingUp {
        LabeledField(label: "Nombre", error: submitted ? fields.nameError : nil) {
          TextField("", text: edit(\.name))
            .textContentType(.name)
            .focused($focus, equals: .name)
            .submitLabel(.next)
            .onSubmit { focus = .email }
        }
      }
      LabeledField(label: "Correo", error: submitted ? fields.emailError : nil) {
        TextField("", text: edit(\.email))
          .textContentType(.emailAddress)
          .keyboardType(.emailAddress)
          .textInputAutocapitalization(.never)
          .autocorrectionDisabled()
          .focused($focus, equals: .email)
          .submitLabel(.next)
          .onSubmit { focus = .password }
      }
      LabeledField(
        label: "Contraseña",
        error: submitted ? fields.passwordError : nil,
        helper: fields.signingUp ? "Al menos \(AuthFields.minPassword) caracteres." : nil
      ) {
        SecureField("", text: edit(\.password))
          .textContentType(fields.signingUp ? .newPassword : .password)
          .focused($focus, equals: .password)
          .submitLabel(.go)
          .onSubmit(submit)
      }

      if let error = account.error {
        Label(error, systemImage: "exclamationmark.circle")
          .font(.subheadline)
          .foregroundStyle(Palette.error)
      }

      Button(action: submit) {
        if account.busy {
          ProgressView().tint(Palette.onPrimary)
        } else {
          Text(fields.signingUp ? "Crear cuenta" : "Entrar")
        }
      }
      .buttonStyle(PrimaryButtonStyle())
      .disabled(account.busy)

      Button(fields.signingUp ? "¿Ya tienes cuenta? Inicia sesión" : "¿No tienes cuenta? Regístrate") {
        fields.signingUp.toggle()
        submitted = false
        account.clearError()
      }
      .font(.subheadline.weight(.medium))
      .frame(maxWidth: .infinity, minHeight: 44)
      .disabled(account.busy)
    }
    .padding(.horizontal, 20)
    .padding(.vertical, 24)
  }

  private func edit(_ key: WritableKeyPath<AuthFields, String>) -> Binding<String> {
    Binding(
      get: { fields[keyPath: key] },
      set: {
        fields[keyPath: key] = $0
        account.clearError()
      }
    )
  }

  private func submit() {
    submitted = true
    guard fields.isValid else { return }
    focus = nil
    if fields.signingUp {
      account.signUp(name: fields.name, email: fields.email, password: fields.password)
    } else {
      account.signIn(email: fields.email, password: fields.password)
    }
  }
}

/// A text field with its label above and its error or helper below.
struct LabeledField<Input: View>: View {
  let label: String
  var error: String?
  var helper: String?
  @ViewBuilder let input: Input

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label)
        .font(.subheadline.weight(.medium))
      input
        .accessibilityLabel(label)
        .padding(.horizontal, 14)
        .frame(minHeight: 48)
        .background(Palette.surfaceHigh, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(error == nil ? Color.clear : Palette.error, lineWidth: 1.5))
      if let error {
        Label(error, systemImage: "exclamationmark.circle")
          .font(.caption)
          .foregroundStyle(Palette.error)
      } else if let helper {
        Text(helper)
          .font(.caption)
          .foregroundStyle(Palette.onSurfaceVariant)
      }
    }
  }
}
