package fr.findmycard.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object Palette {
    val background = Color(0xFF0B0E0D)
    val surface = Color(0xFF151A18)
    val raised = Color(0xFF1F2623)
    val line = Color(0xFF2B3531)
    val text = Color(0xFFEAF2EE)
    val muted = Color(0xFF9DADA5)
    val green = Color(0xFF35D07F)
    val onGreen = Color(0xFF04210F)
    val amber = Color(0xFFF2B84B)
    val red = Color(0xFFF58273)
}

private val scheme = darkColorScheme(
    primary = Palette.green,
    onPrimary = Palette.onGreen,
    primaryContainer = Palette.raised,
    onPrimaryContainer = Palette.text,
    secondaryContainer = Palette.raised,
    onSecondaryContainer = Palette.green,
    background = Palette.background,
    onBackground = Palette.text,
    surface = Palette.background,
    onSurface = Palette.text,
    surfaceVariant = Palette.surface,
    onSurfaceVariant = Palette.muted,
    surfaceContainer = Palette.surface,
    surfaceContainerHigh = Palette.raised,
    surfaceContainerHighest = Palette.raised,
    outline = Palette.muted,
    outlineVariant = Palette.line,
    error = Palette.red,
)

private val typography = Typography(
    headlineLarge = TextStyle(fontSize = 32.sp, lineHeight = 38.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.5).sp),
    headlineSmall = TextStyle(fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.SemiBold),
    titleMedium = TextStyle(fontSize = 17.sp, lineHeight = 23.sp, fontWeight = FontWeight.Medium),
    bodyLarge = TextStyle(fontSize = 16.sp, lineHeight = 23.sp),
    bodyMedium = TextStyle(fontSize = 14.sp, lineHeight = 20.sp),
    labelLarge = TextStyle(fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold),
    labelMedium = TextStyle(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium),
)

@Composable
fun FindMyCardTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = scheme, typography = typography, content = content)
