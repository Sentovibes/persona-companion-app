package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.data.EpisodeMode
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.BossCounter
import com.persona.companion.fusion.BossCounterPlanner
import com.persona.companion.fusion.BossFight
import com.persona.companion.fusion.BossPlan
import com.persona.companion.models.BossGuideItem
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.FusionViewModel
import com.persona.companion.utils.JsonLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** "Your team for this fight" on a boss page. */
@Composable
fun BossTeamPlanner(
    seriesId: String,
    gameId: String,
    boss: BossGuideItem,
    accentColor: Color,
    onPersonaClick: (String) -> Unit
) {
    val context = LocalContext.current
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }
    val enemy by produceState<com.persona.companion.models.Enemy?>(null, game?.enemyPath, boss.name) {
        value = withContext(Dispatchers.IO) {
            game?.enemyPath?.let { path ->
                runCatching { BossCounterPlanner.matchEnemy(boss.name, JsonLoader.loadEnemies(context, path)) }.getOrNull()
            }
        }
    }
    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth().dpadStop()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            TeamPlan(
                seriesId = seriesId,
                gameId = gameId,
                title = "Your team for this fight",
                target = "this boss",
                targetName = boss.name,
                targetLevel = boss.level,
                fightKey = enemy,
                fightOf = { BossCounterPlanner.fight(gameId, boss.weaknesses, boss.strategy + " " + boss.buildPrep, enemy, it) },
                accentColor = accentColor,
                onPersonaClick = onPersonaClick
            )
        }
    }
}

/**
 * Weak points, the registered Personas that hit them, and the best ones to fuse at your level with their
 * cheapest recipe. [fightOf] gets the element of every skill and is asked again when [fightKey] changes.
 */
@Composable
fun TeamPlan(
    seriesId: String,
    gameId: String,
    title: String,
    target: String,
    targetName: String,
    targetLevel: Int,
    fightKey: Any?,
    fightOf: (Map<String, String>) -> BossFight,
    accentColor: Color,
    onPersonaClick: (String) -> Unit,
    /** One line for each teammate to bring at this level. */
    teammatesAt: ((level: Int, fight: BossFight, skillElements: Map<String, String>) -> List<String>)? = null
) {
    val context = LocalContext.current
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }
    val fusionVm: FusionViewModel = viewModel(key = "boss-plan-$gameId")
    val fusionState by fusionVm.state.collectAsState()
    LaunchedEffect(gameId) {
        game?.dataPath?.let { fusionVm.loadData(context, seriesId, gameId, it) }
    }

    val userPrefs = remember { UserPreferences(context) }
    val ownedIds by userPrefs.ownedPersonasFlow.collectAsState(initial = userPrefs.getOwnedPersonas())
    val prefix = EpisodeMode.ownedPrefix(seriesId, gameId)
    val owned = remember(ownedIds, prefix) {
        ownedIds.filter { it.startsWith(prefix) }.map { it.removePrefix(prefix) }.toSet()
    }
    val levelKey = EpisodeMode.levelKey(gameId)
    var level by remember(levelKey, targetName) {
        mutableIntStateOf(userPrefs.getSkillPlannerLevel(levelKey).takeIf { it > 0 } ?: targetLevel.coerceIn(1, 99))
    }

    val personas = fusionState.personas
    val planned by produceState<Pair<BossPlan, List<String>>?>(null, personas, fightKey, owned, level) {
        if (personas.isEmpty()) return@produceState
        value = withContext(Dispatchers.Default) {
            val skillElements = fusionVm.skillElements()
            val fight = fightOf(skillElements)
            BossCounterPlanner.plan(
                gameId = gameId,
                fight = fight,
                personas = personas,
                skillElements = skillElements,
                owned = owned,
                levelCap = level,
                recipeFor = { fusionVm.cheapestRecipe(it, level) }
            ) to teammatesAt?.invoke(level, fight, skillElements).orEmpty()
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            title,
            color = TextPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.asHeading()
        )
        LevelRow(level, targetLevel, target, accentColor) { new ->
            level = new
            userPrefs.setSkillPlannerLevel(levelKey, new)
        }

        val current = planned?.first
        val teammates = planned?.second.orEmpty()
        // No early return here: returning out of an inline Column corrupts Compose state (crash)
        if (current == null) {
            LinearProgressIndicator(color = accentColor, trackColor = SurfaceRaised, modifier = Modifier.fillMaxWidth())
        } else {
            if (current.weaknesses.isNotEmpty()) {
                PlanLine("Hit", current.weaknesses.joinToString(", "), AccentGreen)
            } else {
                PlanLine("Hit", "No weakness. Use buffs, debuffs and your strongest attacks", TextSecondary)
            }
            if (current.attackElements.isNotEmpty()) {
                PlanLine("Guard against", current.attackElements.joinToString(", "), AccentRed)
            }

            if (teammates.isNotEmpty()) {
                HorizontalDivider(color = Divider, thickness = 1.dp)
                Text("Teammates", color = accentColor.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                teammates.forEach { Text(it, color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp) }
            }

            HorizontalDivider(color = Divider, thickness = 1.dp)
            Text("Your Personas", color = accentColor.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
            if (current.yours.isEmpty()) {
                Text(
                    if (owned.isEmpty()) "Register the Personas you own in the Compendium to see which of yours fit."
                    else "None of your registered Personas up to level ${current.levelCap} fit $target. Fuse one below.",
                    color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp
                )
            } else {
                current.yours.forEach { CounterRow(it, null, onPersonaClick) }
            }

            if (current.toFuse.isNotEmpty()) {
                HorizontalDivider(color = Divider, thickness = 1.dp)
                Text("Fuse next", color = accentColor.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                current.toFuse.forEach { counter ->
                    val recipe = counter.recipe
                    val text = recipe?.let { r ->
                        r.personas.joinToString(" + ") { p -> p.name + if (p.name in owned) " (owned)" else "" } +
                            "  ·  about ¥" + "%,d".format(fusionVm.recipeCost(r))
                    }
                    CounterRow(counter, text, onPersonaClick)
                }
            }
        }
    }
}

@Composable
private fun LevelRow(level: Int, bossLevel: Int, target: String, accent: Color, onChange: (Int) -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.weight(1f)) {
            Text("Your level: $level", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Medium)
            val gap = bossLevel - level
            val note = when {
                bossLevel <= 0 -> "Personas up to your level"
                gap >= 3 -> "$gap below $target (Lv $bossLevel). Grind a little or bring more healing"
                gap <= -5 -> "${-gap} above $target. This should be comfortable"
                else -> "About right for $target (Lv $bossLevel)"
            }
            Text(note, color = if (gap >= 3) AccentRed.readable() else TextSecondary, fontSize = 12.sp)
        }
        IconButton(onClick = { onChange((level - 1).coerceAtLeast(1)) }) {
            Icon(Icons.Default.Remove, contentDescription = "Lower level", tint = accent.readable())
        }
        IconButton(onClick = { onChange((level + 1).coerceAtMost(99)) }) {
            Icon(Icons.Default.Add, contentDescription = "Raise level", tint = accent.readable())
        }
    }
}

@Composable
private fun PlanLine(label: String, value: String, color: Color) {
    Row(modifier = Modifier.fillMaxWidth().readAsOne()) {
        Text("$label  ", color = TextSecondary, fontSize = 13.sp)
        Text(value, color = color.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun CounterRow(counter: BossCounter, recipe: String?, onClick: (String) -> Unit) {
    val p = counter.persona
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = SurfaceRaised,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClickLabel = "Open ${p.name}") { onClick(p.name) }
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text("${p.name}  ·  ${p.arcana ?: ""} Lv ${p.level ?: "?"}", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            if (counter.hits.isNotEmpty()) {
                Text("Hits its weakness: ${counter.hits.joinToString(", ")}", color = AccentGreen.readable(), fontSize = 12.sp)
            }
            if (counter.guards.isNotEmpty()) {
                Text("Blocks ${counter.guards.joinToString(", ")}", color = TextSecondary, fontSize = 12.sp)
            }
            if (recipe != null) {
                Text(recipe, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
            }
        }
    }
}
