package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items as rowItems
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.ui.components.CalendarMarker
import com.persona.companion.ui.components.MonthCalendar
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.theme.*
import com.persona.companion.data.ClassroomAnswerLoader
import com.persona.companion.utils.DayPlanner
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.PlannedDay
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private class CalendarContent(val months: List<String>, val timeline: List<PlannedDay>)

/**
 * The whole game on one screen: every month's calendar, filters for deadlines, exams and
 * the rest, and what is left from your current day. Tapping a day opens it in Today.
 * The Route tab plans the links for the days ahead; [startOnRoute] opens it first.
 * docs/planner.js has the web version.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GameCalendarScreen(
    seriesId: String,
    gameId: String,
    startOnRoute: Boolean,
    onOpenDay: (String) -> Unit,
    onOpenLink: (String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona3Blue
    val userPrefs = remember { UserPreferences(context) }
    val currentDays by userPrefs.currentDaysFlow.collectAsState(initial = userPrefs.getCurrentDays())
    val completed by userPrefs.completedDayTasksFlow.collectAsState(initial = userPrefs.getCompletedDayTasks())
    val noSpoilers by userPrefs.noSpoilersModeFlow.collectAsState(initial = userPrefs.isNoSpoilersMode())
    val savedDate = currentDays[gameId]
    var filter by rememberSaveable(gameId) { mutableStateOf("all") }
    val hasRoute = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId)?.socialLinkPath != null }
    var tab by rememberSaveable(gameId) { mutableIntStateOf(if (startOnRoute && hasRoute) 1 else 0) }

    val content by produceState<CalendarContent?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            val months = JsonLoader.loadDayGuides(context, "data/guides/day_guides.json")
                .find { it.gameId.equals(gameId, ignoreCase = true) }?.months.orEmpty()
            val timeline = DayPlanner.buildTimeline(
                months,
                ClassroomAnswerLoader.loadClassroomAnswers(context, gameId)?.questions.orEmpty(),
                JsonLoader.loadCrosswords(context, gameId),
                JsonLoader.loadTvQuizzes(context, gameId)
            )
            CalendarContent(months.map { it.month }, timeline)
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            Column {
                TopAppBar(
                    title = { Text("Calendar", color = TextPrimary, modifier = Modifier.asHeading()) },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
                )
                if (hasRoute) TabRow(selectedTabIndex = tab, containerColor = Surface, contentColor = accent.readable()) {
                    listOf("Months", "Route").forEachIndexed { i, label ->
                        Tab(selected = tab == i, onClick = { tab = i }, text = { Text(label, fontWeight = FontWeight.SemiBold) })
                    }
                }
            }
        }
    ) { padding ->
        if (tab == 1) {
            RouteTab(seriesId, gameId, Modifier.padding(padding), onOpenDay, onOpenLink)
            return@Scaffold
        }
        val c = content
        if (c == null) {
            Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = accent)
            }
            return@Scaffold
        }
        if (c.months.isEmpty()) {
            Box(Modifier.fillMaxSize().padding(padding).padding(24.dp), contentAlignment = Alignment.Center) {
                Text("No day guide for this game yet.", color = TextSecondary)
            }
            return@Scaffold
        }

        val summary = remember(c, savedDate) { DayPlanner.calendarSummary(c.timeline, savedDate) }
        val upcoming = remember(c, savedDate) {
            DayPlanner.upcoming(c.timeline, savedDate ?: c.timeline.firstOrNull()?.date.orEmpty())
        }
        val grids = remember(c) { c.months.map { it to DayPlanner.monthGrid(gameId, it, c.timeline) } }
            .filter { it.second.isNotEmpty() }
        val gridState = rememberLazyGridState()
        // Open on the month of your current day: two header rows come first
        LaunchedEffect(c, savedDate) {
            val month = savedDate?.let { DayPlanner.monthName(it) } ?: return@LaunchedEffect
            val index = grids.indexOfFirst { it.first == month }
            if (index > 0) gridState.scrollToItem(index + 2)
        }

        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 340.dp),
            state = gridState,
            modifier = Modifier.fillMaxSize().padding(padding),
            contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "summary", span = { GridItemSpan(maxLineSpan) }) {
                SummaryCard(savedDate, summary, upcoming.map { e ->
                    "${if (noSpoilers && e.category == "deadline") "Story deadline" else e.title}: ${e.date}, " + if (e.daysAway == 1) "tomorrow" else "in ${e.daysAway} days"
                }, accent)
            }
            item(key = "filters", span = { GridItemSpan(maxLineSpan) }) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    rowItems(DayPlanner.CALENDAR_FILTERS) { f ->
                        FilterChip(
                            selected = filter == f,
                            onClick = { filter = f },
                            label = { Text(DayPlanner.CALENDAR_FILTER_LABELS.getValue(f)) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = accent.copy(alpha = 0.25f),
                                selectedLabelColor = TextPrimary,
                                labelColor = TextSecondary
                            )
                        )
                    }
                }
            }
            items(grids, key = { it.first }) { (month, cells) ->
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    val count = if (filter == "all") null else cells.count { it != null && DayPlanner.matchesFilter(it, filter) }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(month, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f).asHeading())
                        if (count != null) {
                            Text(if (count == 1) "1 day" else "$count days", color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                    MonthCalendar(
                        month = month,
                        cells = cells,
                        accentColor = accent,
                        todayDate = savedDate,
                        viewedDate = null,
                        isCompleted = { completed.contains(DayPlanner.dayKey(gameId, it)) },
                        markerFor = { cell ->
                            val guide = cell.planned?.guide
                            val category = guide?.let { DayPlanner.displayCategory(it) }
                            if (category == null || filter == "answers" || !DayPlanner.matchesFilter(cell, filter)) null
                            else category.takeIf { filter != "all" || it !in UNMARKED_CATEGORIES }
                                ?.let { categoryStyle(it, accent) }
                                ?.let { CalendarMarker(it.label, it.color, it.icon) }
                        },
                        onOpenDay = onOpenDay,
                        isDimmed = { cell -> filter != "all" && !DayPlanner.matchesFilter(cell, filter) }
                    )
                }
            }
        }
    }
}

@Composable
private fun SummaryCard(
    savedDate: String?,
    summary: com.persona.companion.utils.CalendarSummary,
    upcoming: List<String>,
    accent: androidx.compose.ui.graphics.Color
) {
    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, accent.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                if (savedDate != null) "From your day, $savedDate" else "The whole game",
                color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()
            )
            Text(
                "${summary.daysLeft} days left · ${summary.freeDays} with free time · " +
                    "${summary.deadlines} deadline${if (summary.deadlines == 1) "" else "s"} · ${summary.examDays} exam days",
                color = TextSecondary, fontSize = 13.sp
            )
            upcoming.forEach { Text(it, color = accent.readable(), fontSize = 13.sp, fontWeight = FontWeight.Medium) }
            if (savedDate == null) {
                Text("Set your current day in Today to count from it.", color = TextSecondary, fontSize = 12.sp)
            }
        }
    }
}
