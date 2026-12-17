package sh.rising.limalimpia.citizen.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import sh.rising.limalimpia.citizen.citizenApp
import sh.rising.limalimpia.citizen.lessons.QuizProgress
import sh.rising.limalimpia.core.Session

/** The account, and the quiz record, which needs no account. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(account: AccountViewModel, onQuiz: () -> Unit) {
  val signedIn by account.account.collectAsStateWithLifecycle()
  val auth by account.status.collectAsStateWithLifecycle()
  val progress by LocalContext.current.citizenApp.quizProgress.progress.collectAsStateWithLifecycle(QuizProgress())

  Scaffold(topBar = { TopAppBar(title = { Text("Perfil") }) }, contentWindowInsets = WindowInsets(0)) { padding ->
    Column(Modifier.padding(padding).fillMaxSize().imePadding().verticalScroll(rememberScrollState())) {
      QuizCard(progress, onQuiz, Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
      when (val current = signedIn) {
        Account.Loading -> Unit
        Account.SignedOut -> AuthForm(
          reason = "Con una cuenta puedes enviar reportes a la municipalidad y seguir su estado.",
          status = auth,
          onSignIn = account::signIn,
          onSignUp = account::signUp,
          onEdit = account::clearError,
        )
        is Account.SignedIn -> AccountCard(current.session, account::signOut, Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
      }
    }
  }
}

@Composable
private fun QuizCard(progress: QuizProgress, onQuiz: () -> Unit, modifier: Modifier) {
  Card(
    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    modifier = modifier.fillMaxWidth(),
  ) {
    Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
      Text("Aprende a reciclar", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
      Text("Ocho preguntas para separar bien tus residuos en casa.", style = MaterialTheme.typography.bodyMedium)
      Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
        Stat("Racha", if (progress.streak == 1) "1 día" else "${progress.streak} días")
        Stat("Precisión", progress.accuracy?.let { "$it %" } ?: "-")
        Stat("Respuestas", progress.answered.toString())
      }
      Button(onClick = onQuiz, modifier = Modifier.fillMaxWidth()) {
        Text(if (progress.answered == 0) "Comenzar quiz" else "Jugar otra ronda")
      }
    }
  }
}

@Composable
private fun Stat(label: String, value: String) {
  Column {
    Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
    Text(label, style = MaterialTheme.typography.bodySmall)
  }
}

@Composable
private fun AccountCard(session: Session, onSignOut: () -> Unit, modifier: Modifier) {
  var confirming by rememberSaveable { mutableStateOf(false) }
  Column(modifier.fillMaxWidth().padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
    Text("Tu cuenta", style = MaterialTheme.typography.titleMedium)
    Text(session.name, style = MaterialTheme.typography.bodyLarge)
    Text(session.email, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    OutlinedButton(onClick = { confirming = true }, modifier = Modifier.fillMaxWidth().padding(top = 12.dp)) {
      Text("Cerrar sesión")
    }
  }
  if (confirming) {
    AlertDialog(
      onDismissRequest = { confirming = false },
      title = { Text("¿Cerrar sesión?") },
      text = { Text("Tu punto de recojo y tu racha se quedan en este teléfono.") },
      confirmButton = {
        TextButton(onClick = {
          confirming = false
          onSignOut()
        }) { Text("Cerrar sesión") }
      },
      dismissButton = { TextButton(onClick = { confirming = false }) { Text("Cancelar") } },
    )
  }
}
