package sh.rising.limalimpia.driver.tracking

import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import sh.rising.limalimpia.core.LocationFix

/** The oldest queued fixes, and how many lines of the file they came from. */
class QueuedBatch(val fixes: List<LocationFix>, val lines: Int)

/**
 * Fixes waiting to reach the API, one JSON object per line, oldest first. The
 * file outlives the process, so a dead zone or a killed app loses no fixes.
 * A line cut short by a crash is skipped and removed with its batch.
 */
class LocationQueue(private val file: File) {
  private val mutex = Mutex()
  private val json = Json { explicitNulls = false }
  private val _size = MutableStateFlow(readLines().size)

  val size: StateFlow<Int> = _size.asStateFlow()

  suspend fun add(fix: LocationFix) = locked {
    file.appendText(json.encodeToString(LocationFix.serializer(), fix) + "\n")
    _size.value += 1
  }

  suspend fun peek(max: Int): QueuedBatch = locked {
    val lines = readLines().take(max)
    val fixes = lines.mapNotNull { line ->
      runCatching { json.decodeFromString(LocationFix.serializer(), line) }.getOrNull()
    }
    QueuedBatch(fixes, lines.size)
  }

  suspend fun remove(lines: Int) = locked {
    val rest = readLines().drop(lines)
    val tmp = File(file.path + ".tmp")
    tmp.writeText(rest.joinToString("") { "$it\n" })
    tmp.renameTo(file)
    _size.value = rest.size
  }

  private fun readLines(): List<String> =
    if (file.exists()) file.readLines().filter { it.isNotBlank() } else emptyList()

  private suspend fun <T> locked(block: () -> T): T =
    withContext(Dispatchers.IO) { mutex.withLock { block() } }
}
