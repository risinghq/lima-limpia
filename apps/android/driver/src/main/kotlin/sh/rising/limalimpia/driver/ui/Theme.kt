package sh.rising.limalimpia.driver.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// A fixed brand green rather than dynamic color: the truck crews should see the
// same app on every phone, and support can describe it by colour.
private val Light = lightColorScheme(
  primary = Color(0xFF1B6B3A),
  onPrimary = Color.White,
  primaryContainer = Color(0xFFB7F0C4),
  onPrimaryContainer = Color(0xFF00210C),
  secondary = Color(0xFF4F6353),
  onSecondary = Color.White,
  secondaryContainer = Color(0xFFD2E8D4),
  onSecondaryContainer = Color(0xFF0D1F13),
  background = Color(0xFFF6FBF3),
  surface = Color(0xFFF6FBF3),
)

private val Dark = darkColorScheme(
  primary = Color(0xFF9CD4A9),
  onPrimary = Color(0xFF00391A),
  primaryContainer = Color(0xFF005228),
  onPrimaryContainer = Color(0xFFB7F0C4),
  secondary = Color(0xFFB6CCB8),
  onSecondary = Color(0xFF223527),
  secondaryContainer = Color(0xFF384B3C),
  onSecondaryContainer = Color(0xFFD2E8D4),
  background = Color(0xFF0F1511),
  surface = Color(0xFF0F1511),
)

@Composable
fun DriverTheme(content: @Composable () -> Unit) {
  MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
