package sh.rising.limalimpia.citizen.ui

import android.util.Patterns
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp

// Better Auth's default minimum. The server refuses anything shorter.
private const val MIN_PASSWORD = 8

/** Sign-in and sign-up in one form. [reason] says why this tab needs an account. */
@Composable
fun AuthForm(
  reason: String,
  status: AuthStatus,
  onSignIn: (email: String, password: String) -> Unit,
  onSignUp: (name: String, email: String, password: String) -> Unit,
  onEdit: () -> Unit,
  modifier: Modifier = Modifier,
) {
  var signingUp by rememberSaveable { mutableStateOf(false) }
  var name by rememberSaveable { mutableStateOf("") }
  var email by rememberSaveable { mutableStateOf("") }
  var password by rememberSaveable { mutableStateOf("") }
  var submitted by rememberSaveable { mutableStateOf(false) }

  val nameError = if (signingUp && name.trim().length < 2) "Escribe tu nombre." else null
  val emailError = if (!Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches()) "Escribe un correo válido." else null
  val passwordError = when {
    password.isEmpty() -> "Escribe tu contraseña."
    signingUp && password.length < MIN_PASSWORD -> "Usa al menos $MIN_PASSWORD caracteres."
    else -> null
  }

  fun submit() {
    submitted = true
    if (nameError != null || emailError != null || passwordError != null) return
    if (signingUp) onSignUp(name, email, password) else onSignIn(email, password)
  }

  fun edit(update: () -> Unit) {
    update()
    onEdit()
  }

  Column(modifier.padding(horizontal = 16.dp, vertical = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
    Text(if (signingUp) "Crea tu cuenta" else "Inicia sesión", style = MaterialTheme.typography.headlineSmall)
    Text(reason, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    if (signingUp) {
      Field("Nombre", name, submitted, nameError, KeyboardType.Text) { edit { name = it } }
    }
    Field("Correo", email, submitted, emailError, KeyboardType.Email) { edit { email = it } }
    OutlinedTextField(
      value = password,
      onValueChange = { edit { password = it } },
      label = { Text("Contraseña") },
      singleLine = true,
      isError = submitted && passwordError != null,
      supportingText = when {
        submitted && passwordError != null -> ({ Text(passwordError) })
        signingUp -> ({ Text("Al menos $MIN_PASSWORD caracteres.") })
        else -> null
      },
      visualTransformation = PasswordVisualTransformation(),
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
      keyboardActions = KeyboardActions(onDone = { submit() }),
      modifier = Modifier.fillMaxWidth(),
    )
    status.error?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium) }
    Button(onClick = ::submit, enabled = !status.busy, modifier = Modifier.fillMaxWidth()) {
      if (status.busy) {
        CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
      } else {
        Text(if (signingUp) "Crear cuenta" else "Entrar")
      }
    }
    TextButton(
      onClick = { edit { signingUp = !signingUp; submitted = false } },
      enabled = !status.busy,
      modifier = Modifier.align(Alignment.CenterHorizontally),
    ) {
      Text(if (signingUp) "¿Ya tienes cuenta? Inicia sesión" else "¿No tienes cuenta? Regístrate")
    }
  }
}

@Composable
private fun Field(
  label: String,
  value: String,
  submitted: Boolean,
  error: String?,
  type: KeyboardType,
  onChange: (String) -> Unit,
) {
  OutlinedTextField(
    value = value,
    onValueChange = onChange,
    label = { Text(label) },
    singleLine = true,
    isError = submitted && error != null,
    supportingText = if (submitted && error != null) ({ Text(error) }) else null,
    keyboardOptions = KeyboardOptions(keyboardType = type, imeAction = ImeAction.Next),
    modifier = Modifier.fillMaxWidth(),
  )
}
