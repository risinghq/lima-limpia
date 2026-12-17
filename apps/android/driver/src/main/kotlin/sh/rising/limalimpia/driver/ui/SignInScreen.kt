package sh.rising.limalimpia.driver.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

@Composable
fun SignInScreen(busy: Boolean, error: String?, onSignIn: (email: String, password: String) -> Unit) {
  val email = rememberTextFieldState()
  val password = rememberTextFieldState()
  val ready = email.text.isNotBlank() && password.text.isNotEmpty() && !busy
  val submit = { if (ready) onSignIn(email.text.toString().trim(), password.text.toString()) }

  Column(
    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    Text("Lima Limpia", style = MaterialTheme.typography.displaySmall, color = MaterialTheme.colorScheme.primary)
    Text("Ingresa con la cuenta que te dio tu municipalidad.", style = MaterialTheme.typography.bodyLarge)
    OutlinedTextField(
      state = email,
      label = { Text("Correo") },
      lineLimits = TextFieldLineLimits.SingleLine,
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
      modifier = Modifier.fillMaxWidth(),
    )
    OutlinedSecureTextField(
      state = password,
      label = { Text("Contraseña") },
      keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
      onKeyboardAction = { submit() },
      // Inline, because a snackbar would sit under the open keyboard.
      isError = error != null,
      supportingText = error?.let { { Text(it) } },
      modifier = Modifier.fillMaxWidth(),
    )
    Button(onClick = submit, enabled = ready, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) {
      if (busy) CircularProgressIndicator(modifier = Modifier.padding(4.dp)) else Text("Ingresar")
    }
  }
}
