package sh.rising.limalimpia.driver.tracking

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.location.LocationListenerCompat
import androidx.core.location.LocationManagerCompat
import androidx.core.location.LocationRequestCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.lifecycleScope
import java.time.Instant
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import sh.rising.limalimpia.core.LocationFix
import sh.rising.limalimpia.driver.MainActivity
import sh.rising.limalimpia.driver.R
import sh.rising.limalimpia.driver.driverApp

/**
 * Records GPS fixes while a route runs and uploads them every
 * [FLUSH_INTERVAL_MS]. A foreground service of type location keeps receiving
 * fixes with the screen off, without the background location permission.
 */
class TrackingService : LifecycleService() {
  private val locationManager by lazy { getSystemService(LocationManager::class.java) }
  private val listener = LocationListenerCompat { location -> record(location) }
  private var tracking = false

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    super.onStartCommand(intent, flags, startId)
    val route = intent?.getStringExtra(EXTRA_ROUTE_NAME).orEmpty()
    ServiceCompat.startForeground(
      this,
      NOTIFICATION_ID,
      notification(route),
      ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION,
    )
    if (!tracking) startTracking()
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    LocationManagerCompat.removeUpdates(locationManager, listener)
    super.onDestroy()
  }

  private fun startTracking() {
    val request = LocationRequestCompat.Builder(FIX_INTERVAL_MS)
      .setQuality(LocationRequestCompat.QUALITY_HIGH_ACCURACY)
      .build()
    try {
      LocationManagerCompat.requestLocationUpdates(
        locationManager,
        LocationManager.GPS_PROVIDER,
        request,
        ContextCompat.getMainExecutor(this),
        listener,
      )
    } catch (_: SecurityException) {
      // The permission was revoked after the route started.
      stopSelf()
      return
    }
    tracking = true
    lifecycleScope.launch {
      while (isActive) {
        delay(FLUSH_INTERVAL_MS)
        driverApp.uploader.flush()
      }
    }
  }

  private fun record(location: Location) {
    val fix = LocationFix(
      lat = location.latitude,
      lng = location.longitude,
      recordedAt = Instant.ofEpochMilli(location.time).toString(),
      // Metres per second, as the platform reports it.
      speed = if (location.hasSpeed()) location.speed.toDouble() else null,
      heading = if (location.hasBearing()) location.bearing.toDouble() else null,
    )
    lifecycleScope.launch { driverApp.queue.add(fix) }
  }

  private fun notification(route: String): Notification {
    val manager = getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_ID, getString(R.string.tracking_channel), NotificationManager.IMPORTANCE_LOW),
    )
    val open = PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java),
      PendingIntent.FLAG_IMMUTABLE,
    )
    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_truck)
      .setContentTitle(getString(R.string.tracking_title))
      .setContentText(getString(R.string.tracking_route, route))
      .setContentIntent(open)
      .setOngoing(true)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()
  }

  companion object {
    private const val CHANNEL_ID = "tracking"
    private const val NOTIFICATION_ID = 1
    private const val EXTRA_ROUTE_NAME = "route_name"
    private const val FIX_INTERVAL_MS = 5_000L
    private const val FLUSH_INTERVAL_MS = 10_000L

    fun start(context: Context, routeName: String) {
      val intent = Intent(context, TrackingService::class.java).putExtra(EXTRA_ROUTE_NAME, routeName)
      ContextCompat.startForegroundService(context, intent)
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, TrackingService::class.java))
    }
  }
}
