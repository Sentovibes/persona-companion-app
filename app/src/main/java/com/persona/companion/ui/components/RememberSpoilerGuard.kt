package com.persona.companion.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import com.persona.companion.data.UserPreferences
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerGuard

/** Follows the No Spoilers setting and the saved in-game dates. */
@Composable
fun rememberSpoilerGuard(): SpoilerGuard {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    val enabled by prefs.noSpoilersModeFlow.collectAsState(initial = remember { prefs.isNoSpoilersMode() })
    val currentDays by prefs.currentDaysFlow.collectAsState(initial = remember { prefs.getCurrentDays() })
    return remember(enabled, currentDays) {
        SpoilerGuard(enabled, JsonLoader.loadSpoilerDates(context), currentDays)
    }
}
