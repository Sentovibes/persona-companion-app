package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.EpisodeMode
import com.persona.companion.ui.theme.*

/** Switches P3R between the main story and Episode Aigis compendiums. Draws nothing elsewhere. */
@Composable
fun EpisodeSwitch(gameId: String, accentColor: Color, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val available = remember(gameId) { gameId == "p3r" && AppPreferences(context).getSettings().showEpisodeAigis }
    if (!available) return
    Row(
        modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp).selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        listOf(false to "Main story", true to "Episode Aigis").forEach { (aigis, label) ->
            val selected = EpisodeMode.isAigis == aigis
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = if (selected) accentColor else SurfaceCard,
                border = BorderStroke(1.dp, if (selected) accentColor else HairlineStrong),
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(6.dp))
                    .selectable(selected, role = Role.RadioButton) { EpisodeMode.set(context, aigis) }
            ) {
                Box(Modifier.heightIn(min = 48.dp), contentAlignment = Alignment.Center) {
                    Text(label, color = if (selected) accentColor.onColor() else TextPrimary, fontSize = 14.sp)
                }
            }
        }
    }
}
