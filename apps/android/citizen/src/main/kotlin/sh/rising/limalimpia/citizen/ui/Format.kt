package sh.rising.limalimpia.citizen.ui

import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import sh.rising.limalimpia.core.Arrival
import sh.rising.limalimpia.core.model.PublicRouteSchedulesInner

/** Schedules, ETAs and the API's `day_of_week` are all in Lima time. */
val LIMA: ZoneId = ZoneId.of("America/Lima")

private val clock = DateTimeFormatter.ofPattern("HH:mm")

// Indexed by the API's day_of_week, where 0 is Sunday.
val DAY_NAMES = listOf("domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado")
private val DAY_SHORT = listOf("Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb")

// Monday first, as a Peruvian calendar reads.
val WEEK_ORDER = listOf(1, 2, 3, 4, 5, 6, 0)

/** "Lun, Mié, Vie · 07:00", one group per start time, or "Sin horario". */
fun scheduleSummary(schedules: List<PublicRouteSchedulesInner>): String {
  if (schedules.isEmpty()) return "Sin horario"
  return schedules
    .groupBy { it.startTime }
    .toSortedMap()
    .map { (time, days) ->
      val names = days.map { it.dayOfWeek }.distinct().sortedBy(WEEK_ORDER::indexOf).joinToString(", ") { DAY_SHORT[it] }
      "$names · $time"
    }
    .joinToString(" / ")
}

/** The headline and detail line of an arrival on the citizen's pickup card. */
fun arrivalText(arrival: Arrival, now: Instant): Pair<String, String> = when (arrival) {
  is Arrival.Approaching -> {
    val headline = if (arrival.etaMinutes <= 1) "El camión está llegando" else "Camión a ~${arrival.etaMinutes} min"
    headline to "${arrival.truckName} · ${arrival.routeName}"
  }
  is Arrival.Passed -> "El camión ya pasó" to arrival.routeName
  is Arrival.Scheduled -> "Pasa ${dayAndTime(Instant.parse(arrival.nextPassAt), now)}" to arrival.routeName
  is Arrival.Unscheduled -> "Sin horario publicado" to arrival.routeName
}

/** "hoy ~07:40", "mañana ~07:40" or "el jueves ~07:40". */
fun dayAndTime(at: Instant, now: Instant): String {
  val target = at.atZone(LIMA)
  val today = now.atZone(LIMA).toLocalDate()
  val day = when (target.toLocalDate()) {
    today -> "hoy"
    today.plusDays(1) -> "mañana"
    else -> "el " + DAY_NAMES[target.dayOfWeek.value % 7]
  }
  return "$day ~${target.format(clock)}"
}

// Spelled out because the JDK's Spanish short months carry a trailing dot on some phones.
private val MONTH_SHORT = listOf("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic")

/** "17 dic, 09:30" in Lima time: when a report was sent. */
fun dateAndTime(at: Instant): String {
  val local = at.atZone(LIMA)
  return "${local.dayOfMonth} ${MONTH_SHORT[local.monthValue - 1]}, ${local.format(clock)}"
}

/** "hace 20 s", "hace 3 min": how old a truck's last position is. */
fun age(recordedAt: String, now: Instant): String {
  val seconds = Duration.between(Instant.parse(recordedAt), now).seconds.coerceAtLeast(0)
  return if (seconds < 60) "hace $seconds s" else "hace ${seconds / 60} min"
}
