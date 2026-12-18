package sh.rising.limalimpia.citizen.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// The values are the web tokens in apps/web/src/app/globals.css, converted from
// oklch to sRGB. A fixed palette, not dynamic color, so every phone shows the
// same app as the dashboard.

/** The route line and truck markers use it in either theme, since the map stays light. */
val Brand = Color(0xFF1F53B8)

private val Light = lightColorScheme(
  primary = Brand,
  onPrimary = Color(0xFFFCFCF9),
  primaryContainer = Color(0xFFD6E5FF),
  onPrimaryContainer = Color(0xFF0A2559),
  secondary = Color(0xFF5A584F),
  onSecondary = Color(0xFFFCFCF9),
  secondaryContainer = Color(0xFFDCE5F6),
  onSecondaryContainer = Color(0xFF1B2942),
  error = Color(0xFFC92F33),
  onError = Color(0xFFFCFCF9),
  errorContainer = Color(0xFFFFDEDB),
  onErrorContainer = Color(0xFF551112),
  background = Color(0xFFF6F4EF),
  surface = Color(0xFFF6F4EF),
  onSurface = Color(0xFF1C1B14),
  surfaceVariant = Color(0xFFEBEAE3),
  onSurfaceVariant = Color(0xFF5A584F),
  surfaceContainerLowest = Color(0xFFFCFCF9),
  surfaceContainerLow = Color(0xFFF2F0EA),
  surfaceContainer = Color(0xFFEBEAE3),
  surfaceContainerHigh = Color(0xFFE5E3DC),
  surfaceContainerHighest = Color(0xFFDEDCD5),
  outline = Color(0xFF828078),
  outlineVariant = Color(0xFFD3D1CA),
)

private val Dark = darkColorScheme(
  primary = Color(0xFF87B1FD),
  onPrimary = Color(0xFF060F21),
  primaryContainer = Color(0xFF1A3363),
  onPrimaryContainer = Color(0xFFD0DFF9),
  secondary = Color(0xFFA19E96),
  onSecondary = Color(0xFF171612),
  secondaryContainer = Color(0xFF232E42),
  onSecondaryContainer = Color(0xFFD3DFF3),
  error = Color(0xFFEA6A64),
  onError = Color(0xFF2C0807),
  errorContainer = Color(0xFF65201E),
  onErrorContainer = Color(0xFFFEDBD7),
  background = Color(0xFF0D0C09),
  surface = Color(0xFF0D0C09),
  onSurface = Color(0xFFF0EEEA),
  surfaceVariant = Color(0xFF252420),
  onSurfaceVariant = Color(0xFFA19E96),
  surfaceContainerLowest = Color(0xFF080705),
  surfaceContainerLow = Color(0xFF100F0C),
  surfaceContainer = Color(0xFF151410),
  surfaceContainerHigh = Color(0xFF1D1C18),
  surfaceContainerHighest = Color(0xFF252420),
  outline = Color(0xFF74726A),
  outlineVariant = Color(0xFF2F2E29),
)

@Composable
fun CitizenTheme(content: @Composable () -> Unit) {
  MaterialTheme(colorScheme = if (isSystemInDarkTheme()) Dark else Light, content = content)
}
