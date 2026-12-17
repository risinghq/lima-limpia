package sh.rising.limalimpia.citizen.ui

import androidx.activity.compose.BackHandler
import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.lifecycle.viewmodel.compose.viewModel
import sh.rising.limalimpia.citizen.R
import sh.rising.limalimpia.citizen.lessons.LessonsScreen

private enum class Tab(val label: String, @param:DrawableRes val icon: Int) {
  MAP("Mapa", R.drawable.ic_map),
  REPORT("Reportar", R.drawable.ic_flag),
  PROFILE("Perfil", R.drawable.ic_person),
}

/**
 * Three tabs and the quiz over them. Four destinations do not earn a
 * navigation library: the state is two saveable values.
 */
@Composable
fun CitizenRoot(account: AccountViewModel = viewModel()) {
  var tab by rememberSaveable { mutableStateOf(Tab.MAP) }
  var quizOpen by rememberSaveable { mutableStateOf(false) }

  if (quizOpen) {
    BackHandler { quizOpen = false }
    LessonsScreen(onClose = { quizOpen = false })
    return
  }
  // Back from another tab returns to the map before it leaves the app.
  BackHandler(enabled = tab != Tab.MAP) { tab = Tab.MAP }

  Scaffold(
    contentWindowInsets = WindowInsets(0),
    bottomBar = {
      NavigationBar {
        Tab.entries.forEach {
          NavigationBarItem(
            selected = tab == it,
            onClick = { tab = it },
            icon = { Icon(painterResource(it.icon), contentDescription = null) },
            label = { Text(it.label) },
          )
        }
      }
    },
  ) { padding ->
    val modifier = Modifier.padding(padding).consumeWindowInsets(padding)
    Box(modifier) {
      when (tab) {
        Tab.MAP -> CitizenScreen()
        Tab.REPORT -> ReportScreen(account)
        Tab.PROFILE -> ProfileScreen(account, onQuiz = { quizOpen = true })
      }
    }
  }
}
