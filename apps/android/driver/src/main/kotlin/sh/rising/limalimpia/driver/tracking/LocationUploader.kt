package sh.rising.limalimpia.driver.tracking

import java.io.IOException
import java.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.LimaApi
import sh.rising.limalimpia.core.LocationFix

/** What the route screen shows about the upload. */
data class UploadStatus(val lastSentAt: Instant? = null, val lastError: String? = null)

/**
 * Drains [queue] to the API in batches, oldest first. A batch the server will
 * never accept (a non-retryable 4xx, such as a route that is no longer active)
 * is dropped so it cannot block the fixes behind it. Anything else stops the
 * flush and keeps the batch for the next one.
 */
class LocationUploader(
  private val queue: LocationQueue,
  private val send: suspend (List<LocationFix>) -> Unit,
  private val now: () -> Instant = Instant::now,
) {
  private val mutex = Mutex()
  private val _status = MutableStateFlow(UploadStatus())

  val status: StateFlow<UploadStatus> = _status.asStateFlow()

  /** Returns true when the queue was emptied. */
  suspend fun flush(): Boolean = mutex.withLock {
    var batch = queue.peek(LimaApi.MAX_BATCH)
    while (batch.lines > 0) {
      if (batch.fixes.isNotEmpty() && !sendOrDrop(batch.fixes)) return@withLock false
      queue.remove(batch.lines)
      batch = queue.peek(LimaApi.MAX_BATCH)
    }
    true
  }

  /** False when the batch must stay queued for a later flush. */
  private suspend fun sendOrDrop(fixes: List<LocationFix>): Boolean =
    try {
      send(fixes)
      _status.value = UploadStatus(lastSentAt = now())
      true
    } catch (e: ApiException) {
      val error = when {
        e.status == 401 -> "Tu sesión venció. Vuelve a ingresar."
        e.isRetryable -> "El servidor no respondió"
        else -> "El servidor rechazó la ubicación"
      }
      _status.value = _status.value.copy(lastError = error)
      !e.isRetryable
    } catch (e: IOException) {
      _status.value = _status.value.copy(lastError = "Sin conexión")
      false
    }
}
