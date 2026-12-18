package sh.rising.limalimpia.driver.ui

import android.Manifest
import android.app.Application
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.model.AssignmentWithDetails
import sh.rising.limalimpia.core.model.Organization
import sh.rising.limalimpia.driver.driverApp
import sh.rising.limalimpia.driver.tracking.TrackingService

sealed interface Screen {
  data object Loading : Screen

  data object SignIn : Screen

  /** The first load failed, usually for want of a connection. */
  data object Unavailable : Screen

  data class ChooseMunicipality(val organizations: List<Organization>) : Screen

  /** [assignment] is null when the driver has no route today. */
  data class Route(val assignment: AssignmentWithDetails?) : Screen
}

data class DriverState(
  val screen: Screen = Screen.Loading,
  val busy: Boolean = false,
  val error: String? = null,
)

class DriverViewModel(application: Application) : AndroidViewModel(application) {
  private val app = application.driverApp
  private val _state = MutableStateFlow(DriverState())

  val state: StateFlow<DriverState> = _state.asStateFlow()
  val pending = app.queue.size
  val upload = app.uploader.status

  init {
    reload()
  }

  fun reload() = act {
    val session = app.session.current()
    when {
      session == null -> show(Screen.SignIn)
      session.organizationId == null -> showMunicipalities()
      else -> showRoute()
    }
  }

  fun signIn(email: String, password: String) = act {
    app.api.signIn(email.trim(), password)
    showMunicipalities()
  }

  fun chooseMunicipality(organization: Organization) = act {
    app.api.setActiveOrganization(organization.id)
    showRoute()
  }

  fun refresh() = act { showRoute() }

  /** Call once the location permission is granted. */
  fun startRoute() = act {
    val assignment = currentAssignment() ?: return@act
    if (assignment.status != AssignmentWithDetails.Status.ACTIVE) {
      app.api.startAssignment(assignment.id)
    }
    TrackingService.start(getApplication(), assignment.routeName)
    showRoute()
  }

  /** Stops recording, sends what is queued, then closes the route on the server. */
  fun finishRoute() = act {
    val assignment = currentAssignment() ?: return@act
    TrackingService.stop(getApplication())
    app.uploader.flush()
    app.api.completeAssignment(assignment.id)
    showRoute()
  }

  fun signOut() = act {
    TrackingService.stop(getApplication())
    app.uploader.flush()
    app.api.signOut()
    show(Screen.SignIn)
  }

  fun dismissError() = _state.update { it.copy(error = null) }

  private suspend fun showMunicipalities() {
    val organizations = app.api.organizations()
    if (organizations.size == 1) {
      // The server opens every session in the user's first municipality, so with one there is
      // nothing to set.
      app.session.saveOrganization(organizations.single().id)
      showRoute()
    } else {
      show(Screen.ChooseMunicipality(organizations))
    }
  }

  private suspend fun showRoute() {
    val assignment = app.api.currentAssignment()
    // An active route keeps recording when the app comes back after the process died.
    if (assignment?.status == AssignmentWithDetails.Status.ACTIVE && hasLocationPermission()) {
      TrackingService.start(getApplication(), assignment.routeName)
    }
    show(Screen.Route(assignment))
  }

  private fun currentAssignment(): AssignmentWithDetails? =
    (_state.value.screen as? Screen.Route)?.assignment

  private fun hasLocationPermission(): Boolean =
    ContextCompat.checkSelfPermission(getApplication(), Manifest.permission.ACCESS_FINE_LOCATION) ==
      PackageManager.PERMISSION_GRANTED

  private fun show(screen: Screen) = _state.update { it.copy(screen = screen) }

  /** Runs one user action: marks the screen busy and turns failures into a message. */
  private fun act(action: suspend () -> Unit) {
    if (_state.value.busy) return
    _state.update { it.copy(busy = true, error = null) }
    viewModelScope.launch {
      try {
        action()
      } catch (e: ApiException) {
        _state.update { it.copy(error = message(e)) }
        if (e.status == 401 && _state.value.screen != Screen.SignIn) {
          app.session.clear()
          show(Screen.SignIn)
        }
      } catch (_: IOException) {
        _state.update { it.copy(error = "Sin conexión. Revisa tu internet e inténtalo de nuevo.") }
      } finally {
        _state.update {
          it.copy(busy = false, screen = if (it.screen == Screen.Loading) Screen.Unavailable else it.screen)
        }
      }
    }
  }

  private fun message(e: ApiException): String =
    when {
      e.status == 401 && _state.value.screen == Screen.SignIn -> "Correo o contraseña incorrectos"
      e.status == 401 -> "Tu sesión venció. Vuelve a ingresar."
      e.status == 403 -> "Tu cuenta no tiene permiso de conductor en esta municipalidad."
      e.status >= 500 -> "El servidor tuvo un problema. Inténtalo en unos minutos."
      else -> "No se pudo completar la acción."
    }
}
