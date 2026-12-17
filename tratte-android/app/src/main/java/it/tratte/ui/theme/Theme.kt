package it.tratte.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/** Monochrome with a single red accent. The red marks trains and anything that needs attention. */
private val Light = lightColorScheme(
    primary = Color(0xFFD71921), onPrimary = Color.White,
    primaryContainer = Color(0xFFFFDAD7), onPrimaryContainer = Color(0xFF410003),
    secondary = Color(0xFF111111), onSecondary = Color.White,
    secondaryContainer = Color(0xFFE4E4E4), onSecondaryContainer = Color(0xFF111111),
    background = Color(0xFFF4F4F4), onBackground = Color(0xFF111111),
    surface = Color(0xFFF4F4F4), onSurface = Color(0xFF111111),
    surfaceVariant = Color(0xFFE4E4E4), onSurfaceVariant = Color(0xFF555555),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFFAFAFA),
    surfaceContainer = Color(0xFFEDEDED), surfaceContainerHigh = Color(0xFFE6E6E6), surfaceContainerHighest = Color(0xFFE0E0E0),
    outline = Color(0xFFBDBDBD), outlineVariant = Color(0xFFD4D4D4),
    error = Color(0xFFC8141C), onError = Color.White,
)

private val Dark = darkColorScheme(
    primary = Color(0xFFE5262E), onPrimary = Color.White,
    primaryContainer = Color(0xFF5C0A0E), onPrimaryContainer = Color(0xFFFFDAD7),
    secondary = Color(0xFFF4F4F4), onSecondary = Color(0xFF111111),
    secondaryContainer = Color(0xFF262626), onSecondaryContainer = Color(0xFFF4F4F4),
    background = Color(0xFF0E0E0E), onBackground = Color(0xFFF4F4F4),
    surface = Color(0xFF0E0E0E), onSurface = Color(0xFFF4F4F4),
    surfaceVariant = Color(0xFF1E1E1E), onSurfaceVariant = Color(0xFFB3B3B3),
    surfaceContainerLowest = Color(0xFF080808), surfaceContainerLow = Color(0xFF141414),
    surfaceContainer = Color(0xFF1A1A1A), surfaceContainerHigh = Color(0xFF222222), surfaceContainerHighest = Color(0xFF2A2A2A),
    outline = Color(0xFF444444), outlineVariant = Color(0xFF333333),
    error = Color(0xFFFF6B70), onError = Color(0xFF111111),
)

/** Colors of the three trip categories, used by dots, chips and charts. */
@Immutable
data class CategoryColors(val train: Color, val plane: Color, val other: Color, val onTrain: Color, val onPlane: Color, val onOther: Color)

val LocalCategoryColors = staticCompositionLocalOf {
    CategoryColors(Color.Red, Color.Black, Color.Gray, Color.White, Color.White, Color.Black)
}

@Composable
fun TratteTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    val scheme = if (dark) Dark else Light
    val categories = if (dark) {
        CategoryColors(Color(0xFFE5262E), Color(0xFFF4F4F4), Color(0xFF5E5E5E), Color.White, Color(0xFF111111), Color.White)
    } else {
        CategoryColors(Color(0xFFD71921), Color(0xFF111111), Color(0xFFA8A8A8), Color.White, Color.White, Color(0xFF111111))
    }
    androidx.compose.runtime.CompositionLocalProvider(LocalCategoryColors provides categories) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}
