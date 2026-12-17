package sh.rising.limalimpia.citizen.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.citizen.citizenApp
import sh.rising.limalimpia.core.ApiException

data class AlertsState(val enabled: Boolean = false, val pickup: GeoPoint? = null)

/** The switch for the truck alert on the profile tab. */
class AlertsViewModel(app: Application) : AndroidViewModel(app) {
  private val alerts = app.citizenApp.arrivalAlerts

  val state = combine(alerts.enabled, app.citizenApp.pickupPoint.point, ::AlertsState)
    .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), AlertsState())

  private val _busy = MutableStateFlow(false)
  val busy = _busy.asStateFlow()

  private val _error = MutableStateFlow<String?>(null)
  val error = _error.asStateFlow()

  fun turnOn() = change {
    val point = state.value.pickup ?: return@change
    alerts.enable(point)
  }

  fun turnOff() = change { alerts.disable() }

  private fun change(call: suspend () -> Unit) {
    if (_busy.value) return
    _busy.value = true
    _error.value = null
    viewModelScope.launch {
      _error.value = try {
        call()
        null
      } catch (_: IOException) {
        OFFLINE
      } catch (e: ApiException) {
        if (e.status == 401) "Tu sesión venció. Inicia sesión de nuevo." else FAILED
      } catch (e: CancellationException) {
        throw e
      } catch (_: Exception) {
        // Firebase fails the token call with its own exceptions when Play services is missing or offline.
        FAILED
      }
      _busy.value = false
    }
  }
}

private const val FAILED = "No pudimos cambiar el aviso. Intenta de nuevo."
