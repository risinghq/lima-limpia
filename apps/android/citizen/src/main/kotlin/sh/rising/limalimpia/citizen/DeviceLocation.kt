package sh.rising.limalimpia.citizen

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import kotlin.coroutines.resume
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.asFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.firstOrNull
import kotlinx.coroutines.flow.flatMapMerge
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

private const val FIX_TIMEOUT_MS = 15_000L

val LOCATION_PERMISSIONS = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)

fun hasLocationPermission(context: Context): Boolean = LOCATION_PERMISSIONS.any {
  ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED
}

/**
 * One fix of the phone's position, or null when location is off or no fix
 * arrives in time. The caller holds a location permission.
 *
 * Every enabled provider is asked at once and the first fix wins: the fused
 * provider answers null at once when it holds no recent fix, while GPS or the
 * network provider can still find one.
 */
@OptIn(ExperimentalCoroutinesApi::class)
@SuppressLint("MissingPermission")
suspend fun currentLocation(context: Context): GeoPoint? {
  val manager = context.getSystemService(LocationManager::class.java) ?: return null
  val providers = enabledProviders(manager)
  if (providers.isEmpty()) return null
  val location = withTimeoutOrNull(FIX_TIMEOUT_MS) {
    providers.asFlow()
      .flatMapMerge { provider -> flow { emit(fix(context, manager, provider)) } }
      .filterNotNull()
      .firstOrNull()
  } ?: providers.firstNotNullOfOrNull { manager.getLastKnownLocation(it) }
  return location?.let { GeoPoint(it.latitude, it.longitude) }
}

@SuppressLint("MissingPermission")
private suspend fun fix(context: Context, manager: LocationManager, provider: String): Location? =
  suspendCancellableCoroutine { continuation ->
    val signal = CancellationSignal()
    continuation.invokeOnCancellation { signal.cancel() }
    LocationManagerCompat.getCurrentLocation(manager, provider, signal, ContextCompat.getMainExecutor(context)) {
      continuation.resume(it)
    }
  }

private fun enabledProviders(manager: LocationManager): List<String> = buildList {
  if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) add(LocationManager.FUSED_PROVIDER)
  add(LocationManager.NETWORK_PROVIDER)
  add(LocationManager.GPS_PROVIDER)
}.filter { runCatching { manager.isProviderEnabled(it) }.getOrDefault(false) }
