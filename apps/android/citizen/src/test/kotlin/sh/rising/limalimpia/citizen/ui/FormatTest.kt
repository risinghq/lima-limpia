package sh.rising.limalimpia.citizen.ui

import java.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Test
import sh.rising.limalimpia.core.Arrival
import sh.rising.limalimpia.core.model.PublicRoute
import sh.rising.limalimpia.core.model.PublicRouteSchedulesInner

class FormatTest {
  // Wednesday 2026-12-16, 22:30 in Lima (UTC-5).
  private val now = Instant.parse("2026-12-17T03:30:00Z")

  @Test
  fun `pass times read as today, tomorrow or a weekday in Lima time`() {
    assertEquals("hoy ~23:10", dayAndTime(Instant.parse("2026-12-17T04:10:00Z"), now))
    assertEquals("mañana ~07:00", dayAndTime(Instant.parse("2026-12-17T12:00:00Z"), now))
    assertEquals("el viernes ~07:00", dayAndTime(Instant.parse("2026-12-18T12:00:00Z"), now))
  }

  @Test
  fun `each arrival status gets its own headline`() {
    val approaching = Arrival.Approaching("r", "Ruta 4", "Miraflores", 80, "t", "Camión 2", 6)
    val arriving = Arrival.Approaching("r", "Ruta 4", "Miraflores", 80, "t", "Camión 2", 1)
    val scheduled = Arrival.Scheduled("r", "Ruta 4", "Miraflores", 80, "2026-12-17T12:00:00Z")

    assertEquals("Camión a ~6 min" to "Camión 2 · Ruta 4", arrivalText(approaching, now))
    assertEquals("El camión está llegando", arrivalText(arriving, now).first)
    assertEquals("Pasa mañana ~07:00" to "Ruta 4", arrivalText(scheduled, now))
  }

  @Test
  fun `schedules group the days that share a start time, Monday first`() {
    val schedules = listOf(0 to "19:00", 5 to "07:00", 1 to "07:00", 3 to "07:00")
      .map { (day, time) -> PublicRouteSchedulesInner(dayOfWeek = day, startTime = time) }

    assertEquals("Lun, Mié, Vie · 07:00 / Dom · 19:00", scheduleSummary(schedules))
  }

  @Test
  fun `search matches route and district words regardless of accents and case`() {
    val routes = listOf(route("Ruta Centro", "San Martín de Porres"), route("Ruta Playa", "Miraflores"))

    assertEquals(listOf("Ruta Centro"), filterRoutes(routes, "martin centro").map { it.name })
    assertEquals(listOf("Ruta Playa"), filterRoutes(routes, "MIRA").map { it.name })
    assertEquals(routes, filterRoutes(routes, "  "))
  }

  private fun route(name: String, district: String) = PublicRoute(
    id = name,
    name = name,
    estimatedDurationMinutes = 90,
    municipalityId = district,
    municipalityName = district,
    schedules = emptyList(),
  )
}
