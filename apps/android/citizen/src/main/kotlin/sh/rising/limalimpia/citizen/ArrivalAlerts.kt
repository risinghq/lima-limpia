package sh.rising.limalimpia.citizen

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.google.android.gms.tasks.Task
import com.google.firebase.messaging.FirebaseMessaging
import java.io.IOException
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.LimaApi
import sh.rising.limalimpia.core.SessionStore

private val Context.alertStore by preferencesDataStore("alerts")
private val TOKEN = stringPreferencesKey("token")

/**
 * The "truck is 10 minutes away" alert. The server sends it to every push
 * token whose citizen has a home within reach of the route, so turning it on
 * stores the token and the pickup point on the account.
 */
class ArrivalAlerts(
  private val context: Context,
  private val api: LimaApi,
  private val session: SessionStore,
  private val pickup: PickupPointStore,
  private val scope: CoroutineScope,
) {
  /** The token the server holds for this phone, or null while alerts are off. */
  private val token: Flow<String?> = context.alertStore.data.map { it[TOKEN] }

  val enabled: Flow<Boolean> = token.map { it != null }

  /** Keeps the account's home in step with the pickup point while alerts are on. */
  fun start() {
    if (!available) return
    scope.launch {
      combine(token, pickup.point) { token, point -> point.takeIf { token != null } }
        .distinctUntilChanged()
        .collect { point -> if (point != null) bestEffort { api.updateHomeLocation(point.lat, point.lng) } }
    }
  }

  suspend fun enable(point: GeoPoint) {
    val messaging = FirebaseMessaging.getInstance()
    messaging.isAutoInitEnabled = true
    val token = messaging.token.await()
    api.registerPushToken(token)
    api.updateHomeLocation(point.lat, point.lng)
    context.alertStore.edit { it[TOKEN] = token }
  }

  /** Throws when the server cannot drop the token, so the switch stays on. */
  suspend fun disable() {
    val token = token.first() ?: return
    try {
      api.removePushToken(token)
    } catch (e: ApiException) {
      if (e.status != 401) throw e
    }
    forget()
  }

  /** Signs out after dropping this phone's token, so alerts stop with the account. */
  suspend fun signOut() {
    token.first()?.let { token ->
      bestEffort { api.removePushToken(token) }
      forget()
    }
    api.signOut()
  }

  fun tokenChanged(token: String) {
    scope.launch {
      if (this@ArrivalAlerts.token.first() == null || session.current() == null) return@launch
      bestEffort { api.registerPushToken(token) }
      context.alertStore.edit { it[TOKEN] = token }
    }
  }

  /** Shows an alert that arrives while the app is open; Android shows the others. */
  fun show(title: String?, body: String?) {
    val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
      PackageManager.PERMISSION_GRANTED
    if (!granted || title == null) return
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.ic_truck)
      .setContentTitle(title)
      .setContentText(body)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .build()
    NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
  }

  private suspend fun forget() {
    FirebaseMessaging.getInstance().isAutoInitEnabled = false
    runCatching { FirebaseMessaging.getInstance().deleteToken().await() }
    context.alertStore.edit { it.remove(TOKEN) }
  }

  private suspend fun bestEffort(call: suspend () -> Unit) {
    try {
      call()
    } catch (_: IOException) {
    } catch (_: ApiException) {
    }
  }

  companion object {
    /** Builds without a google-services.json have no Firebase project, so no alerts. */
    val available = BuildConfig.FIREBASE_APP_ID.isNotEmpty()

    /** The channel id the manifest names as Firebase's default. */
    const val CHANNEL = "arrivals"
    private const val NOTIFICATION_ID = 1
  }
}

private suspend fun <T> Task<T>.await(): T = suspendCancellableCoroutine { continuation ->
  addOnCompleteListener { task ->
    val error = task.exception
    when {
      error != null -> continuation.resumeWithException(error)
      task.isCanceled -> continuation.cancel()
      else -> continuation.resume(task.result)
    }
  }
}
