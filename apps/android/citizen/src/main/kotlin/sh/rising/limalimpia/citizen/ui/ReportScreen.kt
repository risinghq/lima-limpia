package sh.rising.limalimpia.citizen.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import java.time.Instant
import sh.rising.limalimpia.citizen.LOCATION_PERMISSIONS
import sh.rising.limalimpia.citizen.hasLocationPermission
import sh.rising.limalimpia.core.IssueType
import sh.rising.limalimpia.core.model.CitizenIssueReport

val IssueType.label: String
  get() = when (this) {
    IssueType.MISSED_COLLECTION -> "Recolección perdida"
    IssueType.ILLEGAL_DUMPING -> "Vertido ilegal"
    IssueType.OTHER -> "Otro"
  }

// The report list reads its type from CitizenIssueReport, a separate generated enum.
private val CitizenIssueReport.Type.label: String
  get() = when (this) {
    CitizenIssueReport.Type.MISSED_COLLECTION -> IssueType.MISSED_COLLECTION.label
    CitizenIssueReport.Type.ILLEGAL_DUMPING -> IssueType.ILLEGAL_DUMPING.label
    CitizenIssueReport.Type.OTHER -> IssueType.OTHER.label
  }

/** The report form and the citizen's past reports. Both need an account. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ReportScreen(account: AccountViewModel, model: ReportViewModel = viewModel()) {
  val signedIn by account.account.collectAsStateWithLifecycle()
  val auth by account.status.collectAsStateWithLifecycle()
  val state by model.state.collectAsStateWithLifecycle()
  val snackbar = remember { SnackbarHostState() }

  LaunchedEffect(state.notice) {
    val notice = state.notice ?: return@LaunchedEffect
    snackbar.showSnackbar(notice)
    model.dismissNotice()
  }

  Scaffold(
    topBar = { TopAppBar(title = { Text("Reportar") }) },
    snackbarHost = { SnackbarHost(snackbar) },
    contentWindowInsets = WindowInsets(0),
  ) { padding ->
    val modifier = Modifier.padding(padding).fillMaxSize().imePadding()
    when (val current = signedIn) {
      Account.Loading -> Unit
      Account.SignedOut -> LazyColumn(modifier) {
        state.error?.let { item { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(start = 24.dp, end = 24.dp, top = 16.dp)) } }
        item {
          AuthForm(
            reason = "Para avisar a la municipalidad de un problema necesitas una cuenta. Así podemos seguir tu reporte.",
            status = auth,
            onSignIn = account::signIn,
            onSignUp = account::signUp,
            onEdit = account::clearError,
          )
        }
      }
      is Account.SignedIn -> {
        LaunchedEffect(current.session.token) { model.load() }
        ReportContent(state, model, modifier)
      }
    }
  }
}

@Composable
private fun ReportContent(state: ReportState, model: ReportViewModel, modifier: Modifier) {
  val context = LocalContext.current
  val focus = LocalFocusManager.current
  val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
    if (grants.values.any { it }) model.useHere() else model.locationDenied()
  }
  LazyColumn(modifier) {
    item {
      Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("¿Qué pasó?", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          IssueType.entries.forEach { type ->
            FilterChip(selected = state.type == type, onClick = { model.setType(type) }, label = { Text(type.label) })
          }
        }
        val other = state.type == IssueType.OTHER
        OutlinedTextField(
          value = state.description,
          onValueChange = model::setDescription,
          label = { Text(if (other) "Cuéntanos qué pasó" else "Detalles (opcional)") },
          supportingText = { Text("${state.description.length}/${ReportState.MAX_DESCRIPTION}") },
          isError = state.description.length > ReportState.MAX_DESCRIPTION,
          minLines = 3,
          modifier = Modifier.fillMaxWidth(),
        )
        Text("¿Dónde?", style = MaterialTheme.typography.titleMedium)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          FilterChip(
            selected = state.place == ReportPlace.PICKUP,
            onClick = model::usePickup,
            enabled = state.pickup != null,
            label = { Text("Mi punto de recojo") },
          )
          FilterChip(
            selected = state.place == ReportPlace.HERE,
            onClick = { if (hasLocationPermission(context)) model.useHere() else permission.launch(LOCATION_PERMISSIONS) },
            label = { Text(if (state.locating) "Ubicando..." else "Dónde estoy ahora") },
          )
        }
        if (state.pickup == null) {
          Text(
            "Marca tu punto de recojo en el Mapa para usarlo aquí.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
        val problem = state.problem
        state.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Button(
          onClick = {
            focus.clearFocus()
            model.send()
          },
          enabled = !state.sending && !state.locating && problem == null,
          modifier = Modifier.fillMaxWidth(),
        ) {
          if (state.sending) {
            CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
          } else {
            Text("Enviar reporte")
          }
        }
        // The hint shows only once the citizen has started, so an empty form does not open on an error.
        if (problem != null && !state.locating && (state.description.isNotEmpty() || state.place == ReportPlace.HERE)) {
          Text(problem, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
      }
      HorizontalDivider(Modifier.padding(top = 8.dp))
      Text(
        "Mis reportes",
        style = MaterialTheme.typography.titleMedium,
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 4.dp),
      )
    }
    val reports = state.reports
    when {
      reports == null && state.loadFailed -> item { Hint("No pudimos cargar tus reportes.") }
      reports == null -> item { Hint("Cargando...") }
      reports.isEmpty() -> item { Hint("Aún no enviaste reportes.") }
      else -> items(reports, key = { it.id }) { ReportRow(it) }
    }
    item { Spacer(Modifier.height(16.dp)) }
  }
}

@Composable
private fun Hint(text: String) {
  Text(
    text,
    style = MaterialTheme.typography.bodyMedium,
    color = MaterialTheme.colorScheme.onSurfaceVariant,
    modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
  )
}

@Composable
private fun ReportRow(report: CitizenIssueReport) {
  ListItem(
    headlineContent = { Text(report.type.label, fontWeight = FontWeight.Medium) },
    supportingContent = {
      Column {
        report.description?.let { Text(it, maxLines = 2) }
        Text(dateAndTime(Instant.parse(report.createdAt)), style = MaterialTheme.typography.bodySmall)
      }
    },
    trailingContent = { StatusBadge(report.status) },
  )
}

@Composable
private fun StatusBadge(status: CitizenIssueReport.Status) {
  val (text, background, foreground) = when (status) {
    CitizenIssueReport.Status.OPEN -> Triple("Abierto", MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer)
    CitizenIssueReport.Status.IN_PROGRESS -> Triple("En proceso", Color(0xFFFFE08A), Color(0xFF3D2E00))
    CitizenIssueReport.Status.RESOLVED -> Triple("Resuelto", MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.onPrimary)
  }
  Surface(shape = CircleShape, color = background) {
    Text(text, color = foreground, style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp))
  }
}
