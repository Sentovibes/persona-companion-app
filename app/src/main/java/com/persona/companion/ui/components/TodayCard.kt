package com.persona.companion.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.models.EndingGuide
import com.persona.companion.models.EndingLink
import com.persona.companion.models.QuestionType
import com.persona.companion.models.RequestEntity
import com.persona.companion.models.TodayPrefs
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DayPlanner
import com.persona.companion.utils.DaySlots
import com.persona.companion.utils.ForecastStatus
import com.persona.companion.utils.LinkForecastItem
import com.persona.companion.utils.LinkGroup
import com.persona.companion.utils.LinkOption
import com.persona.companion.utils.PlannedDay
import com.persona.companion.utils.DungeonGuide
import com.persona.companion.utils.RouteVisit
import com.persona.companion.utils.TodayPlan
import java.time.DayOfWeek

private const val MAX_FORECAST = 5
private const val MAX_REQUESTS = 4
private const val DUE_SOON_DAYS = 7
private const val MAX_STEPS = 3

@Composable
fun TodayCard(
    gameId: String,
    day: PlannedDay,
    timeline: List<PlannedDay>,
    requests: List<RequestEntity>,
    links: List<LinkOption>,
    forecast: List<LinkForecastItem>,
    irregularLinks: Int,
    route: List<RouteVisit>,
    dungeonDay: Boolean,
    dungeon: DungeonGuide.Place?,
    onOpenDungeon: (String) -> Unit,
    routeName: (String) -> String?,
    onOpenRoute: () -> Unit,
    linkWord: String,
    weekday: DayOfWeek?,
    accentColor: Color,
    isSavedDay: Boolean,
    hasSavedDay: Boolean,
    isCompleted: Boolean,
    isLastDay: Boolean,
    hideStoryTitles: Boolean,
    prefs: TodayPrefs,
    ending: EndingGuide?,
    endingLinks: List<EndingLink>,
    rankOf: (String) -> Int,
    isPinned: (String) -> Boolean,
    onCustomize: () -> Unit,
    onPrevious: (() -> Unit)?,
    onNext: (() -> Unit)?,
    onSetToday: () -> Unit,
    onBackToToday: () -> Unit,
    onEndDay: () -> Unit,
    onToggleRequest: (RequestEntity) -> Unit,
    onOpenClassroom: () -> Unit,
    onOpenRequests: () -> Unit,
    onOpenLink: (String) -> Unit
) {
    val onAccent = accentColor.onColor()

    Surface(
        shape = RoundedCornerShape(8.dp),
        color = CardGlass,
        border = BorderStroke(1.dp, if (isSavedDay) accentColor else HairlineStrong),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { onPrevious?.invoke() }, enabled = onPrevious != null) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowLeft, "Previous day")
                }
                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "${day.month} ${day.date.substringAfter('/')}",
                        color = TextPrimary,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.asHeading().announceChanges()
                    )
                    val status = when {
                        isSavedDay -> "Today in your playthrough"
                        hasSavedDay -> "Browsing"
                        else -> "Find the day you are on"
                    }
                    val dayName = weekday?.name?.lowercase()?.replaceFirstChar { it.uppercase() }
                    Text(
                        text = if (dayName != null) "$dayName. $status" else status,
                        color = TextSecondary,
                        fontSize = 12.sp
                    )
                }
                IconButton(onClick = { onNext?.invoke() }, enabled = onNext != null) {
                    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, "Next day")
                }
            }

            val changed = TodayPlan.count(prefs)
            TextButton(onClick = onCustomize, modifier = Modifier.align(Alignment.End)) {
                Text(if (changed > 0) "Customize Today ($changed)" else "Customize Today", color = TextSecondary, fontSize = 12.sp)
            }

            AnimatedContent(
                targetState = day.date,
                transitionSpec = { fadeIn(tween(120)) togetherWith fadeOut(tween(100)) },
                label = "day"
            ) { shownDate ->
                DayContent(
                    gameId = gameId,
                    day = timeline.find { it.date == shownDate } ?: day,
                    links = if (shownDate == day.date) links else emptyList(),
                    forecast = if (shownDate == day.date) forecast else emptyList(),
                    irregularLinks = if (shownDate == day.date) irregularLinks else 0,
                    route = if (shownDate == day.date) route else emptyList(),
                    dungeonDay = dungeonDay && shownDate == day.date,
                    dungeon = dungeon.takeIf { shownDate == day.date },
                    onOpenDungeon = onOpenDungeon,
                    routeName = routeName,
                    onOpenRoute = onOpenRoute,
                    linkWord = linkWord,
                    onOpenLink = onOpenLink,
                    timeline = timeline,
                    requests = requests,
                    hideStoryTitles = hideStoryTitles,
                    prefs = prefs,
                    ending = ending,
                    endingLinks = endingLinks,
                    rankOf = rankOf,
                    isPinned = isPinned,
                    onToggleRequest = onToggleRequest,
                    onOpenClassroom = onOpenClassroom,
                    onOpenRequests = onOpenRequests
                )
            }

            Spacer(Modifier.height(16.dp))

            if (isSavedDay) {
                val finished = isLastDay && isCompleted
                Button(
                    onClick = onEndDay,
                    enabled = !finished,
                    shape = RoundedCornerShape(6.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = accentColor, contentColor = onAccent),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = when {
                            finished -> "Guide finished"
                            isLastDay -> "Finish guide"
                            else -> "End day"
                        },
                        fontWeight = FontWeight.SemiBold
                    )
                }
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = onSetToday,
                        shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = accentColor, contentColor = onAccent),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("I'm on this day", fontWeight = FontWeight.SemiBold)
                    }
                    if (hasSavedDay) {
                        OutlinedButton(
                            onClick = onBackToToday,
                            shape = RoundedCornerShape(6.dp),
                            border = BorderStroke(1.dp, HairlineStrong),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Back to today", color = TextPrimary)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DayContent(
    gameId: String,
    day: PlannedDay,
    links: List<LinkOption>,
    forecast: List<LinkForecastItem>,
    irregularLinks: Int,
    route: List<RouteVisit>,
    dungeonDay: Boolean,
    dungeon: DungeonGuide.Place?,
    onOpenDungeon: (String) -> Unit,
    routeName: (String) -> String?,
    onOpenRoute: () -> Unit,
    linkWord: String,
    onOpenLink: (String) -> Unit,
    timeline: List<PlannedDay>,
    requests: List<RequestEntity>,
    hideStoryTitles: Boolean,
    prefs: TodayPrefs,
    ending: EndingGuide?,
    endingLinks: List<EndingLink>,
    rankOf: (String) -> Int,
    isPinned: (String) -> Boolean,
    onToggleRequest: (RequestEntity) -> Unit,
    onOpenClassroom: () -> Unit,
    onOpenRequests: () -> Unit
) {
    fun shows(section: String) = TodayPlan.shows(prefs, section)
    val upcoming = remember(timeline, day.date) { DayPlanner.upcoming(timeline, day.date) }
    val opening = remember(requests, day.date) {
        requests.filter { DayPlanner.parseRequestDate(it.available)?.date == day.date }
    }
    val dueSoon = remember(requests, day.date) { requestsDueSoon(requests, day.date) }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        day.guide?.let { guide ->
            Column {
                if (shows("guide")) {
                    Text(guide.title, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                    Spacer(Modifier.height(4.dp))
                    Text(guide.description, color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp)
                    Spacer(Modifier.height(6.dp))
                }
                Text(DaySlots.of(guide).text, color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
        }

        if (ending != null && shows("ending")) EndingSection(ending, endingLinks, day.date, hideStoryTitles, rankOf, routeName, onOpenLink)

        if (upcoming.isNotEmpty() && shows("upcoming")) {
            Section("Coming up") {
                upcoming.forEach { event ->
                    val hidden = hideStoryTitles && event.category == "deadline"
                    LabeledRow(
                        label = if (hidden) "Story deadline" else event.title,
                        detail = if (event.category == "deadline") "Deadline ${event.date}" else "Starts ${event.date}",
                        value = daysLabel(event.daysAway),
                        valueColor = if (event.daysAway <= 3) AccentRed else TextPrimary
                    )
                }
            }
        }

        if (day.questions.isNotEmpty() && shows("answers")) {
            val exam = day.questions.any { it.type != QuestionType.CLASS }
            Section(if (exam) "Exam answers" else "Class answer", "All answers", onOpenClassroom) {
                day.questions.forEach { question -> AnswerBlock(question.question, question.answer) }
            }
        }

        if (day.crosswords.isNotEmpty() && shows("crosswords")) {
            Section("Crossword", "All puzzles", onOpenClassroom) {
                day.crosswords.forEach { puzzle -> AnswerBlock(puzzle.clue, puzzle.answer) }
            }
        }

        if (day.tvQuizzes.isNotEmpty() && shows("answers")) {
            Section("TV quiz tonight", "All quizzes", onOpenClassroom) {
                day.tvQuizzes.forEach { quiz ->
                    AnswerBlock(
                        quiz.question ?: "Leblanc TV quiz show. Watch it at night; it doesn't use your time slot.",
                        listOfNotNull(quiz.choice, quiz.answer).joinToString(": ") + "  (${quiz.reward})"
                    )
                }
            }
        }

        dungeon?.takeIf { shows("dungeon") }?.let { place ->
            Section("Dungeon", if (place.done > 0) "Go on" else "Open guide", { onOpenDungeon(place.dungeon.name) }) {
                LabeledRow(
                    label = place.dungeon.name,
                    detail = if (place.done > 0) "${place.done} of ${place.total} areas done. Next: ${place.next}" else "${place.total} areas",
                    value = when (place.daysLeft) {
                        null -> ""
                        0 -> "Last day"
                        1 -> "1 day left"
                        else -> "${place.daysLeft} days left"
                    },
                    valueColor = if ((place.daysLeft ?: 99) <= 3) AccentRed else TextPrimary
                )
            }
        }

        if ((route.isNotEmpty() || dungeonDay) && shows("route")) {
            Section("Suggested for this day", "Whole route", onOpenRoute) {
                route.forEach { RouteVisitRow(gameId, it, routeName(it.arcana), showNote = !hideStoryTitles, onOpenLink) }
                if (route.isEmpty()) Text("A good day for the dungeon: few links are around.", color = TextSecondary, fontSize = 12.sp)
            }
        }

        if (forecast.isNotEmpty() && shows("forecast")) ForecastSection(gameId, forecast, hideStoryTitles, prefs.romance, onOpenLink)

        if (links.isNotEmpty() && shows("links")) LinksSection(gameId, links, irregularLinks, linkWord, { linkStatus(it, prefs, isPinned) }, onOpenLink)

        if (dueSoon.isNotEmpty() && shows("requests")) {
            Section("Requests due soon", "All requests", onOpenRequests) {
                dueSoon.take(MAX_REQUESTS).forEach { (request, days) ->
                    RequestRow(request, "Due ${request.deadline}, ${daysLabel(days).lowercase()}", onToggleRequest)
                }
            }
        }

        if (opening.isNotEmpty() && shows("requests")) {
            val title = if (opening.size == 1) "1 request from today" else "${opening.size} requests from today"
            Section(title, "All requests", onOpenRequests) {
                opening.take(MAX_REQUESTS).forEach { request ->
                    val condition = DayPlanner.parseRequestDate(request.available)?.condition
                    RequestRow(request, condition?.let { "Needs: $it" }, onToggleRequest)
                }
                if (opening.size > MAX_REQUESTS) {
                    Text("${opening.size - MAX_REQUESTS} more in Requests", color = TextSecondary, fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
private fun PictureRow(picture: @Composable () -> Unit, text: @Composable ColumnScope.() -> Unit) {
    Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        picture()
        Column(Modifier.weight(1f), content = text)
    }
}

/** One visit from the route planner. [name] is "Arcana, character"; null is a link No Spoilers Mode still hides. */
@Composable
fun RouteVisitRow(gameId: String, visit: RouteVisit, name: String?, showNote: Boolean, onOpenLink: (String) -> Unit) {
    Surface(
        onClick = { onOpenLink(visit.arcana) },
        enabled = name != null,
        shape = RoundedCornerShape(6.dp),
        color = SurfaceRaised,
        modifier = Modifier.fillMaxWidth().semantics { role = Role.Button }
    ) {
        PictureRow({ name?.let { LinkAvatar(gameId, it.substringAfter(", "), size = 40.dp) } }) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(name ?: "Hidden link", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                Text(if (visit.up) "To rank ${visit.rank}" else "Build points", color = TextSecondary, fontSize = 12.sp)
            }
            Text(if (visit.evening) "Evening" else "Daytime", color = TextSecondary, fontSize = 12.sp)
            if (visit.loose) Text("No fixed days. Check they are around", color = TextSecondary, fontSize = 12.sp)
            if (visit.note.isNotEmpty() && name != null && showNote) Text(visit.note, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
        }
    }
}

@Composable
private fun EndingSection(
    ending: EndingGuide,
    links: List<EndingLink>,
    date: String,
    hide: Boolean,
    rankOf: (String) -> Int,
    nameOf: (String) -> String?,
    onOpenLink: (String) -> Unit
) {
    val today = DayPlanner.ordinal(date) ?: 0
    val steps = TodayPlan.endingSteps(ending, date).take(MAX_STEPS)
    Section("Your ending: ${TodayPlan.endingName(ending, hide)}") {
        if (!hide) Text(ending.summary, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
        links.forEach { link ->
            val need = TodayPlan.endingNeed(link, rankOf(link.arcana), date)
            val name = nameOf(link.arcana)
            Surface(
                onClick = { onOpenLink(link.arcana) },
                enabled = name != null,
                shape = RoundedCornerShape(6.dp),
                color = SurfaceRaised,
                modifier = Modifier.fillMaxWidth().semantics { role = Role.Button }
            ) {
                Column(Modifier.padding(12.dp)) {
                    Text(name ?: "Hidden link", color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(need.text, color = if (need.late) AccentBrass else TextSecondary, fontSize = 12.sp)
                }
            }
        }
        steps.forEach { step ->
            val left = (DayPlanner.ordinal(step.date) ?: today) - today
            LabeledRow(
                label = step.date,
                detail = if (hide) "A choice for this ending. Save before this day." else step.text,
                value = daysLabel(left),
                valueColor = if (left <= 3) AccentRed else TextPrimary
            )
        }
        if (steps.isEmpty()) Text("No choices left for this ending.", color = TextSecondary, fontSize = 12.sp)
    }
}

/** "Rank 3, romance", for a link row */
private fun linkStatus(link: LinkOption, prefs: TodayPrefs, isPinned: (String) -> Boolean): String {
    val word = when {
        link.rank > 0 -> "Rank ${link.rank}"
        isPinned(link.arcana) -> "Pinned"
        link.arcana in prefs.goals -> "Goal"
        else -> "Not started"
    }
    return if (link.arcana == prefs.romance) "$word, romance" else word
}

@Composable
private fun ForecastSection(gameId: String, forecast: List<LinkForecastItem>, hideReasons: Boolean, romance: String, onOpenLink: (String) -> Unit) {
    var showAll by rememberSaveable { mutableStateOf(false) }
    Section("Running out of time") {
        (if (showAll) forecast else forecast.take(MAX_FORECAST)).forEach { item ->
            Surface(
                onClick = { onOpenLink(item.arcana) },
                shape = RoundedCornerShape(6.dp),
                color = SurfaceRaised,
                modifier = Modifier.fillMaxWidth().semantics { role = Role.Button }
            ) {
                PictureRow({ LinkAvatar(gameId, item.characterName, size = 40.dp) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = listOfNotNull(item.arcana, item.characterName?.takeIf { it != item.arcana }).joinToString(", "),
                            color = TextPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.weight(1f)
                        )
                        Text("Rank ${item.rank} of ${item.goal}" + if (item.arcana == romance) ", romance" else "", color = TextSecondary, fontSize = 12.sp)
                    }
                    val late = item.status == ForecastStatus.MISSED || item.status == ForecastStatus.NOT_ENOUGH
                    Text(item.description, color = if (late) AccentBrass else TextPrimary, fontSize = 13.sp)
                    if (item.why.isNotEmpty() && !hideReasons) Text(item.why, color = TextSecondary, fontSize = 12.sp)
                }
            }
        }
        if (forecast.size > MAX_FORECAST) {
            Text(
                text = if (showAll) "Show fewer" else "Show ${forecast.size - MAX_FORECAST} more",
                color = TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .fillMaxWidth()
                    .expandable(showAll) { showAll = !showAll }
                    .padding(vertical = 16.dp)
            )
        }
    }
}

@Composable
private fun LinksSection(
    gameId: String,
    links: List<LinkOption>,
    irregularLinks: Int,
    linkWord: String,
    statusOf: (LinkOption) -> String,
    onOpenLink: (String) -> Unit
) {
    var showOthers by rememberSaveable { mutableStateOf(false) }
    val started = links.filter { it.group == LinkGroup.STARTED }
    val others = links.filter { it.group != LinkGroup.STARTED }

    Section("${linkWord}s usually free") {
        if (started.isEmpty()) {
            Text(
                text = "None of the ${linkWord.lowercase()}s you track usually meet today. Set a rank or pin one to see it here.",
                color = TextSecondary,
                fontSize = 12.sp,
                lineHeight = 16.sp
            )
        }
        started.forEach { LinkRow(gameId, it, statusOf(it), onOpenLink) }
        if (irregularLinks > 0) {
            Text(
                text = "$irregularLinks more you track ${if (irregularLinks == 1) "has" else "have"} no fixed days. Check in game.",
                color = TextSecondary,
                fontSize = 12.sp
            )
        }
        if (others.isNotEmpty()) {
            Text(
                text = if (showOthers) "Hide not started" else "Show ${others.size} not started",
                color = TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .fillMaxWidth()
                    .expandable(showOthers) { showOthers = !showOthers }
                    .padding(vertical = 16.dp)
            )
            if (showOthers) others.forEach { LinkRow(gameId, it, statusOf(it), onOpenLink) }
        }
    }
}

@Composable
private fun LinkRow(gameId: String, link: LinkOption, status: String, onOpenLink: (String) -> Unit) {
    Surface(
        onClick = { onOpenLink(link.arcana) },
        shape = RoundedCornerShape(6.dp),
        color = SurfaceRaised,
        modifier = Modifier.fillMaxWidth().semantics { role = Role.Button }
    ) {
        PictureRow({ LinkAvatar(gameId, link.characterName, size = 40.dp) }) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = listOfNotNull(link.arcana, link.characterName?.takeIf { it != link.arcana }).joinToString(", "),
                    color = TextPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = status,
                    color = TextSecondary,
                    fontSize = 12.sp
                )
            }
            val where = listOfNotNull(link.time.takeIf { it.isNotEmpty() }, link.location).joinToString(", ")
            if (where.isNotEmpty()) Text(where, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
            link.note?.let { Text(it, color = TextSecondary, fontSize = 12.sp) }
            link.warning?.let { Text(it, color = AccentBrass, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
            link.statNeed?.let { Text(it, color = AccentBrass, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
            link.requirement?.let { Text(it, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp) }
        }
    }
}

private fun requestsDueSoon(requests: List<RequestEntity>, date: String): List<Pair<RequestEntity, Int>> {
    val today = DayPlanner.ordinal(date) ?: return emptyList()
    return requests.mapNotNull { request ->
        val due = request.deadline?.let { DayPlanner.ordinal(it) } ?: return@mapNotNull null
        val opens = DayPlanner.parseRequestDate(request.available)?.let { DayPlanner.ordinal(it.date) }
        val open = opens != null && opens <= today
        val daysLeft = due - today
        if (open && !request.isCompleted && daysLeft in 0..DUE_SOON_DAYS) request to daysLeft else null
    }.sortedBy { it.second }
}

private fun daysLabel(days: Int): String = when (days) {
    0 -> "Today"
    1 -> "Tomorrow"
    else -> "In $days days"
}

@Composable
private fun Section(
    title: String,
    action: String? = null,
    onAction: () -> Unit = {},
    content: @Composable ColumnScope.() -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(title, color = TextPrimary, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f, fill = false).asHeading())
            if (action != null) {
                Text(
                    text = action,
                    color = TextSecondary,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .clickable(role = Role.Button, onClick = onAction)
                        .padding(horizontal = 4.dp, vertical = 12.dp)
                )
            }
        }
        content()
    }
}

@Composable
private fun LabeledRow(label: String, detail: String, value: String, valueColor: Color) {
    Row(
        modifier = Modifier.fillMaxWidth().readAsOne(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(label, color = TextPrimary, fontSize = 14.sp)
            Text(detail, color = TextSecondary, fontSize = 12.sp)
        }
        Spacer(Modifier.width(12.dp))
        Text(value, color = valueColor.readable(), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
    }
}

@Composable
private fun AnswerBlock(question: String, answer: String) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = SurfaceRaised,
        modifier = Modifier.fillMaxWidth().readAsOne()
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Text(question, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
            Spacer(Modifier.height(4.dp))
            Text(answer, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun RequestRow(request: RequestEntity, note: String?, onToggle: (RequestEntity) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .toggleable(value = request.isCompleted, role = Role.Checkbox) { onToggle(request) },
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = if (request.isCompleted) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
            contentDescription = null,
            tint = if (request.isCompleted) AccentGreen else TextSecondary,
            modifier = Modifier.size(20.dp)
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f).padding(vertical = 8.dp)) {
            Text(request.name, color = TextPrimary, fontSize = 14.sp)
            if (note != null) Text(note, color = TextSecondary, fontSize = 12.sp)
        }
    }
}
