package sh.rising.limalimpia.citizen.ui

import org.junit.Assert.assertEquals
import org.junit.Test
import sh.rising.limalimpia.citizen.GeoPoint

class StreetTimelineTest {
  // An L: 0.01° north, then 0.01° east. Near the equator both legs are about the same length.
  private val path = listOf(GeoPoint(0.0, 0.0), GeoPoint(0.01, 0.0), GeoPoint(0.01, 0.01))

  @Test
  fun `a point beside the path maps to the nearest spot along it`() {
    assertEquals(0.25, fractionAlong(path, GeoPoint(0.005, 0.001)), 0.01)
    assertEquals(0.75, fractionAlong(path, GeoPoint(0.011, 0.005)), 0.01)
    assertEquals(1.0, fractionAlong(path, GeoPoint(0.02, 0.02)), 0.0001)
  }

  @Test
  fun `consecutive stops on one street merge and unnamed stops get a number`() {
    val steps = streetTimeline(
      path,
      listOf(
        "Av. Arequipa" to GeoPoint(0.002, 0.0),
        "Av. Arequipa" to GeoPoint(0.006, 0.0),
        null to GeoPoint(0.01, 0.002),
        "Jr. Ica" to GeoPoint(0.01, 0.008),
      ),
    )

    assertEquals(listOf("Av. Arequipa", "Punto 3", "Jr. Ica"), steps.map { it.name })
    assertEquals(listOf(0.1, 0.6, 0.9), steps.map { it.fraction }.map { Math.round(it * 10) / 10.0 })
  }
}
