package sh.rising.limalimpia.citizen

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import sh.rising.limalimpia.citizen.ui.CitizenScreen
import sh.rising.limalimpia.citizen.ui.CitizenTheme

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent { CitizenTheme { CitizenScreen() } }
  }
}
