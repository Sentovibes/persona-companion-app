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

private class PartyContent(val guide: TeammateGuide?, val skills: Map<String, SkillInfo>)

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
            PartyContent(JsonLoader.loadTeammates(context)[gameId], skills)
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

        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (members.isEmpty()) {
                item { Text("No party guide for this game yet.", color = TextSecondary) }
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
