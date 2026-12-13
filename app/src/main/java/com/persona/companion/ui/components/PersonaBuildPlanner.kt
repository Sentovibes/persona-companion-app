package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.EpisodeMode
import com.persona.companion.data.PersonaRepository
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.BuildPlanner
import com.persona.companion.fusion.BuildSlot
import com.persona.companion.fusion.SkillInfo
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.fusion.SkillSource
import com.persona.companion.models.Persona
import com.persona.companion.ui.theme.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Everything the planner reads for one game, loaded once. */
private class BuildData(
    val skills: Map<String, SkillInfo>,
    val cards: Map<String, String>,
    val availableAt: Map<String, Int>
)

/**
 * "Plan a build": all eight skill slots for one Persona, where each comes from, and a
 * suggested set for a role. Inherited skills hand off to the Skill Planner.
 * docs/build-planner.js is the web version.
 */
@Composable
fun PersonaBuildPlanner(
    seriesId: String,
    gameId: String,
    persona: Persona,
    accentColor: Color,
    onPlanInherited: (List<String>) -> Unit
) {
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    var open by rememberSaveable(persona.name) { mutableStateOf(userPrefs.getPersonaBuild(gameId, persona.name) != null) }

    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth().dpadStop()
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Build planner", color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                    Text("Pick its 8 skills and see where each one comes from", color = TextSecondary, fontSize = 12.sp)
                }
                if (!open) {
                    TextButton(onClick = { open = true }) {
                        Text("Plan a build", color = accentColor.readable(), fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            if (open) BuildPlannerBody(seriesId, gameId, persona, accentColor, userPrefs, onPlanInherited)
        }
    }
}

@Composable
private fun BuildPlannerBody(
    seriesId: String,
    gameId: String,
    persona: Persona,
    accent: Color,
    userPrefs: UserPreferences,
    onPlanInherited: (List<String>) -> Unit
) {
    val context = LocalContext.current
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }
    val data by produceState<BuildData?>(null, game) {
        value = withContext(Dispatchers.IO) {
            runCatching {
                val skills = game?.skillPath?.let { path ->
                    SkillRouteRanker.parseSkillInfo(context.assets.open(path).bufferedReader().use { it.readText() })
                } ?: emptyMap()
                val cards = game?.itemPath?.let { path ->
                    runCatching { BuildPlanner.cardsFrom(context.assets.open(path).bufferedReader().use { it.readText() }) }.getOrNull()
                } ?: emptyMap()
                val personas = game?.dataPath?.let { PersonaRepository(context).getPersonas(it) } ?: emptyList()
                BuildData(skills, cards, BuildPlanner.availability(personas))
            }.getOrNull() ?: BuildData(emptyMap(), emptyMap(), emptyMap())
        }
    }

    val levelKey = EpisodeMode.levelKey(gameId)
    var level by remember(levelKey) {
        mutableIntStateOf(userPrefs.getSkillPlannerLevel(levelKey).takeIf { it > 0 } ?: (persona.level ?: 1).coerceIn(1, 99))
    }
    val saved = remember(persona.name) { userPrefs.getPersonaBuild(gameId, persona.name) }
    var role by remember(persona.name) { mutableStateOf(saved?.role?.takeIf { it in BuildPlanner.ROLES } ?: "balanced") }
    // null: follow the suggestion; a list: the player's own picks
    var custom by remember(persona.name) { mutableStateOf(saved?.skills) }
    var adding by remember { mutableStateOf(false) }

    fun save() = userPrefs.setPersonaBuild(gameId, persona.name, UserPreferences.SavedBuild(role, custom))

    val d = data
    // No early return here: returning out of an inline Column corrupts Compose state (crash)
    if (d == null) {
        LinearProgressIndicator(color = accent, trackColor = SurfaceRaised, modifier = Modifier.fillMaxWidth())
    } else {
        val suggestion = remember(d, role, level, persona.name) {
            BuildPlanner.suggest(gameId, persona, role, d.skills, d.cards, level, d.availableAt)
        }
        val chosen = custom ?: suggestion.skills
        val report = remember(d, chosen, level) { BuildPlanner.report(gameId, persona, chosen, d.skills, d.cards, level) }

        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
            BuildPlanner.ROLES.forEach { r ->
                FilterChip(
                    selected = role == r,
                    onClick = { role = r; custom = null; save() },
                    label = { Text(BuildPlanner.ROLE_LABELS.getValue(r), fontSize = 12.sp) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = accent.copy(alpha = 0.25f),
                        selectedLabelColor = TextPrimary,
                        labelColor = TextSecondary
                    )
                )
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Your level: $level", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Medium)
                Text("Suggestions only use skills you can get by then", color = TextSecondary, fontSize = 12.sp)
            }
            IconButton(onClick = { level = (level - 1).coerceAtLeast(1); userPrefs.setSkillPlannerLevel(levelKey, level) }) {
                Icon(Icons.Default.Remove, contentDescription = "Lower level", tint = accent.readable())
            }
            IconButton(onClick = { level = (level + 1).coerceAtMost(99); userPrefs.setSkillPlannerLevel(levelKey, level) }) {
                Icon(Icons.Default.Add, contentDescription = "Raise level", tint = accent.readable())
            }
        }
        if (suggestion.main != null) {
            Text("Built around ${suggestion.main}", color = TextSecondary, fontSize = 12.sp)
        }

        HorizontalDivider(color = Divider, thickness = 1.dp)
        report.slots.forEachIndexed { i, slot ->
            SlotRow(i + 1, slot, accent) {
                custom = chosen.filterIndexed { j, _ -> j != i }
                save()
            }
        }
        if (report.slots.size < BuildPlanner.SLOTS) {
            OutlinedButton(onClick = { adding = true }, modifier = Modifier.fillMaxWidth()) {
                Icon(Icons.Default.Add, contentDescription = null, tint = accent.readable())
                Spacer(Modifier.width(6.dp))
                Text("Add a skill (${report.slots.size}/${BuildPlanner.SLOTS})", color = TextPrimary)
            }
        }
        report.warnings.forEach { Text(it, color = AccentBrass.readable(), fontSize = 12.sp, lineHeight = 16.sp) }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            if (report.inherited.isNotEmpty()) {
                Button(
                    onClick = { onPlanInherited(report.inherited.take(BuildPlanner.MAX_ROUTED)) },
                    colors = ButtonDefaults.buttonColors(containerColor = accent),
                    modifier = Modifier.weight(1f)
                ) {
                    Text("Plan inherited skills", color = accent.onColor(), fontSize = 13.sp)
                }
            }
            if (custom != null) {
                TextButton(onClick = { custom = null; save() }) {
                    Text("Reset to suggestion", color = accent.readable(), fontSize = 13.sp)
                }
            }
        }

        if (adding) {
            AddSkillDialog(
                gameId = gameId,
                persona = persona,
                data = d,
                level = level,
                exclude = chosen.toSet(),
                onPick = { name -> custom = chosen + name; save(); adding = false },
                onDismiss = { adding = false }
            )
        }
    }
}

private fun sourceText(slot: BuildSlot): String = when (slot.source) {
    SkillSource.NATURAL -> "Learns it at Lv ${slot.learnAt}"
    SkillSource.LATER -> if ((slot.learnAt ?: 0) >= SkillRouteRanker.SPECIAL_SKILL_LEVEL) "Learned by a special event" else "Learns it at Lv ${slot.learnAt}, above your level"
    SkillSource.INHERIT -> "Inherit by fusion" + (slot.card?.let { " or skill card ($it)" } ?: "")
    SkillSource.CARD -> "Skill card: ${slot.card}"
    SkillSource.BLOCKED -> "Can't learn this"
}

@Composable
private fun SlotRow(index: Int, slot: BuildSlot, accent: Color, onRemove: () -> Unit) {
    val color = when (slot.source) {
        SkillSource.NATURAL -> AccentGreen
        SkillSource.INHERIT, SkillSource.CARD -> accent
        SkillSource.LATER -> AccentBrass
        SkillSource.BLOCKED -> AccentRed
    }
    Surface(shape = RoundedCornerShape(6.dp), color = SurfaceRaised, modifier = Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(start = 12.dp, top = 6.dp, bottom = 6.dp)) {
            Text("$index", color = TextSecondary, fontSize = 12.sp, modifier = Modifier.width(18.dp))
            Column(modifier = Modifier.weight(1f).readAsOne()) {
                Text(
                    slot.skill + if (slot.element.isNotEmpty()) "  ·  ${slot.element}" else "",
                    color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold
                )
                Text(sourceText(slot), color = color.readable(), fontSize = 12.sp, lineHeight = 16.sp)
            }
            IconButton(onClick = onRemove) {
                Icon(Icons.Default.Close, contentDescription = "Remove ${slot.skill}", tint = TextSecondary)
            }
        }
    }
}

@Composable
private fun AddSkillDialog(
    gameId: String,
    persona: Persona,
    data: BuildData,
    level: Int,
    exclude: Set<String>,
    onPick: (String) -> Unit,
    onDismiss: () -> Unit
) {
    var query by remember { mutableStateOf("") }
    val options = remember(data, level, exclude) {
        data.skills.keys
            .filter { it !in exclude && it != "Attack" && it != "Guard" }
            .map { BuildPlanner.sourceOf(gameId, persona, it, data.skills, data.cards, level) }
            .filter { it.source != SkillSource.BLOCKED }
            .sortedWith(compareBy<BuildSlot> { it.source.ordinal }.thenByDescending { data.skills[it.skill]?.rank ?: 0.0 }.thenBy { it.skill })
    }
    val shown = remember(options, query) {
        val q = query.trim()
        if (q.isEmpty()) options else options.filter { it.skill.contains(q, ignoreCase = true) || it.element.contains(q, ignoreCase = true) }
    }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = SurfaceCard,
        title = { Text("Add a skill", color = TextPrimary) },
        text = {
            Column {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    singleLine = true,
                    label = { Text("Skill or element") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                LazyColumn(modifier = Modifier.heightIn(max = 360.dp)) {
                    items(shown.take(150), key = { it.skill }) { slot ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(role = Role.Button, onClickLabel = "Add ${slot.skill}") { onPick(slot.skill) }
                                .padding(vertical = 8.dp)
                        ) {
                            Text(slot.skill + if (slot.element.isNotEmpty()) "  ·  ${slot.element}" else "", color = TextPrimary, fontSize = 14.sp)
                            Text(sourceText(slot), color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close", color = TextPrimary) }
        }
    )
}
