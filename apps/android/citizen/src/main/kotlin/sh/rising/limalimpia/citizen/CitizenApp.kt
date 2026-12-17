package sh.rising.limalimpia.citizen

import android.app.Application
import android.content.Context
import org.maplibre.android.MapLibre
import sh.rising.limalimpia.citizen.lessons.QuizProgressStore
import sh.rising.limalimpia.core.DataStoreSessionStore
import sh.rising.limalimpia.core.LimaApi

/** Holds the objects every screen shares. */
class CitizenApp : Application() {
  val session by lazy { DataStoreSessionStore(this) }
  val api by lazy { LimaApi(BuildConfig.API_BASE_URL, session) }
  val pickupPoint by lazy { PickupPointStore(this) }
  val quizProgress by lazy { QuizProgressStore(this) }

  override fun onCreate() {
    super.onCreate()
    MapLibre.getInstance(this)
  }
}

val Context.citizenApp: CitizenApp
  get() = applicationContext as CitizenApp
