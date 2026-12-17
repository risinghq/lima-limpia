package sh.rising.limalimpia.citizen.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import java.time.Instant
import kotlin.math.roundToInt
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.citizen.R
import sh.rising.limalimpia.core.model.PublicPosition
import sh.rising.limalimpia.core.model.PublicRouteDetail

private val TABS = listOf("Llegadas", "Calles", "Horarios")

/** One route: when it reaches the pickup point, the streets it covers in order, and its week. */
@Composable
fun RouteSheet(state: CitizenState, routeId: String, now: Instant, onBack: () -> Unit) {
  val route = state.route
  val summary = state.routes.firstOrNull { it.id == routeId }
  val trucks = state.positions.filter { it.routeId == routeId }
  var tab by rememberSaveable(routeId) { mutableIntStateOf(0) }

  LazyColumn(contentPadding = WindowInsets.navigationBars.asPaddingValues()) {
    item {
      Row(verticalAlignment = Alignment.Top, modifier = Modifier.padding(start = 4.dp, end = 20.dp, bottom = 8.dp)) {
        IconButton(onClick = onBack) {
          Icon(painterResource(R.drawable.ic_arrow_back), contentDescription = "Volver")
        }
        Column(modifier = Modifier.weight(1f).padding(top = 8.dp)) {
          Text(route?.name ?: summary?.name.orEmpty(), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
          val municipality = route?.municipalityName ?: summary?.municipalityName
          val minutes = route?.estimatedDurationMinutes ?: summary?.estimatedDurationMinutes
          Text(
            listOfNotNull(municipality, minutes?.let { "~$it min de recorrido" }).joinToString(" · "),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        }
        if (trucks.isNotEmpty()) {
          Box(modifier = Modifier.padding(top = 12.dp)) { LiveBadge() }
        }
      }
    }
    if (route == null) {
      item {
        Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
      }
      return@LazyColumn
    }
    item {
      PrimaryTabRow(selectedTabIndex = tab) {
        TABS.forEachIndexed { index, title ->
          Tab(selected = tab == index, onClick = { tab = index }, text = { Text(title) })
        }
      }
    }
    when (tab) {
      0 -> arrivalsTab(state, routeId, trucks, now)
      1 -> streetsTab(route, trucks)
      else -> scheduleTab(route, now)
    }
  }
}

private fun LazyListScope.arrivalsTab(state: CitizenState, routeId: String, trucks: List<PublicPosition>, now: Instant) {
  item {
    Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp)) {
      Text("En tu punto de recojo", style = MaterialTheme.typography.labelLarge)
      val arrival = state.arrivals?.firstOrNull { it.routeId == routeId }
      when {
        state.pickup == null -> Text("Marca tu calle en el inicio para ver cuándo pasa.", style = MaterialTheme.typography.bodyLarge)
        state.arrivals == null -> CircularProgressIndicator(modifier = Modifier.padding(8.dp))
        arrival == null -> Text("Esta ruta no pasa a menos de 200 m de tu punto.", style = MaterialTheme.typography.bodyLarge)
        else -> ArrivalLine(arrival = arrival, now = now, prominent = true)
      }
    }
  }
  item {
    Text(
      "Camiones",
      style = MaterialTheme.typography.labelLarge,
      modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 8.dp),
    )
  }
  if (trucks.isEmpty()) {
    item { SheetMessage("Ningún camión hace esta ruta ahora.") }
    return
  }
  items(trucks, key = { it.truckId }) { truck ->
    ListItem(
      headlineContent = { Text(truck.truckName) },
      supportingContent = { Text("Lleva ${(truck.progress * 100).roundToInt()} % del recorrido · ${age(truck.recordedAt, now)}") },
    )
  }
}

private fun LazyListScope.streetsTab(route: PublicRouteDetail, trucks: List<PublicPosition>) {
  val steps = streetTimeline(
    path = route.path.map { GeoPoint(it.lat, it.lng) },
    stops = route.stops.sortedBy { it.sequenceOrder }.map { it.streetName to GeoPoint(it.lat, it.lng) },
  )
  if (steps.isEmpty()) {
    item { SheetMessage("Esta ruta no tiene calles registradas.") }
    return
  }
  // The furthest truck sets what is done: a street behind it has been collected.
  val progress = trucks.maxOfOrNull { it.progress }
  item {
    Text(
      if (progress == null) "Orden en que pasa el camión" else "Punto lleno: el camión ya pasó por esa calle",
      style = MaterialTheme.typography.bodySmall,
      color = MaterialTheme.colorScheme.onSurfaceVariant,
      modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp),
    )
  }
  items(steps.size) { index ->
    StreetRow(steps[index], passed = progress != null && steps[index].fraction <= progress)
  }
}

@Composable
private fun StreetRow(step: StreetStep, passed: Boolean) {
  val primary = MaterialTheme.colorScheme.primary
  Row(
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(16.dp),
    modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 10.dp),
  ) {
    val dot = Modifier.size(12.dp)
    Box(modifier = if (passed) dot.background(primary, CircleShape) else dot.border(2.dp, primary, CircleShape))
    Text(
      step.name,
      style = MaterialTheme.typography.bodyLarge,
      color = if (passed) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
    )
  }
}

private fun LazyListScope.scheduleTab(route: PublicRouteDetail, now: Instant) {
  val today = now.atZone(LIMA).dayOfWeek.value % 7
  items(WEEK_ORDER) { day ->
    val times = route.schedules.filter { it.dayOfWeek == day }.map { it.startTime }.sorted()
    val isToday = day == today
    val weight = if (isToday) FontWeight.SemiBold else FontWeight.Normal
    val color = if (isToday) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
    Row(modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp)) {
      Text(
        DAY_NAMES[day].replaceFirstChar { it.uppercase() } + if (isToday) " (hoy)" else "",
        fontWeight = weight,
        color = color,
        modifier = Modifier.weight(1f),
      )
      Text(
        if (times.isEmpty()) "Sin recojo" else times.joinToString(", "),
        fontWeight = weight,
        color = if (times.isEmpty()) MaterialTheme.colorScheme.onSurfaceVariant else color,
      )
    }
  }
}
