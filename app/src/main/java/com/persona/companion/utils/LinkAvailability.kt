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
    val requirement: String?
)

/**
 * Works out which Social Links usually meet on a date from the schedule text in the link data.
 * It never claims certainty: holidays and weather are not in the data, so those become notes.
 */
object LinkAvailability {

    private const val MAX_RANK = 10
    private const val EXAM_WARNING_DAYS = 7
    private val BUSY_CATEGORIES = setOf("story", "event", "exam")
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
        if (guide.category.lowercase() in BUSY_CATEGORIES) return emptyList()
        val today = DayPlanner.ordinal(day.date) ?: return emptyList()
        val weekday = DayPlanner.weekday(gameId, day.date) ?: return emptyList()
        val schoolNote = schoolWarning(timeline, today)

        val options = links.mapNotNull { link ->
            val details = link.details ?: return@mapNotNull null
            val schedule = details.schedule
            val days = scheduledDays(schedule, day.date) ?: return@mapNotNull null
            if (weekday !in days) return@mapNotNull null

            val excluded = schedule?.let { EXCEPT_DATE.find(it) }?.let { wordDateOrdinal(it.groupValues[1]) }
            if (excluded == today) return@mapNotNull null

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
                note = note(schedule.orEmpty(), details.timeOfDay.orEmpty()),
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
        if (time.contains("rainy", ignoreCase = true)) notes += "Not in the rain"
        if (schedule.contains("Won't appear after Rank Up", ignoreCase = true)) notes += "Away for 3 days after a rank up"
        if (schedule.contains("Excluding Holidays", ignoreCase = true) ||
            schedule.contains("During Holidays", ignoreCase = true)
        ) notes += "Not on holidays"
        if (schedule.contains("During School Days", ignoreCase = true)) notes += "School days only"
        return notes.joinToString(". ").takeIf { it.isNotEmpty() }
    }

    private fun schoolWarning(timeline: List<PlannedDay>, today: Int): String? {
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
