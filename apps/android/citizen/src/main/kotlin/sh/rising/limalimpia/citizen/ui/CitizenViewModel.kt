package sh.rising.limalimpia.citizen.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.citizen.citizenApp
import sh.rising.limalimpia.citizen.currentLocation
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.Arrival
import sh.rising.limalimpia.core.model.PublicPosition
import sh.rising.limalimpia.core.model.PublicRoute
import sh.rising.limalimpia.core.model.PublicRouteDetail

data class CitizenState(
  val routes: List<PublicRoute> = emptyList(),
  val positions: List<PublicPosition> = emptyList(),
  /** The route the sheet shows; [route] holds its detail once loaded. */
  val selectedId: String? = null,
  val route: PublicRouteDetail? = null,
  val pickup: GeoPoint? = null,
  /** Null until the first answer for [pickup] arrives. */
  val arrivals: List<Arrival>? = null,
  val picking: Boolean = false,
  val locating: Boolean = false,
  /** The last call failed, so what the screen shows may be out of date. */
  val stale: Boolean = false,
  val notice: String? = null,
)

class CitizenViewModel(app: Application) : AndroidViewModel(app) {
  private val api = app.citizenApp.api
  private val pickupStore = app.citizenApp.pickupPoint
  private val _state = MutableStateFlow(CitizenState())
  val state = _state.asStateFlow()

  init {
    viewModelScope.launch {
      pickupStore.point.collect { point ->
        _state.update { it.copy(pickup = point, arrivals = null) }
        refreshArrivals()
      }
    }
  }

  /**
   * Keeps routes, trucks and arrivals fresh while the caller runs it, which
   * the screen does only while it is visible.
   */
  suspend fun poll() {
    var tick = 0
    while (true) {
      if (_state.value.routes.isEmpty()) loadRoutes()
      attempt { api.positions() }?.let { positions -> _state.update { it.copy(positions = positions) } }
      // An ETA moves by the minute, so arrivals refresh less often than trucks.
      if (tick > 0 && tick % ARRIVAL_TICKS == 0) refreshArrivals()
      tick++
      delay(POLL_MS)
    }
  }

  fun selectRoute(id: String) {
    _state.update { it.copy(selectedId = id, route = null, picking = false) }
    viewModelScope.launch {
      val detail = attempt { api.publicRoute(id) }
      _state.update { current ->
        when {
          current.selectedId != id -> current
          detail == null && !current.stale -> current.copy(selectedId = null, notice = "Esta ruta ya no está activa.")
          else -> current.copy(route = detail)
        }
      }
    }
  }

  fun closeRoute() = _state.update { it.copy(selectedId = null, route = null) }

  fun startPicking() = _state.update { it.copy(picking = true, selectedId = null, route = null) }

  fun cancelPicking() = _state.update { it.copy(picking = false) }

  fun pick(point: GeoPoint) {
    _state.update { it.copy(picking = false) }
    viewModelScope.launch { pickupStore.save(point) }
  }

  /** Called once the user granted a location permission. */
  fun locate() {
    _state.update { it.copy(locating = true) }
    viewModelScope.launch {
      val point = currentLocation(getApplication())
      _state.update { it.copy(locating = false) }
      if (point != null) pickupStore.save(point) else locationUnavailable()
    }
  }

  fun locationUnavailable() = _state.update {
    it.copy(picking = true, notice = "No pudimos ubicarte. Toca tu calle en el mapa.")
  }

  fun dismissNotice() = _state.update { it.copy(notice = null) }

  private suspend fun loadRoutes() {
    attempt { api.publicRoutes() }?.let { routes -> _state.update { it.copy(routes = routes) } }
  }

  private suspend fun refreshArrivals() {
    val point = _state.value.pickup ?: return
    val arrivals = attempt { api.arrivals(point.lat, point.lng) } ?: return
    _state.update { if (it.pickup == point) it.copy(arrivals = arrivals) else it }
  }

  // A failed call leaves the last data on screen and marks it stale until
  // the next call succeeds.
  private suspend fun <T> attempt(call: suspend () -> T): T? = try {
    call().also { _state.update { it.copy(stale = false) } }
  } catch (_: IOException) {
    _state.update { it.copy(stale = true) }
    null
  } catch (_: ApiException) {
    _state.update { it.copy(stale = true) }
    null
  }

  private companion object {
    const val POLL_MS = 10_000L
    const val ARRIVAL_TICKS = 3
  }
}
