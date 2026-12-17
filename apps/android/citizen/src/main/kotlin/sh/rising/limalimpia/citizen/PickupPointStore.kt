package sh.rising.limalimpia.citizen

import android.content.Context
import androidx.datastore.preferences.core.doublePreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

data class GeoPoint(val lat: Double, val lng: Double)

private val Context.pickupStore by preferencesDataStore("pickup")
private val LAT = doublePreferencesKey("lat")
private val LNG = doublePreferencesKey("lng")

/**
 * The point where the citizen puts out the bin. The arrivals call sends it as
 * a query; the server keeps it only after the citizen turns on truck alerts,
 * which need it to know when the truck is near.
 */
class PickupPointStore(private val context: Context) {
  val point: Flow<GeoPoint?> = context.pickupStore.data.map { prefs ->
    val lat = prefs[LAT]
    val lng = prefs[LNG]
    if (lat != null && lng != null) GeoPoint(lat, lng) else null
  }

  suspend fun save(point: GeoPoint) {
    context.pickupStore.edit {
      it[LAT] = point.lat
      it[LNG] = point.lng
    }
  }
}
