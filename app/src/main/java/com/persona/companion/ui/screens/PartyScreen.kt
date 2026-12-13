package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.SeriesData
import com.persona.companion.fusion.BossCounterPlanner
import com.persona.companion.fusion.BossFight
import com.persona.companion.fusion.FightMember
import com.persona.companion.fusion.PartyFightPlan
import com.persona.companion.fusion.PartyPlanner
import com.persona.companion.models.BossGuideItem
import com.persona.companion.fusion.SkillInfo
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.models.Teammate
import com.persona.companion.models.TeammateGuide
import com.persona.companion.models.TeammateSkill
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private class PartyContent(val guide: TeammateGuide?, val skills: Map<String, SkillInfo>, val bosses: List<BossGuideItem>)

/**
 * Party members: their Personas, the skills they learn, a suggested 8-skill set and what
 * makes them stronger. Members who join later stay hidden in No Spoilers Mode.
 * docs/app.js has the web version.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PartyScreen(seriesId: String, gameId: String, onBack: () -> Unit) {
    val context = LocalContext.current
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona3Blue
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }
    val guard = rememberSpoilerGuard()

    val content by produceState<PartyContent?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            val skills = game?.skillPath?.let { path ->
                runCatching {
                    SkillRouteRanker.parseSkillInfo(context.assets.open(path).bufferedReader().use { it.readText() })
                }.getOrNull()
            }.orEmpty()
            val bosses = runCatching {
                JsonLoader.loadBossGuides(context, "data/guides/boss_guides.json").firstOrNull { it.gameId == gameId }?.bosses
            }.getOrNull().orEmpty()
            PartyContent(JsonLoader.loadTeammates(context)[gameId], skills, bosses)
        }
    }

    // -1 is the final build; otherwise the boss guide entry the party is built for
    var fightIndex by rememberSaveable(gameId) { mutableIntStateOf(-1) }
    var fightLevel by rememberSaveable(gameId, fightIndex) { mutableIntStateOf(0) }
    var picking by remember { mutableStateOf(false) }
    val enemies by produceState<List<com.persona.companion.models.Enemy>?>(null, gameId, fightIndex >= 0) {
        if (fightIndex < 0 || value != null) return@produceState
        value = withContext(Dispatchers.IO) {
            game?.enemyPath?.let { runCatching { JsonLoader.loadEnemies(context, it) }.getOrNull() }.orEmpty()
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text(if (seriesId == "p5") "Phantom Thieves" else "Party", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        val c = content
        if (c == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = accent)
            }
            return@Scaffold
        }
        val members = c.guide?.members.orEmpty()
        val shown = remember(members, guard) { members.filterNot { guard.hidesTeammate(gameId, it) } }
        val hidden = members.size - shown.size
        val pickable = remember(c.bosses, guard) {
            c.bosses.withIndex().filterNot { guard.hidesBossGuide(gameId, it.value.name) }
        }
        val boss = c.bosses.getOrNull(fightIndex)?.takeIf { b -> pickable.any { it.value === b } }
        val skillEl = remember(c.skills) { c.skills.mapValues { it.value.element } }
        val fight = remember(boss, enemies, skillEl) {
            val list = enemies
            if (boss == null || list == null) null else {
                val enemy = BossCounterPlanner.matchEnemy(boss.name, list)
                BossCounterPlanner.fight(gameId, boss.weaknesses, boss.strategy + " " + boss.buildPrep, enemy, skillEl)
            }
        }
        val plan = remember(boss, fight, fightLevel, c.guide) {
            if (boss == null || fight == null) null
            else PartyPlanner.plan(gameId, c.guide, boss, fight, skillEl, if (fightLevel > 0) fightLevel else boss.level.takeIf { it > 0 } ?: 99, c.bosses)
        }

        if (picking) {
            FightPickerDialog(
                bosses = pickable,
                selected = fightIndex,
                accent = accent,
                onPick = { fightIndex = it; picking = false },
                onDismiss = { picking = false }
            )
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (members.isEmpty()) {
                item { Text("No party guide for this game yet.", color = TextSecondary) }
            }
            if (members.isNotEmpty() && pickable.isNotEmpty()) {
                item(key = "pick") {
                    PartyCard(accent) {
                        Text("Build the party for", color = accent.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                        OutlinedButton(
                            onClick = { picking = true },
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                            border = BorderStroke(1.dp, accent.copy(alpha = 0.5f))
                        ) {
                            Text(
                                boss?.let { "${it.name}  ·  Lv ${it.level}" } ?: "Final build (end of the game)",
                                color = TextPrimary, modifier = Modifier.weight(1f), maxLines = 2
                            )
                            Icon(Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
                        }
                        Text("Pick a boss to see who to bring and the skills each teammate has by then.",
                            color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(top = 6.dp))
                    }
                }
            }
            if (boss != null) {
                if (plan == null || fight == null) {
                    item(key = "fight-loading") {
                        Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = accent) }
                    }
                } else {
                    fightItems(plan, fight, boss, members, skillEl, accent, guard.let { g -> { m: Teammate -> g.hidesTeammate(gameId, m) } }) { fightLevel = it }
                }
                return@LazyColumn
            }
            val boosts = c.guide?.boosts.orEmpty()
            if (boosts.isNotEmpty() || !c.guide?.notes.isNullOrBlank()) {
                item(key = "boosts") {
                    PartyCard(accent) {
                        Text("Making the party stronger", color = TextPrimary, fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                        boosts.forEach { b ->
                            Column(Modifier.padding(top = 6.dp)) {
                                Text(b.name, color = accent.readable(), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                b.effect?.let { Text(it, color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp) }
                                b.how?.let { Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp) }
                            }
                        }
                        c.guide?.notes?.takeIf { it.isNotBlank() }?.let {
                            Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(top = 6.dp))
                        }
                    }
                }
            }
            items(shown, key = { it.name }) { member -> MemberCard(member, c.skills, accent) }
            if (hidden > 0) {
                item(key = "hidden") {
                    Text(
                        "$hidden more join${if (hidden == 1) "s" else ""} later. No Spoilers Mode hides them until your saved day gets there.",
                        color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun PartyCard(accent: Color, content: @Composable ColumnScope.() -> Unit) {
    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp), content = content)
    }
}

private fun learnText(skill: TeammateSkill?): String {
    val level = skill?.level
    return when {
        skill == null -> ""
        !skill.how.isNullOrBlank() && skill.how != "level" -> if (level != null && level >= 1) "Lv ${level.toInt()} · ${skill.how}" else skill.how
        level == null || level < 1 -> "Innate"
        else -> "Lv ${level.toInt()}"
    }
}

@Composable
private fun MemberCard(member: Teammate, skills: Map<String, SkillInfo>, accent: Color) {
    var open by rememberSaveable(member.name) { mutableStateOf(false) }
    var allSkills by rememberSaveable(member.name + "-all") { mutableStateOf(false) }
    val learnset = member.skills.orEmpty().associateBy { it.name }
    PartyCard(accent) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button, onClickLabel = if (open) "Hide build" else "Show build") { open = !open }
                .semantics { stateDescription = if (open) "Expanded" else "Collapsed" }
        ) {
            Column(Modifier.weight(1f)) {
                Text(member.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                member.role?.let { Text(it, color = TextSecondary, fontSize = 13.sp) }
                val weak = member.weak.orEmpty()
                val resists = member.resists.orEmpty()
                if (weak.isNotEmpty() || resists.isNotEmpty()) {
                    Text(
                        listOfNotNull(
                            weak.takeIf { it.isNotEmpty() }?.let { "Weak: ${it.joinToString(", ")}" },
                            resists.takeIf { it.isNotEmpty() }?.let { "Resists: ${it.joinToString(", ")}" }
                        ).joinToString("  ·  "),
                        color = TextSecondary, fontSize = 12.sp
                    )
                }
            }
            Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
        }
        if (open) {
            val personas = member.personas.orEmpty()
            if (personas.isNotEmpty()) {
                SectionLabel("Personas", accent)
                personas.forEach { p ->
                    Text(p.name + (p.how?.takeIf { it.isNotBlank() }?.let { "  ·  $it" } ?: ""),
                        color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp)
                }
            }
            member.build?.let { build ->
                val keep = build.keep.orEmpty()
                if (keep.isNotEmpty()) {
                    SectionLabel("Suggested ${keep.size} skills", accent)
                    keep.forEachIndexed { i, name ->
                        SkillLine(i + 1, name, skills[name]?.element, learnText(learnset[name]))
                    }
                }
                build.why?.takeIf { it.isNotBlank() }?.let { Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(top = 4.dp)) }
                build.forget?.takeIf { it.isNotEmpty() }?.let {
                    SectionLabel("Forget when asked", accent)
                    Text(it.joinToString(", "), color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp)
                }
            }
            member.tips?.takeIf { it.isNotEmpty() }?.let { tips ->
                SectionLabel("Tips", accent)
                tips.forEach { Text("• $it", color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp) }
            }
            member.notes?.takeIf { it.isNotBlank() }?.let { Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(top = 6.dp)) }
            val all = member.skills.orEmpty()
            if (all.isNotEmpty()) {
                TextButton(onClick = { allSkills = !allSkills }, contentPadding = PaddingValues(0.dp)) {
                    Text(if (allSkills) "Hide all skills" else "All ${all.size} skills it learns", color = accent.readable())
                }
                if (allSkills) all.forEach { s -> SkillLine(null, s.name, skills[s.name]?.element, learnText(s)) }
            }
        }
    }
}

@Composable
private fun SectionLabel(text: String, accent: Color) {
    Text(text, color = accent.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(top = 10.dp, bottom = 2.dp).asHeading())
}

@Composable
private fun SkillLine(index: Int?, name: String, element: String?, learn: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.Top) {
        if (index != null) Text("$index", color = TextSecondary, fontSize = 12.sp, modifier = Modifier.width(18.dp))
        Text(
            name + (element?.takeIf { it.isNotBlank() }?.let { "  ·  $it" } ?: ""),
            color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium, modifier = Modifier.weight(1f)
        )
        if (learn.isNotBlank()) Text(learn, color = TextSecondary, fontSize = 12.sp, modifier = Modifier.padding(start = 8.dp).widthIn(max = 160.dp))
    }
}

/** The fight view: the boss, who to bring, and each teammate's skills for it. */
private fun androidx.compose.foundation.lazy.LazyListScope.fightItems(
    plan: PartyFightPlan,
    fight: BossFight,
    boss: BossGuideItem,
    members: List<Teammate>,
    skillEl: Map<String, String>,
    accent: Color,
    hides: (Teammate) -> Boolean,
    onLevel: (Int) -> Unit
) {
    val byName = members.associateBy { it.name }
    val visible = plan.members.filter { m -> byName[m.name]?.let(hides) != true }
    val shown = visible.filter { it.available }
    val away = visible.filterNot { it.available }.map { it.name.substringBefore(' ') }
    val order = plan.bring.mapNotNull { n -> shown.firstOrNull { it.name == n } } + shown.filter { it.name !in plan.bring }
    item(key = "fight-boss") {
        PartyCard(accent) {
            Text(boss.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Text("Level ${plan.cap}", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Medium, modifier = Modifier.weight(1f))
                IconButton(onClick = { onLevel((plan.cap - 1).coerceAtLeast(1)) }) {
                    Icon(Icons.Default.Remove, contentDescription = "Lower level", tint = accent.readable())
                }
                IconButton(onClick = { onLevel((plan.cap + 1).coerceAtMost(99)) }) {
                    Icon(Icons.Default.Add, contentDescription = "Raise level", tint = accent.readable())
                }
            }
            FightLine("Hit", fight.weaknesses.joinToString(", ").ifEmpty { "No known weakness. Use your strongest attacks." }, AccentGreen)
            if (fight.attacks.isNotEmpty()) FightLine("Guard against", fight.attacks.joinToString(", "), Color(0xFFFFB74D))
            if (plan.solo) {
                Text("You fight this one alone.", color = TextSecondary, fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp))
            } else {
                FightLine("Bring", plan.bring.joinToString(", ") { it.substringBefore(' ') }.ifEmpty { "Anyone who has joined." }, accent)
            }
            when {
                plan.estimated -> "This fight has no set date, so the party is based on its level."
                !plan.solo && !plan.dated -> "Optional fight: everyone who can still join is listed."
                else -> null
            }?.let { Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(top = 4.dp)) }
        }
    }
    if (plan.solo) return
    items(order, key = { "fight-" + it.name }) { m -> FightMemberCard(m, m.name in plan.bring, plan.cap, skillEl, accent) }
    if (away.isNotEmpty()) {
        item(key = "fight-away") {
            Text("Not in the party for this fight: ${away.joinToString(", ")}.", color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
        }
    }
}

@Composable
private fun FightLine(label: String, value: String, color: Color) {
    Row(Modifier.fillMaxWidth().padding(top = 2.dp).semantics(mergeDescendants = true) {}) {
        Text("$label: ", color = color.readable(), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        Text(value, color = TextPrimary, fontSize = 13.sp)
    }
}

@Composable
private fun FightMemberCard(m: FightMember, bring: Boolean, cap: Int, skillEl: Map<String, String>, accent: Color) {
    var open by rememberSaveable(m.name, "fight") { mutableStateOf(bring) }
    PartyCard(accent) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button, onClickLabel = if (open) "Hide skills" else "Show skills") { open = !open }
                .semantics { stateDescription = if (open) "Expanded" else "Collapsed" }
        ) {
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(m.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                    val badge = if (bring) "Bring" else if (m.navigator) "Navigator" else null
                    if (badge != null) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = if (bring) accent else Color.Transparent,
                            border = if (bring) null else BorderStroke(1.dp, TextSecondary),
                            modifier = Modifier.padding(start = 8.dp)
                        ) {
                            Text(badge, color = if (bring) Color(0xFF111111) else TextSecondary, fontSize = 11.sp,
                                fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 8.dp, vertical = 1.dp))
                        }
                    }
                }
                val reasons = listOfNotNull(
                    m.hits.takeIf { it.isNotEmpty() }?.let { "hits ${it.joinToString(", ")}" },
                    m.guards.takeIf { it.isNotEmpty() }?.let { "guards ${it.joinToString(", ")}" },
                    m.weakTo.takeIf { it.isNotEmpty() }?.let { "weak to ${it.joinToString(", ")}" }
                )
                if (reasons.isNotEmpty()) Text(reasons.joinToString("  ·  "), color = TextSecondary, fontSize = 12.sp)
            }
            Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
        }
        if (open) {
            SectionLabel(if (m.navigator) "Abilities by then" else "Skills for this fight at Lv $cap", accent)
            if (m.skills.isEmpty()) Text("No skills by this level.", color = TextSecondary, fontSize = 12.sp)
            m.skills.forEachIndexed { i, s ->
                val learn = s.level?.takeIf { it >= 1 }?.let { "Lv ${it.toInt()}" } ?: "Innate"
                SkillLine(i + 1, s.name + if (s.why == "weak") "  (hits weakness)" else "", skillEl[s.name], learn)
            }
            if (m.avoid.isNotEmpty()) {
                SectionLabel("Don't use here", AccentRed)
                Text(m.avoid.joinToString(", ") { "${it.name} (it ${it.label} ${it.element})" }, color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp)
            }
        }
    }
}

@Composable
private fun FightPickerDialog(
    bosses: List<IndexedValue<BossGuideItem>>,
    selected: Int,
    accent: Color,
    onPick: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    val groups = remember(bosses) { bosses.groupBy { PartyPlanner.dungeonOf(it.value.location) }.entries.toList() }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = SurfaceCard,
        title = { Text("Build the party for", color = TextPrimary) },
        text = {
            LazyColumn(Modifier.heightIn(max = 480.dp)) {
                item(key = "final") { PickRow("Final build (end of the game)", selected < 0, accent) { onPick(-1) } }
                groups.forEach { (dungeon, list) ->
                    item(key = "h-$dungeon") {
                        Text(dungeon, color = accent.readable(), fontSize = 12.sp, fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(top = 12.dp, bottom = 2.dp).asHeading())
                    }
                    items(list, key = { "b-${it.index}" }) { b ->
                        PickRow("${b.value.name}  ·  Lv ${b.value.level}", b.index == selected, accent) { onPick(b.index) }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Close", color = accent.readable()) } }
    )
}

@Composable
private fun PickRow(label: String, selected: Boolean, accent: Color, onClick: () -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.RadioButton, onClick = onClick)
            .padding(vertical = 8.dp)
    ) {
        RadioButton(selected = selected, onClick = null, colors = RadioButtonDefaults.colors(selectedColor = accent))
        Text(label, color = TextPrimary, fontSize = 14.sp, modifier = Modifier.padding(start = 8.dp))
    }
}
