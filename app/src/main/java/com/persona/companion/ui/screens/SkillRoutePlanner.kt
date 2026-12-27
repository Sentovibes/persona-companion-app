package com.persona.companion.ui.screens

import com.persona.companion.ui.components.springy
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.theme.CardGlass
import com.persona.companion.ui.components.CardRim
import com.persona.companion.fusion.RankedSkillRoute
import com.persona.companion.fusion.SkillPlan
import com.persona.companion.fusion.SkillRoutePart
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.models.Persona
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.theme.Background
import com.persona.companion.ui.theme.Hairline
import com.persona.companion.ui.theme.SurfaceCard
import com.persona.companion.ui.theme.TextPrimary
import com.persona.companion.ui.theme.TextSecondary
import com.persona.companion.ui.theme.readable
import java.text.NumberFormat
import java.util.Locale

internal const val SKILL_ROUTE_PAGE = 20

private val ReadyGreen = Color(0xFF81C784)
private val MissingAmber = Color(0xFFE0B868)

internal fun learnLevelText(level: Double): String = when {
    level < 1 -> "Innate"
    level >= SkillRouteRanker.SPECIAL_SKILL_LEVEL -> "Special"
    else -> "Lv. ${level.toInt()}"
}

private fun number(value: Int): String = NumberFormat.getIntegerInstance(Locale.US).format(value)

private fun skillsIn(mask: Int, planned: List<String>): List<String> =
    planned.filterIndexed { i, _ -> mask and (1 shl i) != 0 }

private fun heading(route: RankedSkillRoute): String = when {
    route.needsLevel > 0 -> "Above your level"
    route.group == 0 -> "You can fuse this now"
    route.group == 1 -> "Missing one Persona"
    else -> "Missing two or more Personas"
}

/** "My level" and the "Owned only" switch. */
@Composable
internal fun SkillPlannerControls(
    gameId: String,
    level: Int,
    onLevelChange: (Int) -> Unit,
    ownedOnly: Boolean,
    onOwnedOnlyChange: (Boolean) -> Unit
) {
    var levelText by remember(gameId) { mutableStateOf(if (level > 0) level.toString() else "") }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        OutlinedTextField(
            value = levelText,
            onValueChange = { input ->
                levelText = input.filter { it in '0'..'9' }.take(2)
                onLevelChange(levelText.toIntOrNull() ?: 0)
            },
            modifier = Modifier.width(128.dp),
            label = { Text("My level") },
            placeholder = { Text("No limit", color = TextSecondary) },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            shape = RoundedCornerShape(8.dp),
            singleLine = true
        )
        Row(
            modifier = Modifier
                .weight(1f)
                .heightIn(min = 48.dp)
                .toggleable(value = ownedOnly, role = Role.Switch, onValueChange = onOwnedOnlyChange),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Owned only", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            Switch(checked = ownedOnly, onCheckedChange = null)
        }
    }
}

/** Ranked routes of [plan], grouped by what the player can do now. */
internal fun LazyListScope.skillRouteResults(
    plan: SkillPlan,
    personas: List<Persona>,
    ownedOnly: Boolean,
    shown: Int,
    accent: Color,
    onShowMore: () -> Unit,
    onPersonaClick: (String) -> Unit
) {
    if (plan.naturalSkills.isNotEmpty()) {
        item {
            val learned = plan.naturalSkills.joinToString(", ") { "${it.skill} (${learnLevelText(it.level)})" }
            PlannerNote("${plan.targetName} already learns $learned", ReadyGreen)
        }
    }
    if (plan.notPlanned.isNotEmpty()) {
        item {
            PlannerNote(
                "Routes cover up to ${SkillRouteRanker.MAX_PLANNED_SKILLS} inherited skills. " +
                    "Not planned: ${plan.notPlanned.joinToString(", ")}.",
                TextSecondary
            )
        }
    }
    if (plan.planned.isEmpty()) return

    item {
        Text(
            text = "Skill elements are checked against each Persona's inheritance type. Skills without an element rule, " +
                "such as passives, and the number of skills a fusion can pass on are not checked.",
            color = TextSecondary,
            fontSize = 12.sp
        )
    }

    val visible = if (ownedOnly) plan.routes.filter { it.missing.isEmpty() } else plan.routes
    if (plan.routes.isEmpty()) {
        item { PlannerNote(noRouteText(plan), TextPrimary) }
    } else if (visible.isEmpty()) {
        item { OwnedOnlyEmpty(plan) }
    } else {
        val counts = visible.groupingBy { heading(it) }.eachCount()
        val levels = personas.associate { it.name to it.skills.orEmpty() }
        visible.take(shown).forEachIndexed { index, route ->
            val title = heading(route)
            if (index == 0 || title != heading(visible[index - 1])) {
                item {
                    Text(
                        text = "$title (${number(counts[title] ?: 0)})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        modifier = Modifier.asHeading()
                    )
                }
            }
            item { SkillRouteCard(index + 1, route, plan, levels, accent, onPersonaClick) }
        }
        if (shown < visible.size) {
            item {
                TextButton(onClick = onShowMore, modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                    Text("Show more ($shown of ${number(visible.size)})")
                }
            }
        }
    }
}

private fun noRouteText(plan: SkillPlan): String {
    val reasons = mutableListOf<String>()
    if (plan.blocked.isNotEmpty()) {
        reasons.add("${plan.targetName} cannot inherit ${plan.blocked.joinToString(", ")} by fusion.")
    }
    if (plan.unlearned.isNotEmpty()) {
        reasons.add("No Persona here learns ${plan.unlearned.joinToString(", ")} by levelling, so fusion cannot pass it on.")
    }
    if (reasons.isEmpty()) {
        reasons.add(
            "No route with up to one extra fusion per ingredient passes ${plan.planned.joinToString(", ")} to ${plan.targetName}."
        )
    }
    return reasons.joinToString("\n")
}

@Composable
private fun PlannerNote(text: String, color: Color) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = CardGlass,
        shape = RoundedCornerShape(8.dp),
        border = CardRim
    ) {
        Text(text, color = color.readable(), fontSize = 13.sp, modifier = Modifier.padding(12.dp))
    }
}

@Composable
private fun OwnedOnlyEmpty(plan: SkillPlan) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = CardGlass,
        shape = RoundedCornerShape(8.dp),
        border = CardRim
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("No route uses only your registered Personas", color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            if (plan.unlocks.isEmpty()) {
                Text("Every route needs at least two more Personas or a higher level", color = TextSecondary, fontSize = 13.sp)
            } else {
                Text("Registering one of these unlocks the most routes:", color = TextSecondary, fontSize = 13.sp)
                plan.unlocks.forEach { unlock ->
                    val routes = if (unlock.count == 1) "1 route" else "${number(unlock.count)} routes"
                    Text("${unlock.name}: $routes", color = MissingAmber, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }
            }
        }
    }
}

@Composable
private fun SkillRouteCard(
    position: Int,
    ranked: RankedSkillRoute,
    plan: SkillPlan,
    levels: Map<String, Map<String, Double>>,
    accent: Color,
    onPersonaClick: (String) -> Unit
) {
    val route = ranked.route
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .springy()
            .clickable(onClickLabel = "Open ${plan.targetName}", role = Role.Button) { onPersonaClick(plan.targetName) },
        colors = CardDefaults.cardColors(containerColor = CardGlass),
        shape = RoundedCornerShape(8.dp),
        border = CardRim
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "$position. " + when {
                            ranked.missing.isNotEmpty() -> "Missing: ${ranked.missing.joinToString(", ")}"
                            ranked.needsLevel > 0 -> "All ingredients registered"
                            else -> "You can fuse this now"
                        },
                        color = if (ranked.missing.isEmpty()) ReadyGreen else MissingAmber,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                    if (ranked.needsLevel > 0) {
                        Text("Needs level ${ranked.needsLevel}", color = MissingAmber, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    }
                }
                Text(
                    text = if (route.fusions == 1) "1 fusion" else "${route.fusions} fusions",
                    color = TextSecondary,
                    fontSize = 12.sp
                )
            }
            route.steps.forEachIndexed { index, step ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = Background,
                    shape = RoundedCornerShape(8.dp),
                    border = if (index == route.steps.lastIndex) BorderStroke(1.dp, accent) else null
                ) {
                    Column(modifier = Modifier.padding(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text("Step ${index + 1}: fuse ${step.result}", color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        step.parts.forEach { part ->
                            Text(partText(part, plan.planned, levels, ranked.missing), color = TextSecondary, fontSize = 13.sp)
                        }
                        Text(
                            "${step.result} inherits ${skillsIn(step.passes, plan.planned).joinToString(", ")}",
                            color = TextPrimary,
                            fontSize = 13.sp
                        )
                    }
                }
            }
            Text(
                "Est. cost: ¥ ${number(route.cost)}, highest level: ${route.level}",
                color = TextSecondary,
                fontSize = 12.sp
            )
        }
    }
}

private fun partText(
    part: SkillRoutePart,
    planned: List<String>,
    levels: Map<String, Map<String, Double>>,
    missing: List<String>
): String {
    val notes = skillsIn(part.learns, planned).map { "learns $it, ${learnLevelText(levels[part.name]?.get(it) ?: 0.0)}" } +
        skillsIn(part.carries, planned).map { "carries $it from an earlier step" }
    val detail = if (notes.isEmpty()) "" else " (${notes.joinToString("; ")})"
    val tag = if (part.carries == 0 && part.name in missing) ", not registered" else ""
    return "${part.name}$detail$tag"
}
