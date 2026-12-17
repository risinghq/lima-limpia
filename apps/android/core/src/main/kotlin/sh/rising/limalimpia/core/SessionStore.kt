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

data class Session(val token: String, val organizationId: String?)

/** Holds the signed bearer token and the municipality the session acts in. */
interface SessionStore {
  val session: Flow<Session?>

  suspend fun current(): Session? = session.first()

  suspend fun saveToken(token: String)

  suspend fun saveOrganization(organizationId: String)

  suspend fun clear()
}

private val Context.sessionDataStore: DataStore<Preferences> by preferencesDataStore(name = "session")

class DataStoreSessionStore(context: Context) : SessionStore {
  private val store = context.applicationContext.sessionDataStore

  override val session: Flow<Session?> =
    store.data.map { prefs ->
      prefs[TOKEN]?.let { Session(token = it, organizationId = prefs[ORGANIZATION_ID]) }
    }

  override suspend fun saveToken(token: String) {
    store.edit { it[TOKEN] = token }
  }

  override suspend fun saveOrganization(organizationId: String) {
    store.edit { it[ORGANIZATION_ID] = organizationId }
  }

  override suspend fun clear() {
    store.edit { it.clear() }
  }

  private companion object {
    val TOKEN = stringPreferencesKey("token")
    val ORGANIZATION_ID = stringPreferencesKey("organization_id")
  }
}
