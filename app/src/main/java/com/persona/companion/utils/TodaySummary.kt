package com.persona.companion.utils

import com.persona.companion.models.EndingGuide
import com.persona.companion.models.QuestionType
import com.persona.companion.models.SocialLink
import com.persona.companion.models.TodayPrefs
import java.time.ZonedDateTime

/** [title] is null when No Spoilers Mode hides it. [daysAway] is 0 on the day itself. */
data class SummaryDeadline(val title: String?, val date: String, val daysAway: Int)

data class SummaryLink(val arcana: String, val characterName: String?, val warning: String?)

/** A short version of the Today card, for the home-screen widget and the daily reminder. */
data class TodaySummary(
    val dateLabel: String,
    val weekday: String?,
    val answer: String?,
    val isExam: Boolean,
    val deadline: SummaryDeadline?,
    val links: List<SummaryLink>
)

object TodaySummaryBuilder {

    private const val MAX_LINKS = 2
    private const val MAX_ANSWER = 80

    /** The guide can skip dates, so a saved date falls forward to the next one it covers. */
    fun dayIndex(timeline: List<PlannedDay>, date: String?): Int {
        val wanted = DayPlanner.ordinal(date.orEmpty()) ?: 0
        return timeline.indexOfFirst { (DayPlanner.ordinal(it.date) ?: 0) >= wanted }
            .let { if (it < 0) timeline.lastIndex else it }
    }

    fun visibleLinks(
        gameId: String,
        links: List<SocialLink>,
        spoilers: SpoilerGuard,
        rankOf: (String) -> Int
    ): List<SocialLink> = links.filterNot { link ->
        rankOf(link.arcana) == 0 && spoilers.hidesLink(gameId, link.arcana, link.characterName)
    }

    /** Null when no valid day is set for the game. */
    fun build(
        gameId: String,
        savedDate: String?,
        timeline: List<PlannedDay>,
        links: List<SocialLink>,
        rankOf: (String) -> Int,
        isPinned: (String) -> Boolean,
        spoilers: SpoilerGuard,
        prefs: TodayPrefs = TodayPrefs(),
        ending: EndingGuide? = null,
        protagonist: String? = null
    ): TodaySummary? {
        if (DayPlanner.ordinal(savedDate.orEmpty()) == null) return null
        val index = dayIndex(timeline, savedDate)
        val day = timeline.getOrNull(index) ?: return null

        val shown = visibleLinks(gameId, links, spoilers, rankOf)
        val wanted = TodayPlan.visible(shown.map { it.arcana }, prefs, isPinned, ending, protagonist).toSet()
        val free = if (!TodayPlan.shows(prefs, "links")) emptyList() else LinkAvailability
            .forDay(gameId, day, timeline, shown.filter { it.arcana in wanted }, rankOf, isPinned = TodayPlan.wanted(prefs, ending, protagonist, isPinned))
            .filter { it.group == LinkGroup.STARTED }
            .sortedBy { it.warning != null }
            .take(MAX_LINKS)
            .map { option ->
                SummaryLink(option.arcana, option.characterName?.takeIf { it != option.arcana }, option.warning)
            }

        return TodaySummary(
            dateLabel = "${day.month} ${day.date.substringAfter('/')}",
            weekday = DayPlanner.weekday(gameId, day.date)?.name?.lowercase()?.replaceFirstChar { it.uppercase() },
            answer = if (TodayPlan.shows(prefs, "answers")) shortAnswer(day.questions.map { it.answer }) else null,
            isExam = day.questions.any { it.type != QuestionType.CLASS },
            deadline = if (TodayPlan.shows(prefs, "upcoming")) deadline(timeline, index, hideTitle = spoilers.enabled) else null,
            links = free
        )
    }

    /** [DayPlanner.upcoming] starts tomorrow, so a deadline that falls on the day is checked first. */
    private fun deadline(timeline: List<PlannedDay>, index: Int, hideTitle: Boolean): SummaryDeadline? {
        val day = timeline[index]
        val dueToday = timeline.getOrNull(index - 1)
            ?.let { nextDeadline(timeline, it.date) }
            ?.takeIf { DayPlanner.normalizeDate(it.date) == day.date }
            ?.copy(daysAway = 0)
        val event = dueToday ?: nextDeadline(timeline, day.date) ?: return null
        return SummaryDeadline(event.title.takeUnless { hideTitle }, event.date, event.daysAway)
    }

    private fun nextDeadline(timeline: List<PlannedDay>, from: String): UpcomingEvent? =
        DayPlanner.upcoming(timeline, from).firstOrNull { it.category == "deadline" }

    /** Joins a day's answers, cut at a word so the widget stays readable. */
    private fun shortAnswer(answers: List<String>): String? {
        val text = answers.map { it.trim() }.filter { it.isNotEmpty() }.joinToString("; ")
        if (text.isEmpty()) return null
        if (text.length <= MAX_ANSWER) return text
        return text.take(MAX_ANSWER - 1).substringBeforeLast(' ').trimEnd(';', ',', '.', ' ') + "…"
    }
}

/** When the daily reminder should next go off. Never returns a time that has already passed. */
object ReminderClock {
    fun next(now: ZonedDateTime, minuteOfDay: Int): ZonedDateTime {
        val today = at(now, minuteOfDay, 0)
        return if (today.isAfter(now)) today else at(now, minuteOfDay, 1)
    }

    private fun at(now: ZonedDateTime, minuteOfDay: Int, daysLater: Long): ZonedDateTime =
        now.toLocalDate().plusDays(daysLater).atTime(minuteOfDay / 60, minuteOfDay % 60).atZone(now.zone)
}
