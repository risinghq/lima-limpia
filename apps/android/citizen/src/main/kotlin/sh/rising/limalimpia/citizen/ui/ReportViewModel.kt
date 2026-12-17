package sh.rising.limalimpia.citizen.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import sh.rising.limalimpia.citizen.GeoPoint
import sh.rising.limalimpia.citizen.citizenApp
import sh.rising.limalimpia.citizen.currentLocation
import sh.rising.limalimpia.citizen.preparePhoto
import sh.rising.limalimpia.core.ApiException
import sh.rising.limalimpia.core.IssueType
import sh.rising.limalimpia.core.model.CitizenIssueReport

enum class ReportPlace { PICKUP, HERE }

data class ReportState(
  val type: IssueType = IssueType.MISSED_COLLECTION,
  val description: String = "",
  val pickup: GeoPoint? = null,
  /** Where the phone was when the citizen chose "here"; null until a fix arrives. */
  val here: GeoPoint? = null,
  val place: ReportPlace = ReportPlace.PICKUP,
  val locating: Boolean = false,
  /** The JPEG that goes with the report, already shrunk under the upload limit. */
  val photo: ByteArray? = null,
  val preparingPhoto: Boolean = false,
  val sending: Boolean = false,
  val error: String? = null,
  val notice: String? = null,
  /** Null until the first load answers. */
  val reports: List<CitizenIssueReport>? = null,
  val loadFailed: Boolean = false,
) {
  val point: GeoPoint? get() = if (place == ReportPlace.PICKUP) pickup else here

  /** Why the report cannot go out yet, or null when it can. */
  val problem: String?
    get() = when {
      description.length > MAX_DESCRIPTION -> "Usa como máximo $MAX_DESCRIPTION caracteres."
      type == IssueType.OTHER && description.trim().length < MIN_OTHER -> "Cuéntanos qué pasó en al menos $MIN_OTHER caracteres."
      point == null && place == ReportPlace.PICKUP -> "Marca tu punto de recojo en el mapa o usa dónde estás."
      point == null -> "Aún no tenemos tu ubicación."
      else -> null
    }

  companion object {
    const val MAX_DESCRIPTION = 500
    const val MIN_OTHER = 10
  }
}

class ReportViewModel(app: Application) : AndroidViewModel(app) {
  private val api = app.citizenApp.api
  private val session = app.citizenApp.session
  private val _state = MutableStateFlow(ReportState())
  val state = _state.asStateFlow()

  init {
    viewModelScope.launch {
      app.citizenApp.pickupPoint.point.collect { point ->
        _state.update { it.copy(pickup = point, place = if (point == null) ReportPlace.HERE else it.place) }
      }
    }
    // Another account must not see the last one's reports while its own list loads.
    viewModelScope.launch {
      session.session.map { it?.token }.distinctUntilChanged().drop(1).collect {
        _state.update { it.copy(reports = null, loadFailed = false) }
      }
    }
  }

  fun setType(type: IssueType) = _state.update { it.copy(type = type, error = null) }

  fun setDescription(text: String) = _state.update { it.copy(description = text, error = null) }

  fun usePickup() = _state.update { it.copy(place = ReportPlace.PICKUP, error = null) }

  /** Called once the user granted a location permission. */
  fun useHere() {
    _state.update { it.copy(place = ReportPlace.HERE, locating = true, error = null) }
    viewModelScope.launch {
      val point = currentLocation(getApplication())
      _state.update {
        it.copy(here = point ?: it.here, locating = false, error = if (point == null) "No pudimos ubicarte. Activa la ubicación e intenta de nuevo." else null)
      }
    }
  }

  fun locationDenied() = _state.update {
    it.copy(error = "Sin permiso de ubicación. Usa tu punto de recojo o actívalo en Ajustes.")
  }

  fun dismissNotice() = _state.update { it.copy(notice = null) }

  fun attachPhoto(uri: Uri) {
    _state.update { it.copy(preparingPhoto = true, error = null) }
    viewModelScope.launch {
      val photo = runCatching { preparePhoto(getApplication(), uri) }.getOrNull()
      _state.update {
        if (photo != null) it.copy(photo = photo, preparingPhoto = false)
        else it.copy(preparingPhoto = false, error = UNREADABLE_PHOTO)
      }
    }
  }

  fun removePhoto() = _state.update { it.copy(photo = null, error = null) }

  fun cameraMissing() = _state.update { it.copy(error = "No encontramos una app de cámara. Elige una foto de la galería.") }

  /** Loads the citizen's reports; the screen calls it each time the tab opens, so status changes show. */
  fun load() {
    _state.update { it.copy(error = null) }
    viewModelScope.launch {
      val reports = call("No pudimos cargar tus reportes.") { api.myIssues() }
      _state.update { if (reports != null) it.copy(reports = reports, loadFailed = false) else it.copy(loadFailed = true) }
    }
  }

  fun send() {
    val current = _state.value
    if (current.sending || current.preparingPhoto || current.problem != null) return
    val point = current.point ?: return
    _state.update { it.copy(sending = true, error = null) }
    viewModelScope.launch {
      val description = current.description.trim().ifEmpty { null }
      // A 400 from the upload means the server could not read the JPEG.
      val photoUrl = current.photo?.let { photo -> call(UNREADABLE_PHOTO) { api.uploadPhoto(photo) } }
      val sent = (current.photo == null || photoUrl != null) &&
        call("No pudimos enviar tu reporte. Intenta de nuevo.") {
          api.reportIssue(current.type, description, point.lat, point.lng, photoUrl)
        } != null
      _state.update {
        if (sent) it.copy(sending = false, type = IssueType.MISSED_COLLECTION, description = "", photo = null, notice = "Reporte enviado. Gracias por avisar.")
        else it.copy(sending = false)
      }
      if (sent) load()
    }
  }

  // Puts the failure in error and returns null. A 401 means the stored token
  // died, so it goes and the tab falls back to the sign-in form.
  private suspend fun <T> call(failed: String, block: suspend () -> T): T? = try {
    block()
  } catch (_: IOException) {
    _state.update { it.copy(error = OFFLINE) }
    null
  } catch (e: ApiException) {
    val message = when (e.status) {
      401 -> "Tu sesión venció. Inicia sesión de nuevo."
      403 -> "Esta cuenta no puede enviar reportes. Usa una cuenta de vecino."
      413 -> "La foto pesa demasiado. Elige otra."
      429 -> "Demasiados intentos. Espera un momento."
      else -> failed
    }
    _state.update { it.copy(error = message) }
    if (e.status == 401) session.clear()
    null
  }

  private companion object {
    const val UNREADABLE_PHOTO = "No pudimos leer la foto. Elige otra."
  }
}
