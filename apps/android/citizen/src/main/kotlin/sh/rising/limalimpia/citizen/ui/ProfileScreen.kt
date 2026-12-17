package sh.rising.limalimpia.citizen.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import sh.rising.limalimpia.citizen.ArrivalAlerts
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
          reason = if (ArrivalAlerts.available) {
            "Con una cuenta puedes enviar reportes a la municipalidad, seguir su estado y recibir un aviso cuando llegue el camión."
          } else {
            "Con una cuenta puedes enviar reportes a la municipalidad y seguir su estado."
          },
          status = auth,
          onSignIn = account::signIn,
          onSignUp = account::signUp,
          onEdit = account::clearError,
        )
        is Account.SignedIn -> {
          if (ArrivalAlerts.available) AlertCard(Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
          AccountCard(current.session, account::signOut, Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
        }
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
private fun AlertCard(modifier: Modifier, alerts: AlertsViewModel = viewModel()) {
  val state by alerts.state.collectAsStateWithLifecycle()
  val busy by alerts.busy.collectAsStateWithLifecycle()
  val error by alerts.error.collectAsStateWithLifecycle()
  var denied by rememberSaveable { mutableStateOf(false) }
  val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
    denied = !granted
    if (granted) alerts.turnOn()
  }
  val context = LocalContext.current
  val turnOn = {
    val needsPermission = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    if (needsPermission) permission.launch(Manifest.permission.POST_NOTIFICATIONS) else alerts.turnOn()
  }

  Card(modifier.fillMaxWidth()) {
    Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(
          "Avísame cuando el camión esté a 10 min",
          style = MaterialTheme.typography.titleMedium,
          modifier = Modifier.weight(1f),
        )
        Switch(
          checked = state.enabled,
          onCheckedChange = { on -> if (on) turnOn() else alerts.turnOff() },
          enabled = !busy && (state.enabled || state.pickup != null),
        )
      }
      val hint = when {
        state.pickup == null -> "Primero elige tu punto de recojo en el mapa."
        else -> "Guardamos tu punto de recojo en tu cuenta para saber cuándo avisarte."
      }
      Text(hint, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
      val problem = error ?: "Activa las notificaciones de Lima Limpia en los ajustes del teléfono.".takeIf { denied }
      if (problem != null) {
        Text(problem, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error)
      }
    }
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
      text = {
        val alerts = if (ArrivalAlerts.available) " Dejarás de recibir el aviso del camión." else ""
        Text("Tu punto de recojo y tu racha se quedan en este teléfono.$alerts")
      },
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
