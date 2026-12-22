package com.persona.companion.utils

import com.persona.companion.models.DayGuideDay
import com.persona.companion.models.LinkRules
import com.persona.companion.models.SocialLink

enum class ForecastStatus { MISSED, NOT_ENOUGH, TIGHT, ON_TRACK }

data class LinkForecastItem(
    val arcana: String,
    val characterName: String?,
    val status: ForecastStatus,
    val rank: Int,
    val goal: Int,
    val by: String,
    val days: Int,
    val needed: Int,
    val why: String
) {
    val description: String
        get() {
            if (status == ForecastStatus.MISSED) return "Rank $goal was due by $by"
            val prefix = if (status == ForecastStatus.NOT_ENOUGH) "Not enough days: " else ""
            return "$prefix$days ${plural(days, "day")} left for $needed ${plural(needed, "rank")}, by $by"
        }

    private fun plural(count: Int, word: String) = if (count == 1) word else "${word}s"
}

/**
 * Says whether a link can still be finished. Counts every day that could work, so "not enough"
 * is only said when even that falls short. docs/planner.js mirrors this. Change both together.
 */
object LinkForecast {

    private const val MAX_RANK = 10
    private const val SHOW_TARGET_DAYS = 45
    private const val MISSED_DAYS = 7
    private val CLOSED_CATEGORIES = setOf("story", "exam")
    private val ANY_TIME = Regex("any ?time", RegexOption.IGNORE_CASE)

    /** An unmarked event day might still leave time, so it counts here. */
    private fun possibleSlots(guide: DayGuideDay): DaySlots {
        val slots = DaySlots.of(guide)
        val maybe = !slots.known && DayPlanner.displayCategory(guide) !in CLOSED_CATEGORIES
        return if (maybe) DaySlots(daytime = true, evening = true, known = false) else slots
    }

    fun forDay(
        gameId: String,
        date: String,
        timeline: List<PlannedDay>,
        links: List<SocialLink>,
        rankOf: (String) -> Int,
        isPinned: (String) -> Boolean,
        rules: LinkRules?,
        protagonist: String
    ): List<LinkForecastItem> {
        val today = DayPlanner.ordinal(date) ?: return emptyList()
        if (rules == null) return emptyList()
        val open = timeline.mapNotNull { day -> day.guide?.let { day to possibleSlots(it) } }.filter { it.second.any }

        return links.mapNotNull { link ->
            val details = link.details ?: return@mapNotNull null
            if (ANY_TIME.containsMatchIn(details.timeOfDay.orEmpty())) return@mapNotNull null
            val rank = rankOf(link.arcana)
            if (rank >= MAX_RANK) return@mapNotNull null
            val target = rules.targets.find {
                it.arcana == link.arcana && (it.protagonist == null || it.protagonist == protagonist) && rank < it.rank
            }
            if (target == null && rank == 0 && !isPinned(link.arcana)) return@mapNotNull null

            val goal = target?.rank ?: MAX_RANK
            val by = target?.by ?: rules.lastDay
            val end = DayPlanner.ordinal(by) ?: return@mapNotNull null
            val needed = goal - rank
            fun item(status: ForecastStatus, days: Int) = LinkForecastItem(
                link.arcana, link.characterName, status, rank, goal, by, days, needed, target?.why.orEmpty()
            )
            if (today > end) {
                return@mapNotNull if (target != null && today - end <= MISSED_DAYS) item(ForecastStatus.MISSED, 0) else null
            }

            val start = if (rank == 0) LinkAvailability.startOrdinal(details.trigger) else null
            val days = open.count { (day, slots) ->
                if (!slots.suits(details.timeOfDay)) return@count false
                val at = DayPlanner.ordinal(day.date) ?: return@count false
                if (at < today || at > end || (start != null && at < start)) return@count false
                DayPlanner.weekday(gameId, day.date) == null || LinkAvailability.meetsOn(gameId, details.schedule, day.date) != false
            }
            when {
                // The story finishes a link whose needed rank is reached, such as Councillor after rank 9
                days == 0 && rules.targets.any { it.arcana == link.arcana && rank >= it.rank } -> null
                days < needed -> item(ForecastStatus.NOT_ENOUGH, days)
                days < needed * 2 -> item(ForecastStatus.TIGHT, days)
                target != null && end - today <= SHOW_TARGET_DAYS -> item(ForecastStatus.ON_TRACK, days)
                else -> null
            }
        }.sortedWith(
            compareBy<LinkForecastItem> { DayPlanner.ordinal(it.by) ?: 0 }
                .thenBy { it.days - it.needed }
                .thenBy { it.arcana }
        )
    }
}
