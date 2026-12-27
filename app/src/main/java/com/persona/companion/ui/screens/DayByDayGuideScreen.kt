package com.persona.companion.ui.screens

import com.persona.companion.ui.components.springy
import com.persona.companion.ui.components.tapped
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.components.CardRim
import com.persona.companion.ui.components.GlassScaffold
import com.persona.companion.ui.components.GlassTopBar
import com.persona.companion.ui.components.pagePadding
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.DayGuideDay
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.choice
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.notSpoken
import com.persona.companion.ui.theme.*
import com.persona.companion.data.ClassroomAnswerLoader
import com.persona.companion.models.DayGuideMonth
import com.persona.companion.models.Dungeon
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.components.CalendarMarker
import com.persona.companion.ui.components.MonthCalendar
import com.persona.companion.today.TodayUpdates
import com.persona.companion.ui.components.TodayCard
import com.persona.companion.ui.components.TodayPrefsSheet
import com.persona.companion.ui.viewmodels.RequestViewModel
import com.persona.companion.data.SocialLinkLoader
import com.persona.companion.models.EndingGuide
import com.persona.companion.models.LinkRules
import com.persona.companion.models.SocialLink
import com.persona.companion.utils.DayPlanner
import com.persona.companion.utils.DungeonGuide
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.LinkAvailability
import com.persona.companion.utils.LinkForecast
import com.persona.companion.utils.PlannedDay
import com.persona.companion.utils.TodayPlan
import com.persona.companion.utils.TodaySummaryBuilder
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

internal data class DayCategoryStyle(val label: String, val color: Color, val icon: ImageVector)

internal fun categoryStyle(category: String, accent: Color): DayCategoryStyle =
    when (category.lowercase()) {
        "deadline" -> DayCategoryStyle("Deadline", AccentRed, Icons.Default.Warning)
        "exam"     -> DayCategoryStyle("Exams", TagElec, Icons.Default.School)
        "unlock"   -> DayCategoryStyle("Unlock", AccentGreen, Icons.Default.LockOpen)
        "event"    -> DayCategoryStyle("Event", AccentBlue, Icons.Default.CalendarMonth)
        "tip"      -> DayCategoryStyle("Tip", AccentBrass, Icons.Default.Lightbulb)
        "free"     -> DayCategoryStyle("Free Day", TagPhys, Icons.Default.WbSunny)
        else       -> DayCategoryStyle("Story", accent, Icons.AutoMirrored.Filled.MenuBook)
    }

internal val UNMARKED_CATEGORIES = setOf("free", "tip")

private data class GuideContent(
    val months: List<DayGuideMonth>,
    val timeline: List<PlannedDay>,
    val links: List<SocialLink>,
    val linkRules: LinkRules?,
    val dungeons: List<Dungeon>,
    val endings: List<EndingGuide>,
    val romance: List<String>
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DayByDayGuideScreen(
    seriesId: String,
    gameId: String,
    initialDate: String? = null,
    onOpenClassroom: () -> Unit,
    onOpenRequests: () -> Unit,
    onOpenLink: (String) -> Unit,
    onOpenRoute: () -> Unit,
    onOpenDungeon: (String) -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val series = remember(seriesId) { SeriesData.findSeries(seriesId) }
    val accentColor = series?.color ?: Persona3Blue

    val content by produceState<GuideContent?>(initialValue = null, gameId) {
        value = withContext(Dispatchers.IO) {
            val loaded = JsonLoader.loadDayGuides(context, "data/guides/day_guides.json")
                .find { it.gameId.equals(gameId, ignoreCase = true) }
                ?.months.orEmpty()
            val questions = ClassroomAnswerLoader.loadClassroomAnswers(context, gameId)?.questions.orEmpty()
            val crosswords = JsonLoader.loadCrosswords(context, gameId)
            val links = SocialLinkLoader.loadSocialLinks(context, gameId)?.socialLinks.orEmpty()
            GuideContent(
                loaded,
                DayPlanner.buildTimeline(loaded, questions, crosswords, JsonLoader.loadTvQuizzes(context, gameId)),
                links,
                JsonLoader.loadLinkRules(context, gameId),
                JsonLoader.loadDungeons(context, gameId),
                JsonLoader.loadEndings(context, gameId),
                TodayPlan.romanceArcana(SocialLinkLoader.loadRawJson(context, gameId))
            )
        }
    }
    val months = content?.months.orEmpty()
    val timeline = content?.timeline.orEmpty()

    val requestViewModel: RequestViewModel = viewModel()
    val requests by requestViewModel.requests.collectAsState()
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }
    LaunchedEffect(gameId) {
        requestViewModel.loadRequests(gameId, game?.requestPath, game?.aigisRequestPath)
    }

    val userPrefs = remember { UserPreferences(context) }
    val completedTasks by userPrefs.completedDayTasksFlow.collectAsState(initial = userPrefs.getCompletedDayTasks())
    val currentDays by userPrefs.currentDaysFlow.collectAsState(initial = userPrefs.getCurrentDays())
    val linkRanks by userPrefs.socialLinkRanksFlow.collectAsState(initial = userPrefs.getSocialLinkRanks())
    val maxedLinks by userPrefs.maxedSocialLinksFlow.collectAsState(initial = userPrefs.getMaxedSocialLinks())
    val pinnedLinks by userPrefs.pinnedSocialLinksFlow.collectAsState(initial = userPrefs.getPinnedSocialLinks())
    val dungeonSteps by userPrefs.dungeonStepsFlow.collectAsState(initial = userPrefs.getDungeonSteps())
    val spoilers = rememberSpoilerGuard()
    val noSpoilers by userPrefs.noSpoilersModeFlow.collectAsState(initial = userPrefs.isNoSpoilersMode())
    val savedDate = currentDays[gameId]
    // Opened from the Calendar: show that day first
    var viewedDate by rememberSaveable(gameId, initialDate) { mutableStateOf(initialDate) }
    var pickedMonth by rememberSaveable(gameId) { mutableStateOf<String?>(null) }
    var hideCompleted by rememberSaveable(gameId) { mutableStateOf(false) }
    var showList by rememberSaveable(gameId) { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    val viewedIndex = remember(timeline, viewedDate, savedDate) {
        TodaySummaryBuilder.dayIndex(timeline, viewedDate ?: savedDate)
    }
    val viewedDay = timeline.getOrNull(viewedIndex)
    val selectedMonthIndex = months
        .indexOfFirst { it.month == (pickedMonth ?: viewedDay?.month) }
        .coerceAtLeast(0)
    val selectedMonth = months.getOrNull(selectedMonthIndex)

    val rankOf: (String) -> Int = { arcana ->
        val key = userPrefs.getSocialLinkKey(gameId, arcana)
        if (key in maxedLinks) 10 else linkRanks[key] ?: 0
    }
    // Uses the saved day, not the day being viewed.
    val todayOrdinal = savedDate?.let(DayPlanner::ordinal)
    val isAhead = { day: DayGuideDay ->
        val at = DayPlanner.normalizeDate(day.date)?.let(DayPlanner::ordinal)
        noSpoilers && todayOrdinal != null && at != null && at > todayOrdinal
    }
    val spoilerGuard = com.persona.companion.ui.components.rememberSpoilerGuard()
    var todayPrefs by remember(gameId) { mutableStateOf(userPrefs.getTodayPrefs(gameId)) }
    var customizing by rememberSaveable(gameId) { mutableStateOf(false) }
    val protagonist = userPrefs.getP3PProtagonist().name
    val ending = remember(content, todayPrefs, protagonist) { TodayPlan.chosenEnding(content?.endings.orEmpty(), todayPrefs, protagonist) }
    val isPinned: (String) -> Boolean = { arcana -> userPrefs.getSocialLinkKey(gameId, arcana) in pinnedLinks }
    val isWanted = TodayPlan.wanted(todayPrefs, ending, protagonist, isPinned)
    val knownLinks = remember(content, spoilerGuard, linkRanks, maxedLinks) {
        TodaySummaryBuilder.visibleLinks(gameId, content?.links.orEmpty(), spoilerGuard, rankOf)
    }
    val visibleLinks = remember(knownLinks, todayPrefs, ending, pinnedLinks) {
        val shown = TodayPlan.visible(knownLinks.map { it.arcana }, todayPrefs, isPinned, ending, protagonist).toSet()
        knownLinks.filter { it.arcana in shown }
    }
    val statCheck = com.persona.companion.ui.components.rememberStatCheck(gameId)
    val linkOptions = remember(viewedDay, timeline, visibleLinks, linkRanks, maxedLinks, pinnedLinks, statCheck, todayPrefs, ending) {
        viewedDay?.let { day ->
            val starts = content?.linkRules?.startsFor(protagonist).orEmpty()
            LinkAvailability.forDay(gameId, day, timeline, visibleLinks, rankOf, starts, isWanted).map { it.copy(statNeed = statCheck.todayLine(it.arcana, it.rank)) }
        }.orEmpty()
    }
    val irregularLinks = remember(viewedDay, visibleLinks, linkRanks, maxedLinks) {
        viewedDay?.let { LinkAvailability.irregularCount(visibleLinks, it.date, rankOf) } ?: 0
    }

    val forecast = remember(viewedDay, timeline, visibleLinks, linkRanks, maxedLinks, pinnedLinks, todayPrefs, ending) {
        viewedDay?.let { day ->
            val rules = content?.linkRules
            TodayPlan.warnings(
                LinkForecast.forDay(gameId, day.date, timeline, visibleLinks, rankOf, isWanted, TodayPlan.rules(rules, ending), protagonist),
                todayPrefs, rules, ending, protagonist
            )
        }.orEmpty()
    }

    // Planned from your saved day, so days ahead show what the same route has for them
    val routePrefs = remember(gameId) { userPrefs.getRoutePrefs(gameId) }
    val routePlan by rememberRoutePlan(
        gameId, savedDate, timeline, content?.links.orEmpty(), content?.linkRules, linkRanks, maxedLinks, pinnedLinks, routePrefs, todayPrefs, ending
    )
    val visibleNames = remember(knownLinks) {
        knownLinks.associate { l -> l.arcana to listOfNotNull(l.arcana, l.characterName?.takeIf { it != l.arcana }).joinToString(", ") }
    }

    fun viewDay(date: String?) {
        viewedDate = date
        pickedMonth = null
    }

    GlassScaffold(
        topBar = {
            GlassTopBar(
                title = {
                    Column {
                        Text("Day-by-Day Guide", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                        Text(SeriesData.findGame(seriesId, gameId)?.title ?: "", color = TextSecondary, fontSize = 12.sp)
                    }
                },
                onBack = onBack
            )
            if (content != null && months.isNotEmpty()) Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .selectableGroup()
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                months.forEachIndexed { index, month ->
                    val selected = index == selectedMonthIndex
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (selected) accentColor.copy(alpha = 0.2f) else CardGlass,
                        border = BorderStroke(1.dp, if (selected) accentColor else HairlineSoft),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .choice(selected) {
                                pickedMonth = month.month
                                scope.launch { listState.scrollToItem(1) }
                            }
                    ) {
                        Text(
                            text = month.month,
                            color = if (selected) accentColor.readable() else TextSecondary,
                            fontSize = 13.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }
                }
            }
        }
    ) { padding ->
        if (content == null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(color = accentColor)
            }
            return@GlassScaffold
        }
        if (months.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("No calendar guide available for this game yet", color = TextSecondary, fontSize = 15.sp)
            }
            return@GlassScaffold
        }

        Box(Modifier.fillMaxSize()) {
            selectedMonth?.let { month ->
                val dayKeys = remember(gameId, month) {
                    month.days.associateWith { d -> DayPlanner.dayKey(gameId, d.date) }
                }
                val completedInMonth = month.days.count { completedTasks.contains(dayKeys[it]) }
                val totalInMonth = month.days.size.coerceAtLeast(1)
                val grid = remember(gameId, month, timeline) {
                    DayPlanner.monthGrid(gameId, month.month, timeline)
                }
                val listShown = showList || grid.isEmpty()
                val openDay: (String) -> Unit = { date ->
                    viewDay(date)
                    scope.launch { listState.scrollToItem(0) }
                }
                val visibleDays = remember(month, completedTasks, hideCompleted) {
                    if (hideCompleted) month.days.filterNot { completedTasks.contains(dayKeys[it]) }
                    else month.days
                }

                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = pagePadding(top = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    viewedDay?.let { day ->
                        item(key = "today") {
                            val key = DayPlanner.dayKey(gameId, day.date)
                            TodayCard(
                                gameId = gameId,
                                day = day,
                                timeline = timeline,
                                requests = requests,
                                links = linkOptions,
                                forecast = forecast,
                                irregularLinks = irregularLinks,
                                route = routePlan?.visits.orEmpty().filter { it.date == day.date },
                                dungeonDay = day.date in routePlan?.dungeon.orEmpty(),
                                dungeon = remember(content, day.date, dungeonSteps, spoilers) {
                                    DungeonGuide.current(gameId, content?.dungeons.orEmpty().filterNot { spoilers.hidesDungeon(gameId, it) }, day.date, dungeonSteps)
                                },
                                onOpenDungeon = onOpenDungeon,
                                routeName = { visibleNames[it] },
                                onOpenRoute = onOpenRoute,
                                linkWord = if (seriesId == "p5") "Confidant" else "Social Link",
                                weekday = DayPlanner.weekday(gameId, day.date),
                                accentColor = accentColor,
                                isSavedDay = savedDate != null && day.date == savedDate,
                                hasSavedDay = savedDate != null,
                                isCompleted = completedTasks.contains(key),
                                isLastDay = viewedIndex == timeline.lastIndex,
                                hideStoryTitles = noSpoilers,
                                prefs = todayPrefs,
                                ending = ending,
                                endingLinks = TodayPlan.endingLinks(ending, protagonist),
                                rankOf = rankOf,
                                isPinned = isPinned,
                                onCustomize = { customizing = true },
                                onPrevious = timeline.getOrNull(viewedIndex - 1)?.let { { viewDay(it.date) } },
                                onNext = timeline.getOrNull(viewedIndex + 1)?.let { { viewDay(it.date) } },
                                onSetToday = {
                                    userPrefs.setCurrentDay(gameId, day.date)
                                    viewDay(null)
                                },
                                onBackToToday = { viewDay(null) },
                                onEndDay = {
                                    userPrefs.addCompletedDayTask(key)
                                    timeline.getOrNull(viewedIndex + 1)?.let {
                                        userPrefs.setCurrentDay(gameId, it.date)
                                    }
                                    viewDay(null)
                                },
                                onToggleRequest = { request ->
                                    requestViewModel.toggleRequestCompletion(request, !request.isCompleted)
                                },
                                onOpenClassroom = onOpenClassroom,
                                onOpenRequests = onOpenRequests,
                                onOpenLink = onOpenLink
                            )
                        }
                    }

                    // Month overview + progress
                    item {
                        Card(
                            shape = RoundedCornerShape(8.dp),
                            colors = CardDefaults.cardColors(containerColor = CardGlass),
                            border = CardRim,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${month.month} at a glance",
                                        color = accentColor.readable(),
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.asHeading()
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (listShown) {
                                            MonthButton(if (hideCompleted) "Show All" else "Hide Done") {
                                                hideCompleted = !hideCompleted
                                            }
                                        }
                                        if (grid.isNotEmpty()) {
                                            MonthButton(if (showList) "Calendar" else "List") { showList = !showList }
                                        }
                                    }
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = if (month.days.isNotEmpty() && month.days.all { isAhead(it) })
                                        "The overview stays hidden until you reach this month." else month.overview,
                                    color = TextPrimary,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "$completedInMonth / ${month.days.size} Completed",
                                        color = if (completedInMonth == month.days.size && month.days.isNotEmpty()) AccentGreen.readable() else TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.announceChanges()
                                    )
                                    Text(
                                        text = "${(completedInMonth * 100) / totalInMonth}%",
                                        color = TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.notSpoken()
                                    )
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                                LinearProgressIndicator(
                                    progress = { completedInMonth.toFloat() / totalInMonth.toFloat() },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(8.dp)
                                        .notSpoken(),
                                    color = if (completedInMonth == month.days.size) AccentGreen else accentColor,
                                    trackColor = SurfaceRaised
                                )
                            }
                        }
                    }

                    if (!listShown) {
                        item(key = "calendar") {
                            MonthCalendar(
                                month = month.month,
                                cells = grid,
                                accentColor = accentColor,
                                todayDate = savedDate,
                                viewedDate = viewedDay?.date,
                                isCompleted = { completedTasks.contains(DayPlanner.dayKey(gameId, it)) },
                                markerFor = { cell ->
                                    cell.planned?.guide
                                        ?.let { DayPlanner.displayCategory(it) }
                                        ?.takeIf { it !in UNMARKED_CATEGORIES }
                                        ?.let { categoryStyle(it, accentColor) }
                                        ?.let { CalendarMarker(it.label, it.color, it.icon) }
                                },
                                onOpenDay = openDay
                            )
                        }
                    }

                    if (listShown) items(visibleDays) { day ->
                        val key = dayKeys[day] ?: DayPlanner.dayKey(gameId, day.date)
                        DayGuideCard(
                            day = day,
                            accentColor = accentColor,
                            isCompleted = completedTasks.contains(key),
                            isToday = day.date == savedDate,
                            hidden = isAhead(day) && DayPlanner.displayCategory(day) in STORY_CATEGORIES,
                            onOpen = { openDay(day.date) },
                            onToggleComplete = { userPrefs.toggleDayTask(key) }
                        )
                    }

                    item { Spacer(modifier = Modifier.height(16.dp)) }
                }
            }
        }
    }

    val loaded = content
    if (customizing && loaded != null) {
        TodayPrefsSheet(
            linkWord = if (seriesId == "p5") "Confidant" else "Social Link",
            prefs = todayPrefs,
            goals = TodayPlan.plannable(knownLinks).map { it.arcana },
            romance = loaded.romance.filter { it in visibleNames },
            targets = loaded.linkRules?.targets.orEmpty().filter { (it.protagonist == null || it.protagonist == protagonist) && it.arcana in visibleNames },
            endings = TodayPlan.endings(loaded.endings, protagonist),
            nameOf = { visibleNames[it] ?: it },
            hideSpoilers = noSpoilers,
            onSave = { saved ->
                userPrefs.setTodayPrefs(gameId, saved)
                todayPrefs = saved
                customizing = false
                TodayUpdates.refresh(context)
            },
            onDismiss = { customizing = false }
        )
    }
}

@Composable
private fun MonthButton(label: String, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        modifier = Modifier.semantics { role = Role.Button },
        shape = RoundedCornerShape(6.dp),
        color = SurfaceRaised,
        border = BorderStroke(1.dp, HairlineStrong)
    ) {
        Text(
            text = label,
            color = TextPrimary,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
        )
    }
}

/** Days that tell the story. No Spoilers Mode hides them in the list until your day reaches them. */
private val STORY_CATEGORIES = setOf("story", "deadline", "unlock", "event")

@Composable
private fun DayGuideCard(
    day: DayGuideDay,
    accentColor: Color,
    isCompleted: Boolean,
    isToday: Boolean,
    hidden: Boolean,
    onOpen: () -> Unit,
    onToggleComplete: () -> Unit
) {
    val style = categoryStyle(DayPlanner.displayCategory(day), accentColor)

    Card(
        shape = RoundedCornerShape(8.dp),
        colors = CardDefaults.cardColors(containerColor = CardGlass),
        border = BorderStroke(
            1.dp,
            when {
                isToday -> accentColor
                isCompleted -> AccentGreen.copy(alpha = 0.25f)
                else -> HairlineSoft
            }
        ),
        modifier = Modifier
            .fillMaxWidth()
            .alpha(if (isCompleted) 0.82f else 1f)
            .dpadEnter()
            .springy()
            .clickable(onClickLabel = "Open day", role = Role.Button, onClick = onOpen)
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.Top
        ) {
            // Date badge
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = style.color.copy(alpha = 0.14f),
                modifier = Modifier.widthIn(min = 56.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(vertical = 8.dp)
                ) {
                    Icon(
                        imageVector = style.icon,
                        contentDescription = null,
                        tint = style.color,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = day.date,
                        color = style.color.readable(),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = if (hidden) "Hidden until this day" else day.title,
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.SemiBold,
                        textDecoration = if (isCompleted) TextDecoration.LineThrough else TextDecoration.None,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = style.color.copy(alpha = 0.14f)
                    ) {
                        Text(
                            text = style.label,
                            color = style.color.readable(),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                        )
                    }
                }
                if (!hidden) Spacer(modifier = Modifier.height(4.dp))
                if (!hidden) Text(
                    text = day.description,
                    color = TextSecondary,
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )
            }

            IconToggleButton(
                checked = isCompleted,
                onCheckedChange = tapped { onToggleComplete() },
                modifier = Modifier.minimumInteractiveComponentSize().size(40.dp)
            ) {
                Icon(
                    imageVector = if (isCompleted) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
                    contentDescription = "${day.date} done",
                    tint = if (isCompleted) AccentGreen else TextDisabled,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
