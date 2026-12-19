package sh.rising.limalimpia.core

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.defaultRequest
import io.ktor.client.request.HttpRequestBuilder
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.parameter
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsText
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.http.encodeURLPathPart
import io.ktor.http.isSuccess
import io.ktor.serialization.kotlinx.json.json
import java.io.IOException
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import sh.rising.limalimpia.core.model.ApiDriverLocationPostRequest
import sh.rising.limalimpia.core.model.ApiDriverLocationPostRequestPointsInner
import sh.rising.limalimpia.core.model.ApiDriverRouteCurrentGet200Response
import sh.rising.limalimpia.core.model.AssignmentWithDetails
import sh.rising.limalimpia.core.model.CitizenIssueReport
import sh.rising.limalimpia.core.model.GetPublicRoute200Response
import sh.rising.limalimpia.core.model.ListCitizenIssues200Response
import sh.rising.limalimpia.core.model.ListPublicPositions200Response
import sh.rising.limalimpia.core.model.ListPublicRoutes200Response
import sh.rising.limalimpia.core.model.Organization
import sh.rising.limalimpia.core.model.PublicPosition
import sh.rising.limalimpia.core.model.PublicRoute
import sh.rising.limalimpia.core.model.PublicRouteDetail
import sh.rising.limalimpia.core.model.RegisterCitizenPushTokenRequest
import sh.rising.limalimpia.core.model.ReportCitizenIssueRequest
import sh.rising.limalimpia.core.model.SetActiveOrganizationRequest
import sh.rising.limalimpia.core.model.SignInEmail200Response
import sh.rising.limalimpia.core.model.SignInEmailRequest
import sh.rising.limalimpia.core.model.SignUpEmailRequest
import sh.rising.limalimpia.core.model.UpdateCitizenLocationRequest
import sh.rising.limalimpia.core.model.UploadCitizenPhoto201Response

/** A response outside 2xx. [message] is the server's own text when it sent one. */
class ApiException(val status: Int, message: String) : Exception(message) {
  /** The same request can succeed later: the server failed, or the session or rate limit blocked it. */
  val isRetryable: Boolean
    get() = status >= 500 || status == 401 || status == 408 || status == 429
}

typealias LocationFix = ApiDriverLocationPostRequestPointsInner
typealias IssueType = ReportCitizenIssueRequest.Type

/**
 * The calls the Android apps make to apps/api. Request and response types are
 * generated from apps/api/openapi.json. A network failure surfaces as the
 * engine's IOException, a refused request as [ApiException].
 */
class LimaApi(
  baseUrl: String,
  private val session: SessionStore,
  engine: HttpClientEngine = OkHttp.create(),
) {
  private val json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
  }

  private val client = HttpClient(engine) {
    expectSuccess = false
    install(ContentNegotiation) { json(json) }
    defaultRequest {
      url(baseUrl.trimEnd('/') + "/")
      contentType(ContentType.Application.Json)
    }
  }

  suspend fun signIn(email: String, password: String) {
    saveSignIn(client.post("api/auth/sign-in/email") { setBody(SignInEmailRequest(email, password)) })
  }

  /** Creates a citizen account and signs it in. */
  suspend fun signUp(name: String, email: String, password: String) {
    saveSignIn(client.post("api/auth/sign-up/email") { setBody(SignUpEmailRequest(name, email, password)) })
  }

  private suspend fun saveSignIn(response: HttpResponse) {
    ensureSuccess(response)
    val token = response.headers[AUTH_TOKEN_HEADER]
      ?: throw ApiException(response.status.value, "The server did not return a session token")
    val user = response.body<SignInEmail200Response>().user
    session.saveSignIn(token, user.name, user.email)
  }

  suspend fun signOut() {
    // The local token goes even offline, so signing out never strands the user.
    try {
      client.post("api/auth/sign-out") { authorize() }
    } catch (_: IOException) {
    }
    session.clear()
  }

  suspend fun organizations(): List<Organization> =
    ensureSuccess(client.get("api/auth/organization/list") { authorize() }).body()

  suspend fun setActiveOrganization(organizationId: String) {
    ensureSuccess(
      client.post("api/auth/organization/set-active") {
        authorize()
        setBody(SetActiveOrganizationRequest(organizationId))
      },
    )
    session.saveOrganization(organizationId)
  }

  /** Today's scheduled or active assignment, or null when the driver has none. */
  suspend fun currentAssignment(): AssignmentWithDetails? {
    val response = client.get("api/driver/route/current") { authorize() }
    if (response.status == HttpStatusCode.NotFound) return null
    return ensureSuccess(response).body<ApiDriverRouteCurrentGet200Response>().`data`
  }

  suspend fun startAssignment(id: String) {
    ensureSuccess(client.post("api/driver/assignments/$id/start") { authorize() })
  }

  suspend fun completeAssignment(id: String) {
    ensureSuccess(client.post("api/driver/assignments/$id/complete") { authorize() })
  }

  /** Sends up to [MAX_BATCH] fixes; the server keeps their order by `recorded_at`. */
  suspend fun sendLocations(points: List<LocationFix>) {
    require(points.size in 1..MAX_BATCH) { "A batch holds 1 to $MAX_BATCH fixes" }
    ensureSuccess(
      client.post("api/driver/location") {
        authorize()
        setBody(ApiDriverLocationPostRequest(points))
      },
    )
  }

  /** Every active route with its weekly schedule. Needs no session. */
  suspend fun publicRoutes(): List<PublicRoute> =
    ensureSuccess(client.get("api/public/routes")).body<ListPublicRoutes200Response>().`data`

  /** One route with its collection points, or null when it is unknown or inactive. */
  suspend fun publicRoute(id: String): PublicRouteDetail? {
    val response = client.get("api/public/routes/$id")
    if (response.status == HttpStatusCode.NotFound) return null
    return ensureSuccess(response).body<GetPublicRoute200Response>().`data`
  }

  /** The last position of every truck on an active route. */
  suspend fun positions(): List<PublicPosition> =
    ensureSuccess(client.get("api/public/positions")).body<ListPublicPositions200Response>().`data`

  /** When a truck reaches the point, for each route passing it, nearest first. */
  suspend fun arrivals(lat: Double, lng: Double): List<Arrival> =
    ensureSuccess(
      client.get("api/public/arrivals") {
        parameter("lat", lat)
        parameter("lng", lng)
      },
    ).body<ArrivalsResponse>().data

  /** Files a citizen report at the point. [photoUrl] comes from [uploadPhoto]. */
  suspend fun reportIssue(type: IssueType, description: String?, lat: Double, lng: Double, photoUrl: String? = null) {
    ensureSuccess(
      client.post("api/citizen/issues") {
        authorize()
        setBody(ReportCitizenIssueRequest(type, lat, lng, description, photoUrl))
      },
    )
  }

  /** Stores a JPEG of at most 1 MB and returns the url a report links to. */
  suspend fun uploadPhoto(jpeg: ByteArray): String =
    ensureSuccess(
      client.post("api/citizen/photos") {
        authorize()
        contentType(ContentType.Image.JPEG)
        setBody(jpeg)
      },
    ).body<UploadCitizenPhoto201Response>().`data`.url

  /** Saves the citizen's home, the point the arrival alert watches. */
  suspend fun updateHomeLocation(lat: Double, lng: Double) {
    ensureSuccess(
      client.put("api/citizen/profile/location") {
        authorize()
        setBody(UpdateCitizenLocationRequest(lat, lng))
      },
    )
  }

  /** Sends push alerts to this Android device. */
  suspend fun registerPushToken(token: String) {
    ensureSuccess(
      client.put("api/citizen/push-token") {
        authorize()
        setBody(RegisterCitizenPushTokenRequest(token, RegisterCitizenPushTokenRequest.DeviceType.ANDROID))
      },
    )
  }

  suspend fun removePushToken(token: String) {
    ensureSuccess(
      client.delete("api/citizen/push-token/${token.encodeURLPathPart()}") { authorize() },
    )
  }

  /** The signed-in citizen's reports, newest first. */
  suspend fun myIssues(): List<CitizenIssueReport> =
    ensureSuccess(client.get("api/citizen/issues") { authorize() }).body<ListCitizenIssues200Response>().`data`

  private suspend fun HttpRequestBuilder.authorize() {
    session.current()?.token?.let { bearerAuth(it) }
  }

  private suspend fun ensureSuccess(response: HttpResponse): HttpResponse {
    if (response.status.isSuccess()) return response
    throw ApiException(response.status.value, errorMessage(response))
  }

  // apps/api errors carry `error`; Better Auth's carry `message`.
  private suspend fun errorMessage(response: HttpResponse): String {
    val body = runCatching { json.decodeFromString<JsonObject>(response.bodyAsText()) }.getOrNull()
    val text = body?.let { it["error"] ?: it["message"] }?.jsonPrimitive?.contentOrNull
    return text ?: response.status.description
  }

  companion object {
    const val MAX_BATCH = 100
    private const val AUTH_TOKEN_HEADER = "set-auth-token"
  }
}
