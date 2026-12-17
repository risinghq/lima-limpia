package sh.rising.limalimpia.core

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

/**
 * [name] and [email] are what the server returned at sign-in. The contract has
 * no call to read them again, so they are kept with the token.
 */
data class Session(val token: String, val name: String, val email: String, val organizationId: String?)

/** Holds the signed bearer token, its user and the municipality the session acts in. */
interface SessionStore {
  val session: Flow<Session?>

  suspend fun current(): Session? = session.first()

  suspend fun saveSignIn(token: String, name: String, email: String)

  suspend fun saveOrganization(organizationId: String)

  suspend fun clear()
}

private val Context.sessionDataStore: DataStore<Preferences> by preferencesDataStore(name = "session")

class DataStoreSessionStore(context: Context) : SessionStore {
  private val store = context.applicationContext.sessionDataStore

  override val session: Flow<Session?> =
    store.data.map { prefs ->
      prefs[TOKEN]?.let {
        Session(
          token = it,
          name = prefs[NAME].orEmpty(),
          email = prefs[EMAIL].orEmpty(),
          organizationId = prefs[ORGANIZATION_ID],
        )
      }
    }

  override suspend fun saveSignIn(token: String, name: String, email: String) {
    store.edit {
      it[TOKEN] = token
      it[NAME] = name
      it[EMAIL] = email
    }
  }

  override suspend fun saveOrganization(organizationId: String) {
    store.edit { it[ORGANIZATION_ID] = organizationId }
  }

  override suspend fun clear() {
    store.edit { it.clear() }
  }

  private companion object {
    val TOKEN = stringPreferencesKey("token")
    val NAME = stringPreferencesKey("name")
    val EMAIL = stringPreferencesKey("email")
    val ORGANIZATION_ID = stringPreferencesKey("organization_id")
  }
}
