package sh.rising.limalimpia.driver

import android.app.Application
import android.content.Context
import java.io.File
import sh.rising.limalimpia.core.DataStoreSessionStore
import sh.rising.limalimpia.core.LimaApi
import sh.rising.limalimpia.driver.tracking.LocationQueue
import sh.rising.limalimpia.driver.tracking.LocationUploader

/** Holds the objects the activity and the tracking service share. */
class DriverApp : Application() {
  val session by lazy { DataStoreSessionStore(this) }
  val api by lazy { LimaApi(BuildConfig.API_BASE_URL, session) }
  val queue by lazy { LocationQueue(File(filesDir, "pending-locations.jsonl")) }
  val uploader by lazy { LocationUploader(queue, api::sendLocations) }
}

val Context.driverApp: DriverApp
  get() = applicationContext as DriverApp
