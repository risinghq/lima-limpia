import org.openapitools.generator.gradle.plugin.tasks.GenerateTask

plugins {
  alias(libs.plugins.android.library)
  alias(libs.plugins.kotlin.serialization)
  alias(libs.plugins.openapi.generator)
}

val generatedModels = layout.buildDirectory.dir("generated/openapi")

// The schemas the apps read or send, including the ones they reference, by
// the names the generator gives inline schemas before it camel-cases them.
// It mistypes some others (a literal `true`, the citizen oneOf), so it does
// not generate the whole contract.
val apiModels = listOf(
  "_api_driver_location_post_request",
  "_api_driver_location_post_request_points_inner",
  "_api_driver_route_current_get_200_response",
  "AssignmentWithDetails",
  "Organization",
  "RouteWaypoint",
  "setActiveOrganization_request",
  "signInEmail_request",
)

// The models come from the API's committed contract, so a change there that
// breaks the app fails this build instead of a request in the field.
val generateApiModels = tasks.register<GenerateTask>("generateApiModels") {
  generatorName.set("kotlin")
  inputSpec.set(rootProject.file("../api/openapi.json").path)
  outputDir.set(generatedModels.map { it.asFile.path })
  modelPackage.set("sh.rising.limalimpia.core.model")
  globalProperties.set(
    mapOf("models" to apiModels.joinToString(","), "modelDocs" to "false", "modelTests" to "false"),
  )
  cleanupOutput.set(true)
  configOptions.set(
    mapOf(
      "serializationLibrary" to "kotlinx_serialization",
      "dateLibrary" to "string",
      "enumPropertyNaming" to "UPPERCASE",
      "sourceFolder" to "src/main/kotlin",
    ),
  )
  typeMappings.set(mapOf("number" to "kotlin.Double", "decimal" to "kotlin.Double"))
}

android {
  namespace = "sh.rising.limalimpia.core"
  compileSdk { version = release(37) { minorApiLevel = 2 } }
  defaultConfig {
    minSdk = 26
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

androidComponents {
  onVariants { variant ->
    variant.sources.kotlin?.addStaticSourceDirectory(
      generatedModels.get().dir("src/main/kotlin").asFile.path,
    )
  }
}

kotlin {
  jvmToolchain(17)
}

tasks.named("preBuild") {
  dependsOn(generateApiModels)
}

dependencies {
  api(libs.kotlinx.serialization.json)
  api(libs.kotlinx.coroutines.android)
  implementation(libs.androidx.datastore.preferences)
  api(libs.ktor.client.core)
  implementation(libs.ktor.client.okhttp)
  implementation(libs.ktor.client.content.negotiation)
  implementation(libs.ktor.serialization.kotlinx.json)

  testImplementation(libs.junit)
  testImplementation(libs.kotlinx.coroutines.test)
  testImplementation(libs.ktor.client.mock)
}
