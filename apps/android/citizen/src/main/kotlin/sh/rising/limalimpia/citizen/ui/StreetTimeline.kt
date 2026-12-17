package sh.rising.limalimpia.citizen.ui

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import sh.rising.limalimpia.citizen.GeoPoint

/** A run of consecutive stops on one street, and where it starts along the path, 0 to 1. */
data class StreetStep(val name: String, val fraction: Double)

/**
 * The streets a route visits in order. Consecutive stops on the same street
 * merge into one step; a stop with no street name becomes "Punto N". Each
 * step's fraction compares directly with a truck's `progress`, which the API
 * measures the same way: length along the path.
 */
fun streetTimeline(path: List<GeoPoint>, stops: List<Pair<String?, GeoPoint>>): List<StreetStep> {
  val fractions = stops.map { (_, point) -> fractionAlong(path, point) }
  val steps = mutableListOf<StreetStep>()
  stops.forEachIndexed { index, (street, _) ->
    val name = street?.takeIf { it.isNotBlank() } ?: "Punto ${index + 1}"
    if (steps.lastOrNull()?.name != name) steps += StreetStep(name, fractions[index])
  }
  return steps
}

/** Where along [path] the point nearest to [point] lies, as a fraction of the path's length. */
fun fractionAlong(path: List<GeoPoint>, point: GeoPoint): Double {
  if (path.size < 2) return 0.0
  // An equirectangular projection around the point: exact enough within a district.
  val metersPerLat = 111_320.0
  val metersPerLng = metersPerLat * cos(point.lat * PI / 180)
  fun x(p: GeoPoint) = (p.lng - point.lng) * metersPerLng
  fun y(p: GeoPoint) = (p.lat - point.lat) * metersPerLat

  var travelled = 0.0
  var bestDistance = Double.MAX_VALUE
  var bestAt = 0.0
  for ((a, b) in path.zipWithNext()) {
    val dx = x(b) - x(a)
    val dy = y(b) - y(a)
    val length = hypot(dx, dy)
    val t = if (length == 0.0) 0.0 else ((-x(a) * dx - y(a) * dy) / (length * length)).coerceIn(0.0, 1.0)
    val distance = hypot(x(a) + t * dx, y(a) + t * dy)
    if (distance < bestDistance) {
      bestDistance = distance
      bestAt = travelled + t * length
    }
    travelled += length
  }
  return if (travelled == 0.0) 0.0 else bestAt / travelled
}
