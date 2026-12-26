package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.UserPreferences
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.StatCheck

/** Your saved social stats for [gameId], kept up to date. */
@Composable
fun rememberStatCheck(gameId: String): StatCheck {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    val saved by prefs.socialStatsFlow.collectAsState(initial = prefs.getSocialStats())
    val guide = remember(gameId) {
        val femc = gameId == "p3p" && prefs.getP3PProtagonist() == UserPreferences.P3PProtagonist.FEMC
        JsonLoader.loadSocialStats(context).games[if (femc) "p3p_femc" else gameId]
    }
    return remember(guide, saved, gameId) { StatCheck(guide, saved, gameId) }
}

/** At the top of the Links list. Opens to set each stat. */
@Composable
fun YourStatsCard(gameId: String, check: StatCheck) {
    val guide = check.guide ?: return
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    var open by rememberSaveable(gameId) { mutableStateOf(false) }
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, Hairline),
        shape = RoundedCornerShape(12.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .expandable(open) { open = !open }
                .heightIn(min = 48.dp)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text("Your stats", color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text(
                    text = if (check.tracked) guide.stats.joinToString(", ") { "${it.name} ${check.have(it.name)}" }
                        else "Set them to see which ranks you can reach",
                    color = TextSecondary,
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )
            }
            Spacer(Modifier.width(12.dp))
            Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
        }
        if (open) guide.stats.forEach { stat ->
            val level = check.have(stat.name)
            val top = stat.levels.size
            HorizontalDivider(color = HairlineSoft)
            Row(
                modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 8.dp, top = 4.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f).announceChanges()) {
                    Text("${stat.name} $level", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(stat.levels[level - 1] + if (level == top) " (max)" else "", color = TextSecondary, fontSize = 13.sp)
                }
                IconButton(onClick = { prefs.setSocialStat("${gameId}_${stat.name}", level - 1) }, enabled = level > 1) {
                    Icon(Icons.Default.Remove, contentDescription = "Lower ${stat.name}", tint = if (level > 1) TextPrimary else TextDisabled)
                }
                IconButton(onClick = { prefs.setSocialStat("${gameId}_${stat.name}", level + 1) }, enabled = level < top) {
                    Icon(Icons.Default.Add, contentDescription = "Raise ${stat.name}", tint = if (level < top) TextPrimary else TextDisabled)
                }
            }
        }
    }
}

/** On a link's page: every stat it asks for, and whether you have it. */
@Composable
fun StatNeedsCard(gameId: String, arcana: String, check: StatCheck) {
    val guide = check.guide ?: return
    val needs = check.needsOf(arcana)
    if (needs.isEmpty()) return
    Card(
        modifier = Modifier.fillMaxWidth().dpadStop(),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Stats needed", color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
            needs.forEach { need ->
                val have = check.have(need.stat)
                val met = have >= need.level
                val name = guide.stats.firstOrNull { it.name == need.stat }?.levels?.getOrNull(need.level - 1)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(if (need.rank > 1) "Rank ${need.rank}" else "To start", color = TextSecondary, fontSize = 14.sp)
                    Spacer(Modifier.width(12.dp))
                    Column(horizontalAlignment = Alignment.End) {
                        Text("${need.stat} ${need.level}" + if (name != null) " ($name)" else "", color = TextPrimary, fontSize = 14.sp, textAlign = TextAlign.End)
                        if (check.tracked) {
                            Text(if (met) "You have it" else "You have $have", color = if (met) AccentGreen.readable() else AccentBrass, fontSize = 13.sp)
                        }
                    }
                }
            }
            if (!check.tracked) {
                Text(
                    "Set your stats at the top of the ${if (gameId.startsWith("p5")) "Confidants" else "Social Links"} list to compare.",
                    color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp
                )
            }
        }
    }
}
