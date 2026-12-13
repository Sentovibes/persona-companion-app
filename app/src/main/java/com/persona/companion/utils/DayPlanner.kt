package com.persona.companion.utils

import com.persona.companion.models.ClassroomQuestion
import com.persona.companion.models.CrosswordPuzzle
import com.persona.companion.models.DayGuideDay
import com.persona.companion.models.DayGuideMonth
import java.time.DayOfWeek

/** Everything the app knows about one in-game date. [guide] is null on dates the guide skips. */
data class PlannedDay(
    val date: String,
    val month: String,
    val guide: DayGuideDay?,
    val questions: List<ClassroomQuestion>,
    val crosswords: List<CrosswordPuzzle>,
    val tvQuizzes: List<com.persona.companion.models.TvQuiz> = emptyList()
)

/** One square of the month grid. [planned] is null on dates the guide has nothing for. */
data class CalendarCell(val day: Int, val date: String, val planned: PlannedDay?) {
    val hasAnswers: Boolean
        get() = planned != null && (planned.questions.isNotEmpty() || planned.crosswords.isNotEmpty())
}

data class RequestDate(val date: String, val condition: String?)

data class UpcomingEvent(val date: String, val title: String, val category: String, val daysAway: Int)

/** What is left of the game from a day: [daysLeft] guide days after it, [freeDays] of them with free time. */
data class CalendarSummary(val daysLeft: Int, val freeDays: Int, val deadlines: Int, val examDays: Int)

object DayPlanner {

    private val DATE_REGEX = Regex("""^\s*(\d{1,2})/(\d{1,2})(?!\d)""")
    private val LEGACY_KEY_REGEX = Regex("""^(p3fes|p3p|p3r|p4g|p4|p5r|p5)_[A-Za-z]+_(\d{1,2}/\d{1,2})_.*$""")
    private val MONTH_LENGTHS = intArrayOf(30, 31, 30, 31, 31, 30, 31, 30, 31, 31, 28, 31) // April to March
    private val MONTH_NAMES = listOf(
        "April", "May", "June", "July", "August", "September",
        "October", "November", "December", "January", "February", "March"
    )

    /** Days since the start of the school year in April, or null when the text is not a valid date. */
    fun ordinal(date: String): Int? {
        val match = DATE_REGEX.find(date) ?: return null
        val month = match.groupValues[1].toInt()
        val day = match.groupValues[2].toInt()
        if (month !in 1..12) return null
        val index = (month + 8) % 12
        if (day !in 1..MONTH_LENGTHS[index]) return null
        return MONTH_LENGTHS.take(index).sum() + day
    }

    fun normalizeDate(raw: String): String? {
        ordinal(raw) ?: return null
        val match = DATE_REGEX.find(raw) ?: return null
        return "${match.groupValues[1].toInt()}/${match.groupValues[2].toInt()}"
    }

    /**
     * Anchored on April 1. The classroom data confirms these: no class or exam falls on a Sunday,
     * and any other alignment puts several there.
     */
    fun weekday(gameId: String, date: String): DayOfWeek? {
        val ordinal = ordinal(date) ?: return null
        val anchor = when {
            gameId.startsWith("p3") -> DayOfWeek.WEDNESDAY
            gameId.startsWith("p4") || gameId.startsWith("p5") -> DayOfWeek.FRIDAY
            else -> return null
        }
        // P4's following year is a leap year, which this calendar does not model.
        if (gameId.startsWith("p4") && ordinal > MONTH_LENGTHS.take(11).sum()) return null
        return anchor.plus((ordinal - 1).toLong())
    }

    fun monthName(date: String): String? {
        val month = DATE_REGEX.find(date)?.groupValues?.get(1)?.toInt() ?: return null
        return MONTH_NAMES.getOrNull((month + 8) % 12)
    }

    /** Sunday-first squares for a month, with null padding. Empty when the weekday is unknown. */
    fun monthGrid(gameId: String, month: String, timeline: List<PlannedDay>): List<CalendarCell?> {
        val index = MONTH_NAMES.indexOf(month)
        if (index < 0) return emptyList()
        val monthNumber = (index + 3) % 12 + 1
        val firstDay = weekday(gameId, "$monthNumber/1") ?: return emptyList()
        val byDate = timeline.associateBy { it.date }
        val padding = List<CalendarCell?>(firstDay.value % 7) { null }
        return padding + (1..MONTH_LENGTHS[index]).map { day ->
            val date = "$monthNumber/$day"
            CalendarCell(day, date, byDate[date])
        }
    }

    /** Calendar filters, in the order the chips show them. */
    val CALENDAR_FILTERS = listOf("all", "deadline", "exam", "unlock", "story", "answers")
    val CALENDAR_FILTER_LABELS = mapOf(
        "all" to "Everything", "deadline" to "Deadlines", "exam" to "Exams",
        "unlock" to "Unlocks", "story" to "Story & events", "answers" to "Answers"
    )
    private val BUSY_CATEGORIES = setOf("story", "event", "exam")

    /** Whether a calendar square stands out under [filter]. docs/planner.js matches this. */
    fun matchesFilter(cell: CalendarCell, filter: String): Boolean {
        val planned = cell.planned ?: return false
        if (filter == "all") return true
        if (filter == "answers") return cell.hasAnswers || planned.tvQuizzes.isNotEmpty()
        val category = planned.guide?.let { displayCategory(it) } ?: return false
        return if (filter == "story") category == "story" || category == "event" else category == filter
    }

    /** Guide days after [from] (or the whole game when null), how many leave free time, and what is coming. */
    fun calendarSummary(timeline: List<PlannedDay>, from: String?): CalendarSummary {
        val start = from?.let { ordinal(it) } ?: Int.MIN_VALUE
        val ahead = timeline.filter { d -> d.guide != null && (ordinal(d.date) ?: Int.MIN_VALUE) > start }
        val categories = ahead.map { displayCategory(it.guide!!) }
        return CalendarSummary(
            daysLeft = ahead.size,
            freeDays = categories.count { it !in BUSY_CATEGORIES },
            deadlines = categories.count { it == "deadline" },
            examDays = categories.count { it == "exam" }
        )
    }

    /** "Palace: mission start" rows are tagged as deadlines in the data but open something instead. */
    fun displayCategory(day: DayGuideDay): String {
        val category = day.category.lowercase()
        return if (category == "deadline" && day.title.contains("mission start", ignoreCase = true)) "unlock" else category
    }

    /** Joins guide days with class answers and crosswords, including dates the guide skips. */
    fun buildTimeline(
        months: List<DayGuideMonth>,
        questions: List<ClassroomQuestion>,
        crosswords: List<CrosswordPuzzle>,
        tvQuizzes: List<com.persona.companion.models.TvQuiz> = emptyList()
    ): List<PlannedDay> {
        val guideByDate = months.flatMap { it.days }
            .mapNotNull { day -> normalizeDate(day.date)?.let { it to day } }
            .toMap()
        val guideMonths = guideByDate.keys.mapNotNull { monthName(it) }.toSet()
        val questionsByDate = questions.groupBy { normalizeDate(it.date) }
        val crosswordsByDate = crosswords.groupBy { normalizeDate(it.date) }
        val quizzesByDate = tvQuizzes.groupBy { normalizeDate(it.date) }

        return (guideByDate.keys + questionsByDate.keys + crosswordsByDate.keys + quizzesByDate.keys)
            .filterNotNull()
            // Answer files are shared, so vanilla P4 and P5 would otherwise gain Golden and Royal months.
            .filter { it in guideByDate || monthName(it) in guideMonths }
            .sortedBy { ordinal(it) ?: 0 }
            .map { date ->
                PlannedDay(
                    date = date,
                    month = monthName(date).orEmpty(),
                    guide = guideByDate[date],
                    questions = questionsByDate[date].orEmpty(),
                    crosswords = crosswordsByDate[date].orEmpty(),
                    tvQuizzes = quizzesByDate[date].orEmpty()
                )
            }
    }

    /** Reads "5/7", "5/23†" and "8/9, Complete #34". Text without a leading date returns null. */
    fun parseRequestDate(available: String?): RequestDate? {
        val raw = available ?: return null
        val date = normalizeDate(raw) ?: return null
        val match = DATE_REGEX.find(raw) ?: return null
        val rest = raw.substring(match.range.last + 1).trim(' ', ',', '†', '*')
        return RequestDate(date, rest.takeIf { it.isNotEmpty() })
    }

    /** The next real deadline and the next exam block after [from]. */
    fun upcoming(timeline: List<PlannedDay>, from: String): List<UpcomingEvent> {
        val today = ordinal(from) ?: return emptyList()
        val guided = timeline.mapNotNull { day ->
            val at = ordinal(day.date)
            val guide = day.guide
            if (guide == null || at == null) null else at to guide
        }
        val examDays = guided.filter { it.second.category.equals("exam", ignoreCase = true) }
            .map { it.first }
            .toSet()

        val deadline = guided.firstOrNull { (at, day) ->
            at > today && displayCategory(day) == "deadline"
        }
        // A one-day gap still counts as the same exam block (P4G sits out 10/16).
        val exam = guided.firstOrNull { (at, _) ->
            at > today && at in examDays && (at - 1) !in examDays && (at - 2) !in examDays
        }
        return listOfNotNull(deadline, exam)
            .map { (at, day) ->
                UpcomingEvent(
                    date = day.date,
                    title = day.title.removePrefix("DEADLINE: ").substringBefore(" (day "),
                    category = day.category.lowercase(),
                    daysAway = at - today
                )
            }
            .sortedBy { it.daysAway }
    }

    fun dayKey(gameId: String, date: String): String = "$gameId|$date"

    /** Earlier builds stored "game_Month_date_title", which broke whenever a title was edited. */
    fun migrateDayKey(key: String): String {
        val match = LEGACY_KEY_REGEX.find(key) ?: return key
        val date = normalizeDate(match.groupValues[2]) ?: return key
        return dayKey(match.groupValues[1], date)
    }
}
