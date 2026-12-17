package sh.rising.limalimpia.driver.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import sh.rising.limalimpia.core.model.Organization

@Composable
fun MunicipalityScreen(
  organizations: List<Organization>,
  busy: Boolean,
  onChoose: (Organization) -> Unit,
  onSignOut: () -> Unit,
) {
  Column(
    modifier = Modifier.fillMaxSize().padding(24.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    if (organizations.isEmpty()) {
      Text(
        "Tu cuenta no pertenece a ninguna municipalidad. Pide acceso a tu supervisor.",
        style = MaterialTheme.typography.titleMedium,
      )
    } else {
      Text("Elige tu municipalidad", style = MaterialTheme.typography.headlineSmall)
      LazyColumn(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        items(organizations, key = { it.id }) { organization ->
          OutlinedButton(
            onClick = { onChoose(organization) },
            enabled = !busy,
            modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
          ) {
            Text(organization.name, style = MaterialTheme.typography.titleMedium)
          }
        }
      }
    }
    SignOutButton(enabled = !busy, onClick = onSignOut)
  }
}
