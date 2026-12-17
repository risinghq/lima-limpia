package sh.rising.limalimpia.citizen

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import org.maplibre.android.MapLibre
import sh.rising.limalimpia.citizen.lessons.QuizProgressStore
import sh.rising.limalimpia.core.DataStoreSessionStore
import sh.rising.limalimpia.core.LimaApi

/** Holds the objects every screen shares. */
class CitizenApp : Application() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

  val session by lazy { DataStoreSessionStore(this) }
  val api by lazy { LimaApi(BuildConfig.API_BASE_URL, session) }
  val pickupPoint by lazy { PickupPointStore(this) }
  val quizProgress by lazy { QuizProgressStore(this) }
  val arrivalAlerts by lazy { ArrivalAlerts(this, api, session, pickupPoint, scope) }

  override fun onCreate() {
    super.onCreate()
    MapLibre.getInstance(this)
    if (ArrivalAlerts.available) {
      startFirebase()
      arrivalAlerts.start()
    }
  }

  // The options come from BuildConfig, not the google-services plugin, so a
  // build without the Firebase file still compiles and runs.
  private fun startFirebase() {
    val options = FirebaseOptions.Builder()
      .setApplicationId(BuildConfig.FIREBASE_APP_ID)
      .setApiKey(BuildConfig.FIREBASE_API_KEY)
      .setProjectId(BuildConfig.FIREBASE_PROJECT_ID)
      .setGcmSenderId(BuildConfig.FIREBASE_SENDER_ID)
      .build()
    FirebaseApp.initializeApp(this, options)
    val channel = NotificationChannel(ArrivalAlerts.CHANNEL, "Camión cerca", NotificationManager.IMPORTANCE_HIGH)
    channel.description = "Aviso cuando el camión está a unos 10 minutos de tu punto de recojo."
    getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
  }
}

val Context.citizenApp: CitizenApp
  get() = applicationContext as CitizenApp
