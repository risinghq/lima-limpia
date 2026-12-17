package sh.rising.limalimpia.citizen.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// A fixed brand green rather than dynamic color: residents should see the
// same app on every phone as the crews, and the route line on the map matches it.
/** The route line and truck markers use it in either theme, since the map stays light. */
val BrandGreen = Color(0xFF1B6B3A)

private val Light = lightColorScheme(
  primary = BrandGreen,
  onPrimary = Color.White,
  primaryContainer = Color(0xFFB7F0C4),
  onPrimaryContainer = Color(0xFF00210C),
  secondary = Color(0xFF4F6353),
  onSecondary = Color.White,
  secondaryContainer = Color(0xFFD2E8D4),
  onSecondaryContainer = Color(0xFF0D1F13),
  background = Color(0xFFF6FBF3),
  surface = Color(0xFFF6FBF3),
  onSurface = Color(0xFF171D18),
  surfaceVariant = Color(0xFFDDE5DA),
  onSurfaceVariant = Color(0xFF414941),
  surfaceContainerLowest = Color.White,
  surfaceContainerLow = Color(0xFFF0F5ED),
  surfaceContainer = Color(0xFFEAEFE7),
  surfaceContainerHigh = Color(0xFFE5EAE2),
  surfaceContainerHighest = Color(0xFFDFE4DC),
  outline = Color(0xFF717970),
  outlineVariant = Color(0xFFC1C9BF),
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
  onSurface = Color(0xFFDFE4DC),
  surfaceVariant = Color(0xFF414941),
  onSurfaceVariant = Color(0xFFC1C9BF),
  surfaceContainerLowest = Color(0xFF0A0F0B),
  surfaceContainerLow = Color(0xFF171D18),
  surfaceContainer = Color(0xFF1B211C),
  surfaceContainerHigh = Color(0xFF262B26),
  surfaceContainerHighest = Color(0xFF303631),
  outline = Color(0xFF8B9389),
  outlineVariant = Color(0xFF414941),
)

@Composable
fun CitizenTheme(content: @Composable () -> Unit) {
  MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
