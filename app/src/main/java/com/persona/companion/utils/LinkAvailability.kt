package com.persona.companion.utils

import com.persona.companion.models.SocialLink
import java.time.DayOfWeek

enum class LinkGroup { STARTED, CAN_START, NOT_TRACKED }

data class LinkOption(
    val arcana: String,
    val characterName: String?,
    val group: LinkGroup,
    val rank: Int,
    val isPinned: Boolean,
    val time: String,
    val location: String?,
    val note: String?,
    val warning: String?,
    val requirement: String?,
    /** A social stat that stops the next rank. */
    val statNeed: String? = null
)

/**
 * Works out which Social Links usually meet on a date from the schedule text in the link data.
 * It never claims certainty: holidays and weather are not in the data, so those become notes.
 */
object LinkAvailability {

    private const val MAX_RANK = 10
    private const val EXAM_WARNING_DAYS = 7
    private val ANY_DAY = Regex("""^(every|any) day""", RegexOption.IGNORE_CASE)
    private val DAY_NAME = Regex("""\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b""")
    private val EXTRA_DAYS = Regex("""Also available during (.+?) until ([A-Z][a-z]+ \d{1,2})""")
    private val EXCEPT_DATE = Regex("""Except ([A-Z][a-z]+ \d{1,2})""")
    private val START_DATE = Regex(
        """(?:Automatic on|Available starting(?: on)?|Earliest possible on|any time starting(?: on)?|Starting on) ([A-Z][a-z]+ \d{1,2})""",
        RegexOption.IGNORE_CASE
    )
    private val SCHOOL = Regex(
        """classroom|school|corridor|hallway|shujin|faculty|student council|practice building|laboratory""",
        RegexOption.IGNORE_CASE
    )
    private val MONTHS = listOf("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec")

    /** Weekdays a schedule names, or null when it has no fixed days ("Weekdays - School Roof"). */
    fun scheduledDays(schedule: String?, date: String): Set<DayOfWeek>? {
        val text = schedule?.trim().orEmpty()
        if (text.isEmpty()) return null
        if (ANY_DAY.containsMatchIn(text)) return DayOfWeek.values().toSet()

        val base = text.substringBefore('(').substringBefore(" - ").substringBefore('/').substringBefore(". ")
        val days = dayNames(base).toMutableSet()
        EXTRA_DAYS.find(text)?.let { extra ->
            val until = wordDateOrdinal(extra.groupValues[2])
            val today = DayPlanner.ordinal(date)
            if (until != null && today != null && today <= until) days += dayNames(extra.groupValues[1])
        }
        return days.takeIf { it.isNotEmpty() }
    }

    /** National holidays on each game's calendar (2009, 2011 and 2016 dates). */
    private val HOLIDAYS = mapOf(
        "p3" to setOf("4/29", "5/3", "5/4", "5/5", "7/20", "9/21", "9/22", "9/23", "10/12", "11/3", "11/23", "12/23", "1/1", "1/11"),
        "p4" to setOf("4/29", "5/3", "5/4", "5/5", "7/18", "9/19", "9/23", "10/10", "11/3", "11/23", "12/23", "1/1", "1/9"),
        "p5" to setOf("4/29", "5/3", "5/4", "5/5", "7/18", "8/11", "9/19", "9/22", "10/10", "11/3", "11/23", "12/23", "1/1", "1/9")
    )
    private val CLOSED_ON_HOLIDAYS = Regex("""Excluding[^)]*Holidays|During School Days|^Weekdays - [^|]*$""", RegexOption.IGNORE_CASE)
    private val SUNDAYS_TOO = Regex("""Sundays? (?:& |and |\(and )?(?:Certain )?Holidays""", RegexOption.IGNORE_CASE)

    private val NOT_ON = Regex("""Not on (\d[\d/, ]*)""")
    private val ALSO_ON = Regex("""Also on (\d[\d/, ]*)""")
    private val SEASON = Regex("""From (\d+/\d+)(?: to (\d+/\d+))?: ([^.]+)""")
    private val CHANGES = Regex("""\. (?:From \d|Also on \d|Not on \d)""")

    /** Persona 4 and Golden share a file: "Mon, Fri. Golden: Mon, Thu" is one schedule for each. */
    fun editionOf(gameId: String, schedule: String): String {
        val editions = schedule.split(". Golden: ")
        return if (editions.size > 1 && gameId == "p4g") editions[1] else editions[0]
    }

    /** What a schedule says for one date. [sure] is true or false when the date itself is named. */
    class ScheduleOn(val text: String, val sure: Boolean?)

    /**
     * Which part of a schedule counts on a date. Some change with the calendar or the edition, written so people can
     * read them too: "Mon, Fri. From 9/20 to 11/17: Tue, Wed. Also on 6/21. Not on 9/28. Golden: Mon, Thu".
     */
    fun scheduleOn(gameId: String, schedule: String?, date: String): ScheduleOn {
        val full = editionOf(gameId, schedule.orEmpty())
        val today = DayPlanner.ordinal(date)
        fun names(pattern: Regex) = today != null &&
            pattern.findAll(full).any { m -> m.groupValues[1].split(',').any { DayPlanner.ordinal(it.trim()) == today } }
        if (names(NOT_ON)) return ScheduleOn(full, false)
        if (names(ALSO_ON)) return ScheduleOn(full, true)
        var text = full.split(CHANGES, 2)[0]
        SEASON.findAll(full).forEach { m ->
            val (from, to, days) = m.destructured
            val start = DayPlanner.ordinal(from)
            val end = DayPlanner.ordinal(to)
            if (today != null && start != null && today >= start && (end == null || today <= end)) text = days
        }
        return ScheduleOn(text, if (text.startsWith("away", ignoreCase = true)) false else null)
    }

    /**
     * Whether a schedule covers a date: true, false, or null when it has no fixed days.
     * Schedules name holidays apart from weekdays, as in "Mon, Thu - Classroom | Sundays & Holidays - Junes".
     */
    fun meetsOn(gameId: String, schedule: String?, date: String): Boolean? {
        val on = scheduleOn(gameId, schedule, date)
        if (on.sure != null) return on.sure
        val text = on.text
        val weekday = DayPlanner.weekday(gameId, date)
        if (DayPlanner.normalizeDate(date) in HOLIDAYS[gameId.take(2)].orEmpty()) {
            if (CLOSED_ON_HOLIDAYS.containsMatchIn(text)) return false
            if (text.contains("Holidays", ignoreCase = true)) return true
        }
        if (weekday == DayOfWeek.SUNDAY && SUNDAYS_TOO.containsMatchIn(text)) return true
        return scheduledDays(text, date)?.let { weekday in it }
    }

    /** The one date a schedule rules out ("Except Jan 25"), if any. */
    fun exceptOrdinal(schedule: String?): Int? =
        EXCEPT_DATE.find(schedule.orEmpty())?.let { wordDateOrdinal(it.groupValues[1]) }

    fun startOrdinal(trigger: String?): Int? =
        trigger?.let { START_DATE.find(it) }?.let { wordDateOrdinal(it.groupValues[1]) }

    fun forDay(
        gameId: String,
        day: PlannedDay,
        timeline: List<PlannedDay>,
        links: List<SocialLink>,
        rankOf: (String) -> Int,
        starts: Map<String, com.persona.companion.models.LinkStart> = emptyMap(),
        isPinned: (String) -> Boolean
    ): List<LinkOption> {
        val guide = day.guide ?: return emptyList()
        val slots = DaySlots.of(guide)
        if (!slots.any) return emptyList()
        val today = DayPlanner.ordinal(day.date) ?: return emptyList()
        if (DayPlanner.weekday(gameId, day.date) == null) return emptyList()
        val schoolNote = schoolWarning(timeline, today)

        val options = links.mapNotNull { link ->
            val details = link.details ?: return@mapNotNull null
            val schedule = details.schedule
            if (meetsOn(gameId, schedule, day.date) != true || !slots.suits(details.timeOfDay)) return@mapNotNull null
            if (exceptOrdinal(schedule) == today) return@mapNotNull null

            val rank = rankOf(link.arcana)
            if (rank >= MAX_RANK) return@mapNotNull null
            val extra = starts[link.arcana]
            val start = startOrdinal(details.trigger) ?: extra?.let { DayPlanner.ordinal(it.date) }
            // Not started and not yet possible to start: leave it out
            if (rank == 0 && !isPinned(link.arcana) && start != null && today < start) return@mapNotNull null

            val pinned = isPinned(link.arcana)
            val group = when {
                rank > 0 || pinned -> LinkGroup.STARTED
                start != null -> LinkGroup.CAN_START
                else -> LinkGroup.NOT_TRACKED
            }
            val meetsAtSchool = SCHOOL.containsMatchIn(details.location.orEmpty()) ||
                schedule.orEmpty().contains("Exams", ignoreCase = true) ||
                schedule.orEmpty().contains("School Days", ignoreCase = true)
            LinkOption(
                arcana = link.arcana,
                characterName = link.characterName,
                group = group,
                rank = rank,
                isPinned = pinned,
                time = if (details.timeOfDay.orEmpty().startsWith("Evening", ignoreCase = true)) "Evening"
                else details.timeOfDay.orEmpty().substringBefore('(').trim(),
                location = details.location?.takeIf { it.isNotBlank() },
                note = note(scheduleOn(gameId, schedule, day.date).text, details.timeOfDay.orEmpty()),
                warning = schoolNote.takeIf { meetsAtSchool },
                requirement = (details.trigger?.takeIf { it.isNotBlank() } ?: extra?.condition)?.takeIf { rank == 0 }
            )
        }

        // P4 offers two versions of some links. Once one is tracked the other is not an option.
        val trackedBases = links.filter { rankOf(it.arcana) > 0 }.map { baseName(it.arcana) }.toSet()
        return options
            .filterNot { it.rank == 0 && it.arcana.contains('(') && baseName(it.arcana) in trackedBases }
            .sortedWith(
                compareBy<LinkOption> { it.group.ordinal }
                    .thenByDescending { it.isPinned }
                    .thenBy { it.warning != null }
                    .thenByDescending { it.rank }
                    .thenBy { it.arcana }
            )
    }

    /** Links with no fixed days that are tracked and unfinished, so the list is not read as complete. */
    fun irregularCount(links: List<SocialLink>, date: String, rankOf: (String) -> Int): Int =
        links.count { link ->
            link.details != null && rankOf(link.arcana) in 1 until MAX_RANK &&
                scheduledDays(link.details.schedule, date) == null
        }

    private fun note(schedule: String, time: String): String? {
        val notes = mutableListOf<String>()
        if (schedule.contains("irregular", ignoreCase = true)) notes += "Irregular days"
        if ("$time $schedule".contains("rainy", ignoreCase = true)) notes += "Not in the rain"
        if (schedule.contains("Won't appear after Rank Up", ignoreCase = true)) notes += "Away for 2 days after a rank up"
        if (schedule.contains("Excluding Holidays", ignoreCase = true) ||
            schedule.contains("During Holidays", ignoreCase = true)
        ) notes += "Not on holidays"
        if (schedule.contains("During School Days", ignoreCase = true)) notes += "School days only"
        return notes.joinToString(". ").takeIf { it.isNotEmpty() }
    }

    fun schoolWarning(timeline: List<PlannedDay>, today: Int): String? {
        val examDays = timeline
            .filter { it.guide?.category.equals("exam", ignoreCase = true) }
            .mapNotNull { DayPlanner.ordinal(it.date) }
        val nextExam = examDays.filter { it > today }.minOrNull()
        if (nextExam != null && nextExam - today <= EXAM_WARNING_DAYS) return "May be closed before exams"

        // No break dates in the data, so a gap between known school days is only a hint.
        val schoolDays = (examDays + timeline.filter { it.questions.isNotEmpty() }
            .mapNotNull { DayPlanner.ordinal(it.date) }).toSortedSet()
        val inSummer = between(schoolDays, today, "July", "September", timeline)
        val inWinter = between(schoolDays, today, "December", "January", timeline)
        return if (inSummer || inWinter) "School may be out" else null
    }

    private fun between(
        schoolDays: Set<Int>,
        today: Int,
        before: String,
        after: String,
        timeline: List<PlannedDay>
    ): Boolean {
        val byMonth = timeline.mapNotNull { day -> DayPlanner.ordinal(day.date)?.let { day.month to it } }
            .filter { it.second in schoolDays }
        val last = byMonth.filter { it.first == before }.maxOfOrNull { it.second } ?: return false
        val first = byMonth.filter { it.first == after }.minOfOrNull { it.second } ?: return false
        return today in (last + 1) until first
    }

    private fun dayNames(text: String): Set<DayOfWeek> =
        DAY_NAME.findAll(text).mapNotNull { match ->
            DayOfWeek.values().find { it.name.startsWith(match.groupValues[1].uppercase()) }
        }.toSet()

    private fun wordDateOrdinal(text: String): Int? {
        val month = MONTHS.indexOf(text.take(3).lowercase())
        val day = text.substringAfter(' ', "").trim()
        return if (month < 0) null else DayPlanner.ordinal("${month + 1}/$day")
    }

    private fun baseName(arcana: String): String = arcana.substringBefore('(').trim()
}
