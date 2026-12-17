plugins {
  alias(libs.plugins.android.application)
  alias(libs.plugins.compose.compiler)
}

val citizenId = "sh.rising.limalimpia.citizen"

/**
 * Reads the Firebase options for [citizenId] from a google-services.json that
 * each deployment downloads from its own Firebase project. The file is
 * gitignored; without it every value is empty and the app hides push alerts.
 */
fun firebaseOptions(json: File): Map<String, String> {
  if (!json.exists()) return emptyMap()
  val root = groovy.json.JsonSlurper().parse(json) as Map<*, *>
  val project = root["project_info"] as Map<*, *>
  val client = (root["client"] as List<*>).map { it as Map<*, *> }.firstOrNull { client ->
    val info = client["client_info"] as Map<*, *>
    (info["android_client_info"] as Map<*, *>)["package_name"] == citizenId
  } ?: throw GradleException("${json.name} has no Android app for $citizenId")
  val apiKey = (client["api_key"] as List<*>).first() as Map<*, *>
  return mapOf(
    "FIREBASE_APP_ID" to (client["client_info"] as Map<*, *>)["mobilesdk_app_id"],
    "FIREBASE_API_KEY" to apiKey["current_key"],
    "FIREBASE_PROJECT_ID" to project["project_id"],
    "FIREBASE_SENDER_ID" to project["project_number"],
  ).mapValues { it.value.toString() }
}

val firebase = firebaseOptions(file("google-services.json"))

android {
  namespace = "sh.rising.limalimpia.citizen"
  compileSdk { version = release(37) { minorApiLevel = 2 } }
  defaultConfig {
    applicationId = citizenId
    minSdk = 26
    targetSdk = 37
    versionCode = 1
    versionName = "0.1.0"
    buildConfigField("String", "API_BASE_URL", "\"https://lima-api.vercel.app\"")
    for (key in listOf("FIREBASE_APP_ID", "FIREBASE_API_KEY", "FIREBASE_PROJECT_ID", "FIREBASE_SENDER_ID")) {
      buildConfigField("String", key, "\"${firebase[key].orEmpty()}\"")
    }
  }
  buildTypes {
    debug {
      // An emulator reaches the host's API on 10.0.2.2. Override with
      // -PapiBaseUrl=... to point a debug build at another server.
      val apiBaseUrl = providers.gradleProperty("apiBaseUrl").getOrElse("http://10.0.2.2:4000")
      buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
    }
    release {
      isMinifyEnabled = false
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  buildFeatures {
    compose = true
    buildConfig = true
  }
}

dependencies {
  implementation(project(":core"))

  val composeBom = platform(libs.androidx.compose.bom)
  implementation(composeBom)
  implementation(libs.androidx.core.ktx)
  implementation(libs.androidx.activity.compose)
  implementation(libs.androidx.datastore.preferences)
  implementation(libs.androidx.exifinterface)
  implementation(libs.androidx.lifecycle.runtime.compose)
  implementation(libs.androidx.lifecycle.viewmodel.compose)
  implementation(libs.androidx.compose.ui)
  implementation(libs.androidx.compose.ui.tooling.preview)
  implementation(libs.androidx.compose.material3)
  implementation(libs.maplibre.android)
  implementation(platform(libs.firebase.bom))
  implementation(libs.firebase.messaging)
  debugImplementation(libs.androidx.compose.ui.tooling)

  testImplementation(libs.junit)
}
