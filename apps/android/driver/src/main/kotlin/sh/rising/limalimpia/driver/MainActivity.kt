package sh.rising.limalimpia.driver

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import sh.rising.limalimpia.driver.ui.DriverTheme
import sh.rising.limalimpia.driver.ui.DriverViewModel
import sh.rising.limalimpia.driver.ui.MunicipalityScreen
import sh.rising.limalimpia.driver.ui.RouteScreen
import sh.rising.limalimpia.driver.ui.Screen
import sh.rising.limalimpia.driver.ui.SignInScreen

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent { DriverTheme { DriverRoot() } }
  }
}

@Composable
private fun DriverRoot(model: DriverViewModel = viewModel()) {
  val state by model.state.collectAsStateWithLifecycle()
  val pending by model.pending.collectAsStateWithLifecycle()
  val upload by model.upload.collectAsStateWithLifecycle()
  val snackbar = remember { SnackbarHostState() }

  LaunchedEffect(state.error) {
    if (state.screen == Screen.SignIn) return@LaunchedEffect
    state.error?.let {
      snackbar.showSnackbar(it)
      model.dismissError()
    }
  }

  Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
    Box(modifier = Modifier.fillMaxSize().padding(padding)) {
      when (val screen = state.screen) {
        Screen.Loading -> CircularProgressIndicator(modifier = Modifier.align(Alignment.Center))
        Screen.Unavailable -> Unavailable(busy = state.busy, onRetry = model::reload)
        Screen.SignIn -> SignInScreen(busy = state.busy, error = state.error, onSignIn = model::signIn)
        is Screen.ChooseMunicipality -> MunicipalityScreen(
          organizations = screen.organizations,
          busy = state.busy,
          onChoose = model::chooseMunicipality,
          onSignOut = model::signOut,
        )
        is Screen.Route -> RouteScreen(
          assignment = screen.assignment,
          pending = pending,
          upload = upload,
          busy = state.busy,
          onStart = model::startRoute,
          onFinish = model::finishRoute,
          onRefresh = model::refresh,
          onSignOut = model::signOut,
        )
      }
    }
  }
}

@Composable
private fun Unavailable(busy: Boolean, onRetry: () -> Unit) {
  Column(modifier = Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
    Text("No pudimos cargar tu ruta.", style = MaterialTheme.typography.headlineSmall)
    Button(onClick = onRetry, enabled = !busy, modifier = Modifier.fillMaxWidth().heightIn(min = 56.dp)) {
      Text("Reintentar")
    }
  }
}
