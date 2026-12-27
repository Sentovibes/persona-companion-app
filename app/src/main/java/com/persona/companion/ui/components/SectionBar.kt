package com.persona.companion.ui.components

import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.draw.drawBehind
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.navigation.GameSection
import com.persona.companion.navigation.GameSections
import com.persona.companion.ui.theme.*

/**
 * Shows [content] (one part of a game section) with a floating glass bar to switch to the section's other parts.
 * Switching replaces the current screen instead of stacking, so Back returns to the game menu.
 * With a single part there is nothing to switch to and no bar is shown.
 */
@Composable
fun SectionScaffold(
    navController: NavController,
    seriesId: String,
    gameId: String,
    section: GameSection,
    currentKey: String,
    content: @Composable () -> Unit
) {
    val context = LocalContext.current
    val femc = remember { UserPreferences(context).getP3PProtagonist() == UserPreferences.P3PProtagonist.FEMC }
    val parts = remember(seriesId, gameId, section, femc) { GameSections.parts(section, seriesId, gameId, femc) }
    if (parts.size < 2) {
        content()
        return
    }
    val accent = SeriesData.findSeries(seriesId)?.color ?: AccentBrass

    // Each part is its own screen with its own bar, so the pill starts where the last bar left it and springs over
    val here = parts.indexOfFirst { it.key == currentKey }.coerceAtLeast(0)
    val bar = "$gameId/$section"
    val pill = remember { Animatable((lastPill.takeIf { it.first == bar }?.second ?: here).toFloat()) }
    LaunchedEffect(here) {
        lastPill = bar to here
        pill.animateTo(here.toFloat(), spring(dampingRatio = 0.78f, stiffness = 420f))
    }
    val mirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val view = LocalView.current

    val glass = rememberGlassSource()
    Box(Modifier.fillMaxSize()) {
        CompositionLocalProvider(
            LocalGlass provides glass, LocalPageAccent provides accent, LocalBottomBarSpace provides BAR_HEIGHT + BAR_GAP, content = content
        )
        // Rows fade out before the screen's edge instead of being cut off under the bar
        Box(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().height(BAR_HEIGHT + BAR_GAP * 2)
                .background(Brush.verticalGradient(listOf(Color.Transparent, Background.copy(alpha = 0.80f))))
        )
        Row(
            Modifier
                .align(Alignment.BottomCenter)
                .windowInsetsPadding(WindowInsets.systemBars.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))
                .padding(start = 16.dp, end = 16.dp, bottom = BAR_GAP)
                .widthIn(max = 520.dp)
                .fillMaxWidth()
                .glass(glass, RoundedCornerShape(32.dp), READING_TINT)
                .drawBehind {
                    val each = size.width / parts.size
                    val place = pill.value.coerceIn(0f, parts.size - 1f)
                    raised(Offset((if (mirrored) parts.size - 1 - place else place) * each, 0f), Size(each, size.height), 0.09f)
                }
                .selectableGroup()
        ) {
            parts.forEach { part ->
                val selected = part.key == currentKey
                GlassBarItem(part.label, part.icon, selected, accent) {
                    if (selected) return@GlassBarItem
                    view.tick()
                    val current = navController.currentBackStackEntry?.destination?.id
                    navController.navigate(part.route) {
                        if (current != null) popUpTo(current) { inclusive = true }
                        launchSingleTop = true
                    }
                }
            }
        }
    }
}

/** Which bar was on screen last, and the part it had selected. */
private var lastPill = "" to 0

private val BAR_HEIGHT = 64.dp
private val BAR_GAP = 12.dp
