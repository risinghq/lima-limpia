package sh.rising.limalimpia.core

import io.ktor.client.engine.mock.MockEngine
import io.ktor.client.engine.mock.respond
import io.ktor.client.engine.mock.toByteArray
import io.ktor.client.request.HttpRequestData
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.content.TextContent
import io.ktor.http.headersOf
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private class MemorySessionStore : SessionStore {
  override val session = MutableStateFlow<Session?>(null)

  override suspend fun saveSignIn(token: String, name: String, email: String) {
    session.value = Session(token, name, email, session.value?.organizationId)
  }

  override suspend fun saveOrganization(organizationId: String) {
    session.value = session.value?.copy(organizationId = organizationId)
  }

  override suspend fun clear() {
    session.value = null
  }
}

private val json = headersOf(HttpHeaders.ContentType, "application/json")
private const val user = """{"user":{"id":"u1","name":"Ana","email":"ana@example.com","role":"citizen"}}"""

class LimaApiTest {
  private val store = MemorySessionStore()
  private val requests = mutableListOf<HttpRequestData>()

  private fun api(handler: suspend (HttpRequestData) -> Triple<HttpStatusCode, String, Map<String, String>>) =
    LimaApi(
      "http://api.test",
      store,
      MockEngine { request ->
        requests += request
        val (status, body, extra) = handler(request)
        val headers = headersOf(
          *(json.entries().map { it.key to it.value } + extra.map { it.key to listOf(it.value) }).toTypedArray(),
        )
        respond(body, status, headers)
      },
    )

  @Test
  fun `sign-in keeps the returned token and sends it on later calls`() = runTest {
    val api = api { request ->
      when (request.url.encodedPath) {
        "/api/auth/sign-in/email" -> Triple(HttpStatusCode.OK, user, mapOf("set-auth-token" to "signed.token"))
        else -> Triple(HttpStatusCode.OK, """[{"id":"o1","name":"Miraflores","slug":"miraflores"}]""", emptyMap())
      }
    }

    api.signIn("driver@example.com", "secret")
    val organizations = api.organizations()

    assertEquals("signed.token", store.session.value?.token)
    assertEquals("Bearer signed.token", requests.last().headers[HttpHeaders.Authorization])
    assertEquals("Miraflores", organizations.single().name)
  }

  @Test
  fun `sign-up keeps the new citizen's name and email with the token`() = runTest {
    val api = api { Triple(HttpStatusCode.OK, user, mapOf("set-auth-token" to "signed.token")) }

    api.signUp("Ana", "ana@example.com", "secret123")

    assertEquals(Session("signed.token", "Ana", "ana@example.com", null), store.session.value)
    val body = (requests.single().body as TextContent).text
    assertTrue(body, body.contains("\"name\":\"Ana\""))
  }

  @Test
  fun `a report goes out with its wire type and no empty fields`() = runTest {
    store.saveSignIn("signed.token", "Ana", "ana@example.com")
    val api = api { Triple(HttpStatusCode.Created, """{"data":{"message":"ok"}}""", emptyMap()) }

    api.reportIssue(IssueType.MISSED_COLLECTION, null, -12.12, -77.03)

    val request = requests.single()
    val body = (request.body as TextContent).text
    assertEquals("Bearer signed.token", request.headers[HttpHeaders.Authorization])
    assertTrue(body, body.contains("\"type\":\"missed_collection\""))
    assertFalse(body, body.contains("description"))
  }

  @Test
  fun `a photo goes up as raw JPEG and its url rides on the report`() = runTest {
    store.saveSignIn("signed.token", "Ana", "ana@example.com")
    val url = "http://api.test/api/public/photos/0b5a8d0e-1f7e-4a53-9a43-8f1c0c7f3a11"
    val api = api { request ->
      when (request.url.encodedPath) {
        "/api/citizen/photos" ->
          Triple(HttpStatusCode.Created, """{"data":{"id":"0b5a8d0e-1f7e-4a53-9a43-8f1c0c7f3a11","url":"$url"}}""", emptyMap())
        else -> Triple(HttpStatusCode.Created, """{"data":{"message":"ok"}}""", emptyMap())
      }
    }
    val jpeg = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 0xD9.toByte())

    val photoUrl = api.uploadPhoto(jpeg)
    api.reportIssue(IssueType.ILLEGAL_DUMPING, null, -12.12, -77.03, photoUrl)

    val upload = requests.first()
    assertEquals("image/jpeg", upload.body.contentType.toString())
    assertTrue(upload.body.toByteArray().contentEquals(jpeg))
    val report = (requests.last().body as TextContent).text
    assertTrue(report, report.contains("\"photo_url\":\"$url\""))
  }

  @Test
  fun `a push token is registered as android and removed by its encoded value`() = runTest {
    store.saveSignIn("signed.token", "Ana", "ana@example.com")
    val api = api { Triple(HttpStatusCode.OK, """{"data":{"success":true}}""", emptyMap()) }

    api.registerPushToken("abc:def/ghi")
    api.removePushToken("abc:def/ghi")

    val body = (requests.first().body as TextContent).text
    assertTrue(body, body.contains("\"device_type\":\"android\""))
    assertEquals("/api/citizen/push-token/abc:def%2Fghi", requests.last().url.encodedPath)
  }

  @Test
  fun `no assignment today is null, not an error`() = runTest {
    val api = api { Triple(HttpStatusCode.NotFound, """{"error":"No assignment"}""", emptyMap()) }

    assertNull(api.currentAssignment())
  }

  @Test
  fun `a refused request carries the server's status and message`() = runTest {
    val api = api { Triple(HttpStatusCode.BadRequest, """{"error":"No active assignment"}""", emptyMap()) }

    val error = runCatching { api.sendLocations(listOf(LocationFix(-12.1, -77.0, "2026-12-17T07:00:00Z"))) }
      .exceptionOrNull() as ApiException

    assertEquals(400, error.status)
    assertEquals("No active assignment", error.message)
    assertFalse(error.isRetryable)
  }

  @Test
  fun `arrivals decode each status into its own type and send no session`() = runTest {
    store.saveSignIn("signed.token", "Ana", "ana@example.com")
    val base = """"route_id":"r1","route_name":"Ruta 1","municipality_name":"Miraflores","distance_m":40"""
    val api = api {
      Triple(
        HttpStatusCode.OK,
        """{"data":[
          {$base,"status":"approaching","truck_id":"t1","truck_name":"Camión 1","eta_minutes":7},
          {$base,"status":"passed"},
          {$base,"status":"scheduled","next_pass_at":"2026-12-18T12:30:00.000Z"},
          {$base,"status":"unscheduled"}
        ]}""",
        emptyMap(),
      )
    }

    val arrivals = api.arrivals(-12.12, -77.03)

    val request = requests.single()
    assertEquals("-12.12", request.url.parameters["lat"])
    assertEquals("-77.03", request.url.parameters["lng"])
    assertNull(request.headers[HttpHeaders.Authorization])
    assertEquals(7, (arrivals[0] as Arrival.Approaching).etaMinutes)
    assertTrue(arrivals[1] is Arrival.Passed)
    assertEquals("2026-12-18T12:30:00.000Z", (arrivals[2] as Arrival.Scheduled).nextPassAt)
    assertTrue(arrivals[3] is Arrival.Unscheduled)
  }

  @Test
  fun `locations go out as one batch with snake case timestamps`() = runTest {
    val api = api { Triple(HttpStatusCode.OK, """{"data":{"success":true}}""", emptyMap()) }

    api.sendLocations(
      listOf(
        LocationFix(-12.1, -77.0, "2026-12-17T07:00:00Z", speed = 4.5),
        LocationFix(-12.2, -77.1, "2026-12-17T07:00:05Z"),
      ),
    )

    val body = (requests.single().body as TextContent).text
    assertTrue(body, body.contains("\"recorded_at\":\"2026-12-17T07:00:00Z\""))
    assertTrue(body, body.contains("\"speed\":4.5"))
    assertFalse(body, body.contains("null"))
  }
}
