package sh.rising.limalimpia.citizen.ui

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.BottomSheetScaffold
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SheetState
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberBottomSheetScaffoldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import java.time.Instant
import kotlin.math.roundToInt
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.core.Arrival
import sh.rising.limalimpia.core.model.PublicRoute

private val PEEK = 280.dp
private const val SHEET_SETTLE_MS = 300L
private val LOCATION_PERMISSIONS = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)

/**
 * How much of the map the sheet covers once it stops moving, or null before
 * the first layout. The sheet's height follows both drags and its content,
 * so the map frames what it shows above the sheet, not above the peek.
 * At most 60 % of the map, so a full sheet leaves room to frame into.
 */
@OptIn(ExperimentalMaterial3Api::class, FlowPreview::class)
@Composable
private fun settledSheetHeight(sheet: SheetState, mapHeight: Int): Dp? {
  val density = LocalDensity.current
  var height by remember { mutableStateOf<Dp?>(null) }
  LaunchedEffect(sheet, mapHeight) {
    if (mapHeight == 0) return@LaunchedEffect
    snapshotFlow { runCatching { sheet.requireOffset() }.getOrNull() }
      .filterNotNull()
      .debounce(SHEET_SETTLE_MS)
      .collect { offset ->
        val covered = (mapHeight - offset.roundToInt()).coerceIn(0, mapHeight * 6 / 10)
        height = with(density) { covered.toDp() }
      }
  }
  return height
}

/** The one screen: the live map under a sheet with the pickup card, routes and a route's detail. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CitizenScreen(model: CitizenViewModel = viewModel()) {
  val state by model.state.collectAsStateWithLifecycle()
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  val scaffold = rememberBottomSheetScaffoldState()
  val scope = rememberCoroutineScope()
  var query by rememberSaveable { mutableStateOf("") }
  // Ages and "hoy/mañana" read the clock, so it ticks while the screen shows.
  val now by produceState(Instant.now()) {
    while (true) {
      delay(5_000)
      value = Instant.now()
    }
  }

  LaunchedEffect(lifecycleOwner) {
    lifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) { model.poll() }
  }
  LaunchedEffect(state.notice) {
    val notice = state.notice ?: return@LaunchedEffect
    scaffold.snackbarHostState.showSnackbar(notice)
    model.dismissNotice()
  }
  LaunchedEffect(state.picking) {
    if (state.picking) scaffold.bottomSheetState.partialExpand()
  }
  BackHandler(enabled = state.picking || state.selectedId != null) {
    if (state.picking) model.cancelPicking() else model.closeRoute()
  }

  val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { grants ->
    if (grants.values.any { it }) model.locate() else model.locationUnavailable()
  }
  val useLocation = {
    if (hasLocationPermission(context)) model.locate() else permission.launch(LOCATION_PERMISSIONS)
  }
  val topInset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
  var mapHeight by remember { mutableIntStateOf(0) }
  val sheetHeight = settledSheetHeight(scaffold.bottomSheetState, mapHeight)

  BottomSheetScaffold(
    scaffoldState = scaffold,
    sheetPeekHeight = PEEK,
    snackbarHost = { SnackbarHost(it) },
    sheetContent = {
      val selectedId = state.selectedId
      if (selectedId != null) {
        RouteSheet(state = state, routeId = selectedId, now = now, onBack = model::closeRoute)
      } else {
        HomeSheet(
          state = state,
          now = now,
          query = query,
          onQuery = { query = it },
          onSearchFocus = { scope.launch { scaffold.bottomSheetState.expand() } },
          onUseLocation = useLocation,
          onPickOnMap = model::startPicking,
          onRoute = model::selectRoute,
        )
      }
    },
  ) {
    Box(modifier = Modifier.fillMaxSize().onSizeChanged { mapHeight = it.height }) {
      CitizenMap(
        positions = state.positions,
        route = state.route,
        pickup = state.pickup,
        approachingTruckIds = state.arrivals.orEmpty().filterIsInstance<Arrival.Approaching>().mapTo(HashSet()) { it.truckId },
        picking = state.picking,
        routeColor = BrandGreen,
        topInset = topInset,
        bottomInset = sheetHeight ?: PEEK,
        onPick = model::pick,
        onTruck = model::selectRoute,
        modifier = Modifier.fillMaxSize(),
      )
      if (state.picking) {
        PickingBanner(onCancel = model::cancelPicking, modifier = Modifier.padding(top = topInset + 12.dp))
      }
    }
  }
}

private fun hasLocationPermission(context: Context): Boolean = LOCATION_PERMISSIONS.any {
  ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
}

@Composable
private fun PickingBanner(onCancel: () -> Unit, modifier: Modifier = Modifier) {
  Surface(
    shape = RoundedCornerShape(28.dp),
    color = MaterialTheme.colorScheme.inverseSurface,
    shadowElevation = 6.dp,
    modifier = modifier.padding(horizontal = 16.dp).fillMaxWidth(),
  ) {
    Row(
      verticalAlignment = Alignment.CenterVertically,
      modifier = Modifier.padding(start = 20.dp, end = 8.dp, top = 4.dp, bottom = 4.dp),
    ) {
      Text(
        "Toca tu calle en el mapa",
        color = MaterialTheme.colorScheme.inverseOnSurface,
        style = MaterialTheme.typography.bodyLarge,
        modifier = Modifier.weight(1f),
      )
      TextButton(onClick = onCancel) {
        Text("Cancelar", color = MaterialTheme.colorScheme.inversePrimary)
      }
    }
  }
}

@Composable
private fun HomeSheet(
  state: CitizenState,
  now: Instant,
  query: String,
  onQuery: (String) -> Unit,
  onSearchFocus: () -> Unit,
  onUseLocation: () -> Unit,
  onPickOnMap: () -> Unit,
  onRoute: (String) -> Unit,
) {
  val live = state.positions.map { it.routeId }.toSet()
  val routes = filterRoutes(state.routes, query)
  // imePadding shrinks the list above the keyboard, so the focused search
  // field and its results stay in view.
  LazyColumn(modifier = Modifier.imePadding(), contentPadding = WindowInsets.navigationBars.asPaddingValues()) {
    item {
      Column(modifier = Modifier.padding(horizontal = 20.dp).padding(bottom = 12.dp)) {
        Text("Lima Limpia", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
        Text(truckCount(state.positions.size), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (state.stale) {
          Text(
            "Sin conexión. Lo que ves puede estar desactualizado.",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.error,
          )
        }
      }
    }
    item {
      PickupCard(
        pickup = state.pickup,
        arrivals = state.arrivals,
        locating = state.locating,
        now = now,
        onUseLocation = onUseLocation,
        onPickOnMap = onPickOnMap,
        onRoute = onRoute,
      )
    }
    item {
      OutlinedTextField(
        value = query,
        onValueChange = onQuery,
        singleLine = true,
        placeholder = { Text("Buscar ruta o distrito") },
        shape = RoundedCornerShape(28.dp),
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 16.dp, vertical = 12.dp)
          .onFocusChanged { if (it.isFocused) onSearchFocus() },
      )
    }
    when {
      state.routes.isEmpty() && state.stale -> item { SheetMessage("No pudimos cargar las rutas.") }
      state.routes.isEmpty() -> item {
        Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
      }
      routes.isEmpty() -> item { SheetMessage("Ninguna ruta coincide con “$query”.") }
      else -> items(routes, key = { it.id }) { route ->
        RouteRow(route = route, live = route.id in live, onClick = { onRoute(route.id) })
      }
    }
  }
}

/** Routes whose name or district contains every word of [query], ignoring case and accents. */
fun filterRoutes(routes: List<PublicRoute>, query: String): List<PublicRoute> {
  val words = fold(query).split(' ').filter { it.isNotBlank() }
  if (words.isEmpty()) return routes
  return routes.filter { route ->
    val text = fold("${route.name} ${route.municipalityName}")
    words.all { it in text }
  }
}

private fun fold(text: String): String =
  java.text.Normalizer.normalize(text.lowercase(), java.text.Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")

private fun truckCount(count: Int): String = when (count) {
  0 -> "Ningún camión en ruta ahora"
  1 -> "1 camión en ruta"
  else -> "$count camiones en ruta"
}

@Composable
private fun PickupCard(
  pickup: GeoPoint?,
  arrivals: List<Arrival>?,
  locating: Boolean,
  now: Instant,
  onUseLocation: () -> Unit,
  onPickOnMap: () -> Unit,
  onRoute: (String) -> Unit,
) {
  Card(
    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
  ) {
    // The "Cambiar" header keeps its 48 dp touch target, which already
    // spaces it from the card edge and the first arrival.
    val top = if (pickup == null) 16.dp else 4.dp
    val gap = if (pickup == null) 8.dp else 0.dp
    Column(
      modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp, top = top),
      verticalArrangement = Arrangement.spacedBy(gap),
    ) {
      if (pickup == null) {
        Text("¿Cuándo pasa el camión por tu casa?", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        Text("Marca tu calle y te decimos cuándo llega.", style = MaterialTheme.typography.bodyMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Button(onClick = onUseLocation, enabled = !locating) {
            if (locating) {
              CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
            } else {
              Text("Usar mi ubicación")
            }
          }
          OutlinedButton(onClick = onPickOnMap) { Text("Elegir en el mapa") }
        }
        return@Column
      }
      Row(verticalAlignment = Alignment.CenterVertically) {
        Text("Tu recojo", style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f))
        TextButton(onClick = onPickOnMap) { Text("Cambiar") }
      }
      when {
        arrivals == null -> LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
        arrivals.isEmpty() -> Text("Ningún camión pasa a menos de 200 m de tu punto.", style = MaterialTheme.typography.bodyLarge)
        else -> arrivals.take(3).forEachIndexed { index, arrival ->
          if (index > 0) HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.12f))
          ArrivalLine(arrival = arrival, now = now, prominent = index == 0, modifier = Modifier.clickable { onRoute(arrival.routeId) })
        }
      }
    }
  }
}

@Composable
fun ArrivalLine(arrival: Arrival, now: Instant, prominent: Boolean, modifier: Modifier = Modifier) {
  val (headline, detail) = arrivalText(arrival, now)
  Column(modifier = modifier.fillMaxWidth().padding(vertical = 4.dp)) {
    Text(
      headline,
      style = if (prominent) MaterialTheme.typography.headlineSmall else MaterialTheme.typography.titleMedium,
      fontWeight = FontWeight.SemiBold,
    )
    Text(detail, style = MaterialTheme.typography.bodyMedium)
  }
}

@Composable
private fun RouteRow(route: PublicRoute, live: Boolean, onClick: () -> Unit) {
  ListItem(
    headlineContent = { Text(route.name) },
    supportingContent = { Text("${route.municipalityName} · ${scheduleSummary(route.schedules)}") },
    trailingContent = { if (live) LiveBadge() },
    modifier = Modifier.clickable(onClick = onClick),
  )
}

@Composable
fun LiveBadge() {
  Surface(shape = CircleShape, color = MaterialTheme.colorScheme.primary) {
    Text(
      "En ruta",
      style = MaterialTheme.typography.labelMedium,
      color = MaterialTheme.colorScheme.onPrimary,
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
    )
  }
}

@Composable
fun SheetMessage(text: String) {
  Text(
    text,
    style = MaterialTheme.typography.bodyMedium,
    color = MaterialTheme.colorScheme.onSurfaceVariant,
    modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp),
  )
}
