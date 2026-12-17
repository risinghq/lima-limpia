package sh.rising.limalimpia.driver.ui

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.delay
import sh.rising.limalimpia.core.model.AssignmentWithDetails
import sh.rising.limalimpia.driver.tracking.UploadStatus

private val clock = DateTimeFormatter.ofPattern("HH:mm")

private val routePermissions = buildList {
  add(Manifest.permission.ACCESS_FINE_LOCATION)
  add(Manifest.permission.ACCESS_COARSE_LOCATION)
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) add(Manifest.permission.POST_NOTIFICATIONS)
}.toTypedArray()

@Composable
fun RouteScreen(
  assignment: AssignmentWithDetails?,
  pending: Int,
  upload: UploadStatus,
  busy: Boolean,
  onStart: () -> Unit,
  onFinish: () -> Unit,
  onRefresh: () -> Unit,
  onSignOut: () -> Unit,
) {
  Column(
    modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(24.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    if (assignment == null) {
      Text("No tienes rutas asignadas para hoy", style = MaterialTheme.typography.headlineSmall)
      Button(onClick = onRefresh, enabled = !busy, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) {
        Text("Actualizar")
      }
    } else {
      RouteDetails(assignment)
      when (assignment.status) {
        AssignmentWithDetails.Status.ACTIVE -> {
          TrackingCard(pending, upload)
          FinishButton(busy, onFinish)
        }
        AssignmentWithDetails.Status.SCHEDULED -> StartButton(busy, onStart)
        else -> Text("Ruta cerrada", style = MaterialTheme.typography.titleMedium)
      }
    }
    SignOutButton(enabled = !busy, onClick = onSignOut)
  }
}

@Composable
private fun RouteDetails(assignment: AssignmentWithDetails) {
  val zone = ZoneId.systemDefault()
  val start = Instant.parse(assignment.scheduledStartTime).atZone(zone).format(clock)
  val end = Instant.parse(assignment.scheduledEndTime).atZone(zone).format(clock)
  Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
    Text(assignment.routeName, style = MaterialTheme.typography.headlineMedium)
    Text("${assignment.truckName} · ${assignment.licensePlate}", style = MaterialTheme.typography.titleMedium)
    Text("Horario: $start a $end", style = MaterialTheme.typography.bodyLarge)
    Text("${assignment.waypoints.size} puntos de recojo", style = MaterialTheme.typography.bodyLarge)
  }
}

@Composable
private fun StartButton(busy: Boolean, onStart: () -> Unit) {
  val context = LocalContext.current
  var denied by rememberSaveable { mutableStateOf(false) }
  val request = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
    denied = result[Manifest.permission.ACCESS_FINE_LOCATION] != true
    if (!denied) onStart()
  }

  Button(
    onClick = { request.launch(routePermissions) },
    enabled = !busy,
    modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp),
  ) {
    Text("Iniciar ruta", style = MaterialTheme.typography.titleLarge)
  }
  if (denied) {
    Text(
      "Necesitamos tu ubicación exacta para que los vecinos vean el camión.",
      style = MaterialTheme.typography.bodyLarge,
      color = MaterialTheme.colorScheme.error,
    )
    OutlinedButton(
      onClick = {
        context.startActivity(
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)),
        )
      },
      modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp),
    ) {
      Text("Abrir ajustes")
    }
  }
}

@Composable
private fun FinishButton(busy: Boolean, onFinish: () -> Unit) {
  var confirming by remember { mutableStateOf(false) }
  Button(
    onClick = { confirming = true },
    enabled = !busy,
    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
    modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp),
  ) {
    Text("Terminar ruta", style = MaterialTheme.typography.titleLarge)
  }
  if (confirming) {
    AlertDialog(
      onDismissRequest = { confirming = false },
      title = { Text("¿Terminar la ruta?") },
      text = { Text("Se enviarán los puntos pendientes y los vecinos dejarán de ver el camión.") },
      confirmButton = {
        TextButton(onClick = {
          confirming = false
          onFinish()
        }) { Text("Terminar") }
      },
      dismissButton = { TextButton(onClick = { confirming = false }) { Text("Cancelar") } },
    )
  }
}

@Composable
private fun TrackingCard(pending: Int, upload: UploadStatus) {
  var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
  LaunchedEffect(Unit) {
    while (true) {
      delay(1_000)
      now = System.currentTimeMillis()
    }
  }
  Card(
    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    modifier = Modifier.fillMaxWidth(),
  ) {
    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
      Text("Enviando ubicación", style = MaterialTheme.typography.titleMedium)
      Text("Puntos pendientes: $pending")
      upload.lastSentAt?.let {
        Text("Último envío: ${ago(Duration.between(it, Instant.ofEpochMilli(now)))}")
      }
      upload.lastError?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
  }
}

private fun ago(elapsed: Duration): String {
  val seconds = elapsed.seconds.coerceAtLeast(0)
  return if (seconds < 60) "hace $seconds s" else "hace ${seconds / 60} min"
}

@Composable
fun SignOutButton(enabled: Boolean, onClick: () -> Unit) {
  TextButton(onClick = onClick, enabled = enabled, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
    Text("Cerrar sesión")
  }
}
