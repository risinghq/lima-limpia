package sh.rising.limalimpia.citizen.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.citizenApp
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.Session

sealed interface Account {
  /** The stored session is still loading, so a tab shows neither form nor content yet. */
  data object Loading : Account

  data object SignedOut : Account

  data class SignedIn(val session: Session) : Account
}

data class AuthStatus(val busy: Boolean = false, val error: String? = null)

/** Sign-in, sign-up and sign-out. The report and profile tabs share one instance. */
class AccountViewModel(app: Application) : AndroidViewModel(app) {
  private val api = app.citizenApp.api
  private val alerts = app.citizenApp.arrivalAlerts

  val account = app.citizenApp.session.session
    .map { if (it == null) Account.SignedOut else Account.SignedIn(it) }
    .stateIn(viewModelScope, SharingStarted.Eagerly, Account.Loading)

  private val _status = MutableStateFlow(AuthStatus())
  val status = _status.asStateFlow()

  fun signIn(email: String, password: String) = authenticate(signUp = false) {
    api.signIn(email.trim(), password)
  }

  fun signUp(name: String, email: String, password: String) = authenticate(signUp = true) {
    api.signUp(name.trim(), email.trim(), password)
  }

  fun signOut() {
    viewModelScope.launch { alerts.signOut() }
  }

  fun clearError() {
    _status.value = _status.value.copy(error = null)
  }

  private fun authenticate(signUp: Boolean, call: suspend () -> Unit) {
    if (_status.value.busy) return
    _status.value = AuthStatus(busy = true)
    viewModelScope.launch {
      val error = try {
        call()
        null
      } catch (_: IOException) {
        OFFLINE
      } catch (e: ApiException) {
        authError(e.status, signUp)
      }
      _status.value = AuthStatus(error = error)
    }
  }
}

const val OFFLINE = "Sin conexión. Revisa tu internet e intenta de nuevo."

// Better Auth answers a wrong password with 401 and a taken email with 422.
// Its messages are English, so the app words them.
private fun authError(status: Int, signUp: Boolean): String = when {
  status == 401 -> "Correo o contraseña incorrectos."
  status == 422 && signUp -> "Ya existe una cuenta con ese correo. Inicia sesión."
  status == 429 -> "Demasiados intentos. Espera un momento e intenta de nuevo."
  status in 400..499 -> "Revisa tus datos e intenta de nuevo."
  else -> "No pudimos conectar con el servidor. Intenta de nuevo."
}
