package com.persona.companion.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.navigation.GameSection
import com.persona.companion.navigation.GameSections
import com.persona.companion.navigation.SectionPart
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
    val here = parts.indexOfFirst { it.key == currentKey }.coerceAtLeast(0)
    fun open(i: Int) {
        val current = navController.currentBackStackEntry?.destination?.id
        navController.navigate(parts[i].route) {
            if (current != null) popUpTo(current) { inclusive = true }
            launchSingleTop = true
        }
    }
    if (!Look.glass) {
        PlainSection(parts, here, accent, ::open, content)
        return
    }

    // Each part is its own screen with its own bar. The new bar takes over the old one's lens, wherever it is just then
    val bar = "$gameId/$section"
    val lens = remember {
        val carried = handover?.takeIf { it.first == bar }?.second
        handover = null
        carried ?: LensState(here.toFloat())
    }

    val glass = rememberGlassSource()
    Box(Modifier.fillMaxSize()) {
        CompositionLocalProvider(
            LocalGlass provides glass, LocalPageAccent provides accent, LocalBottomBarSpace provides BAR_HEIGHT + BAR_GAP, content = content
        )
        // Rows fade out before the screen's edge instead of being cut off under the bar
        val fade = Brush.verticalGradient(listOf(Color.Transparent, Background.copy(alpha = 0.80f)))
        Box(
            Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().height(BAR_HEIGHT + BAR_GAP * 2).background(fade)
        )
        GlassChoices(
            parts.size, here,
            onSelect = { i ->
                if (i != here) {
                    handover = bar to lens
                    open(i)
                }
            },
            // The lens may reach exactly as far up and down as the fade does, so both dim the page alike
            source = glass, height = BAR_HEIGHT, room = BAR_GAP, veil = fade, rest = 0.09f, accent = accent, lens = lens,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .windowInsetsPadding(WindowInsets.systemBars.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom))
                .padding(start = 16.dp, end = 16.dp, bottom = BAR_GAP)
                .widthIn(max = 520.dp)
                .fillMaxWidth()
        ) { i, lit -> BarItemLook(parts[i].label, parts[i].icon, lit, accent) }
    }
}

/** The normal look: a solid bar along the bottom edge, with the screen above it. */
@Composable
private fun PlainSection(
    parts: List<SectionPart>, here: Int, accent: Color, onOpen: (Int) -> Unit, content: @Composable () -> Unit
) {
    val view = LocalView.current
    Column(Modifier.fillMaxSize()) {
        // The bar below already sits above the system navigation bar, so the screen must not pad for it again
        Box(Modifier.weight(1f).consumeWindowInsets(WindowInsets.navigationBars)) {
            CompositionLocalProvider(LocalPageAccent provides accent, content = content)
        }
        NavigationBar(containerColor = Surface) {
            parts.forEachIndexed { i, part ->
                NavigationBarItem(
                    selected = i == here,
                    onClick = {
                        if (i != here) {
                            view.tick()
                            onOpen(i)
                        }
                    },
                    icon = { Icon(part.icon, contentDescription = null) },
                    label = { Text(part.label, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    colors = NavigationBarItemDefaults.colors(
                        selectedIconColor = accent.readable(),
                        selectedTextColor = accent.readable(),
                        indicatorColor = accent.copy(alpha = 0.18f),
                        unselectedIconColor = TextSecondary,
                        unselectedTextColor = TextSecondary
                    )
                )
            }
        }
    }
}

/** The lens on its way from one part's bar to the next one's. */
private var handover: Pair<String, LensState>? = null

private val BAR_HEIGHT = 64.dp
private val BAR_GAP = 12.dp
