package com.persona.companion.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.EpisodeMode

/** Switches P3R between the main story and Episode Aigis compendiums. Draws nothing elsewhere. */
@Composable
fun EpisodeSwitch(gameId: String, inset: Dp = 16.dp) {
    val context = LocalContext.current
    val available = remember(gameId) { gameId == "p3r" && AppPreferences(context).getSettings().showEpisodeAigis }
    if (available) GlassTabs(
        listOf(GlassTab("Main story"), GlassTab("Episode Aigis")), if (EpisodeMode.isAigis) 1 else 0,
        { EpisodeMode.set(context, it == 1) }, inset = inset
    )
}
