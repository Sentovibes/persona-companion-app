package com.persona.companion.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.navigation.NavController
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.navigation.GameSection
import com.persona.companion.navigation.GameSections
import com.persona.companion.ui.theme.*

/**
 * Shows [content] (one part of a game section) with a bottom bar to switch to the section's other parts.
 * Switching replaces the current screen instead of stacking, so Back returns to the game menu.
 * With a single part there is nothing to switch to and no bar is shown.
 */
@OptIn(ExperimentalLayoutApi::class)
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

    Column(Modifier.fillMaxSize()) {
        // The bar below already sits above the system navigation bar, so the screen must not pad for it again
        Box(Modifier.weight(1f).consumeWindowInsets(WindowInsets.navigationBars)) {
            content()
        }
        NavigationBar(containerColor = Surface) {
            parts.forEach { part ->
                val selected = part.key == currentKey
                NavigationBarItem(
                    selected = selected,
                    onClick = {
                        if (selected) return@NavigationBarItem
                        val current = navController.currentBackStackEntry?.destination?.id
                        navController.navigate(part.route) {
                            if (current != null) popUpTo(current) { inclusive = true }
                            launchSingleTop = true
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
