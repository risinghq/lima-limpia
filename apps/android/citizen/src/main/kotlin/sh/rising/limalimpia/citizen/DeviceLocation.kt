package sh.rising.limalimpia.citizen

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

private const val FIX_TIMEOUT_MS = 15_000L

/**
 * One fix of the phone's position, or null when location is off or no fix
 * arrives in time. The caller holds a location permission.
 */
@SuppressLint("MissingPermission")
suspend fun currentLocation(context: Context): GeoPoint? {
  val manager = context.getSystemService(LocationManager::class.java) ?: return null
  val provider = bestProvider(manager) ?: return null
  val location = withTimeoutOrNull(FIX_TIMEOUT_MS) {
    suspendCancellableCoroutine<Location?> { continuation ->
      val signal = CancellationSignal()
      continuation.invokeOnCancellation { signal.cancel() }
      LocationManagerCompat.getCurrentLocation(manager, provider, signal, ContextCompat.getMainExecutor(context)) {
        continuation.resume(it)
      }
    }
  } ?: manager.getLastKnownLocation(provider)
  return location?.let { GeoPoint(it.latitude, it.longitude) }
}

// A street-level fix is enough to find the routes within 200 m, so the
// network provider is preferred over waiting for GPS.
private fun bestProvider(manager: LocationManager): String? {
  val candidates = buildList {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) add(LocationManager.FUSED_PROVIDER)
    add(LocationManager.NETWORK_PROVIDER)
    add(LocationManager.GPS_PROVIDER)
  }
  return candidates.firstOrNull { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) }
}
