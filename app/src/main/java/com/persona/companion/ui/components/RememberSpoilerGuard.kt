package com.persona.companion.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import com.persona.companion.data.UserPreferences
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerGuard

/** Follows the No Spoilers setting, the saved in-game dates and the spoilers already revealed. */
@Composable
fun rememberSpoilerGuard(): SpoilerGuard {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    val enabled by prefs.noSpoilersModeFlow.collectAsState(initial = remember { prefs.isNoSpoilersMode() })
    val currentDays by prefs.currentDaysFlow.collectAsState(initial = remember { prefs.getCurrentDays() })
    val revealed by prefs.revealedSpoilersFlow.collectAsState(initial = remember { prefs.getRevealedSpoilers() })
    return remember(enabled, currentDays, revealed) {
        SpoilerGuard(enabled, JsonLoader.loadSpoilerDates(context), currentDays, revealed)
    }
}

/** Saves a reveal so the spoiler stays shown from now on. */
@Composable
fun rememberSpoilerRevealer(): (String) -> Unit {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    return remember(prefs) { { key: String -> prefs.revealSpoiler(key) } }
}
