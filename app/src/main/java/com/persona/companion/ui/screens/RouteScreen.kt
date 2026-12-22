package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.SeriesData
import com.persona.companion.data.SocialLinkLoader
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.LinkRules
import com.persona.companion.models.SocialLink
import com.persona.companion.ui.components.RouteVisitRow
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.choice
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DayPlanner
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.PlannedDay
import com.persona.companion.utils.RouteLink
import com.persona.companion.utils.RoutePace
import com.persona.companion.utils.RoutePlan
import com.persona.companion.utils.RoutePlanner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private const val DAYS_AHEAD = 14

private class RouteContent(val timeline: List<PlannedDay>, val links: List<SocialLink>, val rules: LinkRules?)

/** A plan, worked out off the main thread again whenever the day, ranks, pins or options change. */
@Composable
fun rememberRoutePlan(
    gameId: String,
    from: String?,
    timeline: List<PlannedDay>,
    links: List<SocialLink>,
    rules: LinkRules?,
    ranks: Map<String, Int>,
    maxed: Set<String>,
    pinned: Set<String>,
    prefs: UserPreferences.RoutePrefs
): State<RoutePlan?> {
    val userPrefs = UserPreferences(LocalContext.current)
    return produceState<RoutePlan?>(null, gameId, from, timeline, links, ranks, maxed, pinned, prefs) {
        value = if (from == null || timeline.isEmpty()) null else withContext(Dispatchers.Default) {
            fun key(arcana: String) = userPrefs.getSocialLinkKey(gameId, arcana)
            RoutePlanner.plan(
                gameId, from, timeline, links,
                rankOf = { if (key(it) in maxed) 10 else ranks[key(it)] ?: 0 },
                rules = rules, protagonist = userPrefs.getP3PProtagonist().name,
                isPinned = { key(it) in pinned }, skip = prefs.skip.toSet(),
                pace = RoutePace.entries.find { it.key == prefs.pace } ?: RoutePace.BEST,
                dungeonDays = prefs.dungeonDays
            )
        }
    }
}

/**
 * Who to see each day and evening so as many links as possible finish in time.
 * docs/route-planner.js has the web version.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RouteScreen(
    seriesId: String,
    gameId: String,
    onOpenDay: (String) -> Unit,
    onOpenLink: (String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona3Blue
    val userPrefs = remember { UserPreferences(context) }
    val currentDays by userPrefs.currentDaysFlow.collectAsState(initial = userPrefs.getCurrentDays())
    val ranks by userPrefs.socialLinkRanksFlow.collectAsState(initial = userPrefs.getSocialLinkRanks())
    val maxed by userPrefs.maxedSocialLinksFlow.collectAsState(initial = userPrefs.getMaxedSocialLinks())
    val pinned by userPrefs.pinnedSocialLinksFlow.collectAsState(initial = userPrefs.getPinnedSocialLinks())
    val noSpoilers by userPrefs.noSpoilersModeFlow.collectAsState(initial = userPrefs.isNoSpoilersMode())
    val guard = rememberSpoilerGuard()
    var prefs by remember(gameId) { mutableStateOf(userPrefs.getRoutePrefs(gameId)) }
    var everyDay by rememberSaveable(gameId) { mutableStateOf(false) }
    val word = if (seriesId == "p5") "confidant" else "social link"

    val content by produceState<RouteContent?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            val months = JsonLoader.loadDayGuides(context, "data/guides/day_guides.json")
                .find { it.gameId.equals(gameId, ignoreCase = true) }?.months.orEmpty()
            RouteContent(
                DayPlanner.buildTimeline(months, com.persona.companion.data.ClassroomAnswerLoader.loadClassroomAnswers(context, gameId)?.questions.orEmpty(), emptyList()),
                SocialLinkLoader.loadSocialLinks(context, gameId)?.socialLinks.orEmpty(),
                JsonLoader.loadLinkRules(context, gameId)
            )
        }
    }
    val savedDate = currentDays[gameId]
    val from = savedDate ?: content?.timeline?.firstOrNull()?.date
    val plan by rememberRoutePlan(gameId, from, content?.timeline.orEmpty(), content?.links.orEmpty(), content?.rules, ranks, maxed, pinned, prefs)

    fun update(change: UserPreferences.RoutePrefs) {
        userPrefs.setRoutePrefs(gameId, change)
        prefs = change
    }
    val linkByArcana = remember(content) { content?.links.orEmpty().associateBy { it.arcana } }
    /** Null when No Spoilers Mode still hides this link. It keeps its place in the plan, so the timing holds. */
    fun nameOf(arcana: String): String? {
        val who = linkByArcana[arcana]?.characterName
        val key = userPrefs.getSocialLinkKey(gameId, arcana)
        if (key !in ranks && key !in maxed && guard.hidesLink(gameId, arcana, who)) return null
        return listOfNotNull(arcana, who?.takeIf { it != arcana }).joinToString(", ")
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Route", color = TextPrimary, modifier = Modifier.asHeading()) },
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
        val p = plan
        if (c != null && c.timeline.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(padding).padding(24.dp), contentAlignment = Alignment.Center) {
                Text("No route can be planned for this game yet.", color = TextSecondary)
            }
            return@Scaffold
        }
        if (c == null || p == null || from == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = accent)
            }
            return@Scaffold
        }

        val start = DayPlanner.ordinal(from) ?: 0
        val visitsByDate = remember(p) { p.visits.groupBy { it.date } }
        val openByDate = remember(p) { p.open.groupBy { it.date } }
        val shownDays = remember(p, everyDay, start) {
            c.timeline.filter { d ->
                val at = DayPlanner.ordinal(d.date) ?: return@filter false
                d.guide != null && at >= start && (everyDay || at < start + DAYS_AHEAD) &&
                    (d.date in visitsByDate || d.date in p.dungeon || d.date in openByDate)
            }
        }
        val finishes = remember(p) { p.links.sortedBy { l -> l.finish?.let { DayPlanner.ordinal(it) } ?: -1 } }

        LazyColumn(
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "summary") {
                val done = p.links.count { it.finish != null }
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    border = BorderStroke(1.dp, accent.copy(alpha = 0.35f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            if (savedDate != null) "Route from your day, $savedDate" else "Route for the whole game",
                            color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()
                        )
                        Text(
                            when {
                                p.links.isEmpty() -> "Nothing left to plan. Every $word you kept is finished."
                                done == p.links.size -> "All $done ${word}s left can finish in time."
                                else -> "$done of ${p.links.size} ${word}s can finish in time."
                            },
                            color = TextPrimary, fontSize = 13.sp
                        )
                        Text(
                            "${p.openDaytimes} daytimes and ${p.openEvenings} evenings stay free for stats, jobs, requests and dungeons.",
                            color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp
                        )
                        if (savedDate == null) {
                            Text(
                                "Set your current day in Today, and your ranks in the links, to plan from where you are.",
                                color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp
                            )
                        }
                        Choices("Ranks", listOf("best" to "Every visit", "casual" to "Some take two"), prefs.pace, accent) { update(prefs.copy(pace = it)) }
                        Choices("Dungeon days a month", RoutePlanner.DUNGEON_DAYS.map { it to "$it" }, prefs.dungeonDays, accent) { update(prefs.copy(dungeonDays = it)) }
                        Text(
                            "A suggestion from schedules and deadlines. It can't see the weather or your social stats, so check anything a rank asks for.",
                            color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp
                        )
                    }
                }
            }

            item(key = "days") {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(if (everyDay) "Every day" else "Next two weeks", color = TextPrimary, fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f).asHeading())
                    TextButton(onClick = { everyDay = !everyDay }) { Text(if (everyDay) "Two weeks" else "Every day", color = accent.readable()) }
                }
            }
            if (shownDays.isEmpty()) {
                item(key = "none") { Text("No free time in this stretch.", color = TextSecondary, fontSize = 13.sp) }
            }
            items(shownDays, key = { "day-${it.date}" }) { day ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(
                        onClick = { onOpenDay(day.date) },
                        contentPadding = PaddingValues(4.dp),
                        modifier = Modifier.width(56.dp).semantics { contentDescription = "Open ${day.date}" }
                    ) {
                        Column {
                            Text(day.date, color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            DayPlanner.weekday(gameId, day.date)?.let {
                                Text(it.name.take(3).lowercase().replaceFirstChar(Char::uppercase), color = TextSecondary, fontSize = 12.sp)
                            }
                        }
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        visitsByDate[day.date].orEmpty().forEach { RouteVisitRow(it, nameOf(it.arcana), showNote = !noSpoilers, onOpenLink) }
                        if (day.date in p.dungeon) Hint(if (seriesId == "p3") "Evening kept for Tartarus" else "Kept for the dungeon")
                        openByDate[day.date]?.let { open ->
                            val time = if (open.size == 2) "Free all day" else if (open[0].evening) "Evening free" else "Daytime free"
                            Hint("$time for stats, jobs or requests")
                        }
                    }
                }
            }

            item(key = "finish") {
                Text("When each one finishes", color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(top = 8.dp).asHeading())
            }
            items(finishes, key = { "link-${it.arcana}" }) { link ->
                val name = nameOf(link.arcana)
                FinishRow(name ?: "Hidden link", finishText(link), late = link.finish == null, action = "Leave out".takeIf { name != null }) {
                    update(prefs.copy(skip = (prefs.skip + link.arcana).distinct()))
                }
            }
            items(prefs.skip.distinct().filter { it in linkByArcana }, key = { "skip-$it" }) { arcana ->
                FinishRow(nameOf(arcana) ?: "Hidden link", "Left out", late = false, action = "Put back") {
                    update(prefs.copy(skip = prefs.skip.filter { it != arcana }))
                }
            }
            val story = p.noTime.mapNotNull { nameOf(it) }
            if (story.isNotEmpty()) {
                item(key = "story") { Hint("Not planned, because they follow the story or their own quest: ${story.joinToString("; ")}.") }
            }
        }
    }
}

private fun finishText(link: RouteLink) =
    if (link.finish != null) "Rank ${link.goal} by ${link.finish}" else "Reaches rank ${link.reaches} of ${link.goal} before ${link.by}"

@Composable
private fun Hint(text: String) = Text(text, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp, modifier = Modifier.padding(vertical = 4.dp))

@Composable
private fun FinishRow(name: String, detail: String, late: Boolean, action: String?, onAction: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.weight(1f)) {
            Text(name, color = TextPrimary, fontSize = 14.sp)
            Text(detail, color = if (late) AccentBrass else TextSecondary, fontSize = 12.sp)
        }
        if (action != null) {
            TextButton(onClick = onAction, modifier = Modifier.semantics { contentDescription = "$action $name" }) {
                Text(action, color = TextSecondary, fontSize = 12.sp)
            }
        }
    }
}

@Composable
private fun <T> Choices(label: String, options: List<Pair<T, String>>, selected: T, accent: Color, onPick: (T) -> Unit) {
    Column {
        Text(label, color = TextSecondary, fontSize = 12.sp)
        Row(Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            options.forEach { (value, text) ->
                val on = value == selected
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = if (on) accent.copy(alpha = 0.2f) else SurfaceRaised,
                    border = BorderStroke(1.dp, if (on) accent else HairlineSoft),
                    modifier = Modifier.minimumInteractiveComponentSize().choice(on) { onPick(value) }
                ) {
                    Text(text, color = if (on) accent.readable() else TextSecondary, fontSize = 13.sp,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
        }
    }
}
