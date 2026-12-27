package com.persona.companion.ui.theme

import androidx.compose.foundation.LocalIndication
import androidx.compose.material.ripple.LocalRippleTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.Shapes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp

private val DarkColorScheme = darkColorScheme(
    primary            = AccentBrass,
    onPrimary          = Color(0xFF0D0D12),
    primaryContainer   = SurfaceRaised,
    onPrimaryContainer = TextPrimary,
    secondary          = AccentBlue,
    onSecondary        = Color(0xFF0D0D12),
    secondaryContainer   = Color(0xFF3B3427),
    onSecondaryContainer = TextPrimary,
    tertiary           = AccentBrass,
    onTertiary         = Color(0xFF0D0D12),
    onTertiaryContainer = TextSecondary,
    background         = Background,
    onBackground       = TextPrimary,
    surface            = Surface,
    onSurface          = TextPrimary,
    surfaceVariant     = SurfaceCard,
    onSurfaceVariant   = TextSecondary,
    outline            = HairlineStrong,
    error              = AccentRed,
    onError            = Color(0xFF0D0D12)
)

// Dialogs and sheets follow the 12dp card radius instead of the 28dp default.
private val AppShapes = Shapes(large = RoundedCornerShape(12.dp), extraLarge = RoundedCornerShape(12.dp))

@Composable
fun PersonaCompanionTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        // Unlabelled text on a frosted card is secondary text, as on surfaceVariant
        colorScheme = CardGlass.let { card -> remember(card) { DarkColorScheme.copy(tertiaryContainer = card) } },
        shapes      = AppShapes,
        typography  = AppTypography,
        content     = {
            val ripple = LocalIndication.current
            CompositionLocalProvider(
                LocalIndication provides remember(ripple) { FocusRingIndication(ripple) },
                LocalRippleTheme provides FocusRippleTheme,
                content = content
            )
        }
    )
}
