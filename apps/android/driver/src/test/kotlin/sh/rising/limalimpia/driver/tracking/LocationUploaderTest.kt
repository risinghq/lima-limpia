package sh.rising.limalimpia.driver.tracking

import java.io.File
import java.io.IOException
import java.nio.file.Files
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.LocationFix

class LocationUploaderTest {
  private val file = File(Files.createTempDirectory("queue").toFile(), "pending.jsonl")

  private fun fix(i: Int) = LocationFix(-12.0 - i / 1000.0, -77.0, "2026-12-17T07:00:${"%02d".format(i % 60)}Z")

  private suspend fun queueOf(count: Int) = LocationQueue(file).apply { repeat(count) { add(fix(it)) } }

  @Test
  fun `queued fixes survive a restart in recorded order`() = runTest {
    queueOf(3)

    val reopened = LocationQueue(file)

    assertEquals(3, reopened.size.value)
    assertEquals(listOf(fix(0), fix(1), fix(2)), reopened.peek(10).fixes)
  }

  @Test
  fun `flush sends in batches of 100, oldest first, and empties the queue`() = runTest {
    val queue = queueOf(250)
    val sent = mutableListOf<List<LocationFix>>()

    val emptied = LocationUploader(queue, { sent += it }).flush()

    assertTrue(emptied)
    assertEquals(listOf(100, 100, 50), sent.map { it.size })
    assertEquals(fix(0), sent.first().first())
    assertEquals(0, queue.size.value)
  }

  @Test
  fun `a dropped connection keeps the batch for the next flush`() = runTest {
    val queue = queueOf(5)

    val uploader = LocationUploader(queue, { throw IOException("offline") })

    assertFalse(uploader.flush())
    assertEquals(5, queue.size.value)
    assertEquals("Sin conexión", uploader.status.value.lastError)
  }

  @Test
  fun `a server error or expired session keeps the batch`() = runTest {
    for (status in listOf(500, 401, 429)) {
      val queue = queueOf(5)
      LocationUploader(queue, { throw ApiException(status, "no") }).flush()
      assertEquals("status $status", 5, queue.size.value)
      file.delete()
    }
  }

  @Test
  fun `a batch the server refuses is dropped so later fixes still go out`() = runTest {
    val queue = queueOf(150)
    val sent = mutableListOf<List<LocationFix>>()
    var calls = 0

    LocationUploader(queue, {
      calls += 1
      if (calls == 1) throw ApiException(400, "No active assignment")
      sent += it
    }).flush()

    assertEquals(listOf(50), sent.map { it.size })
    assertEquals(fix(100), sent.single().first())
    assertEquals(0, queue.size.value)
  }

  @Test
  fun `a line cut short by a crash is skipped`() = runTest {
    queueOf(2)
    file.appendText("{\"lat\":-12.0,\"ln")
    val sent = mutableListOf<LocationFix>()

    val reopened = LocationQueue(file)
    LocationUploader(reopened, { sent += it }).flush()

    assertEquals(listOf(fix(0), fix(1)), sent)
    assertEquals(0, reopened.size.value)
  }
}
