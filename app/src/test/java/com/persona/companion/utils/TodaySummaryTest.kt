package com.persona.companion.utils

import com.persona.companion.models.ClassroomQuestion
import com.persona.companion.models.DayGuideDay
import com.persona.companion.models.DayGuideMonth
import com.persona.companion.models.QuestionType
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkDetails
import com.persona.companion.models.SpoilerDates
import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TodaySummaryTest {

    private fun day(date: String, category: String = "free", title: String = "Free day") =
        DayGuideDay(date, title, category, "")

    private val months = listOf(
        DayGuideMonth(
            "May", "",
            listOf(
                day("5/5"), day("5/6"), day("5/7"), day("5/8"),
                day("5/9", "deadline", "DEADLINE: Save someone (day 3)"),
                day("5/11"),
                day("5/18", "exam", "Exams")
            )
        ),
        DayGuideMonth("June", "", listOf(day("6/8", "deadline", "DEADLINE: Second")))
    )

    private val questions = listOf(
        ClassroomQuestion("5/6", "Q", "Short answer"),
        ClassroomQuestion("5/7", "Q", "word ".repeat(30)),
        ClassroomQuestion("5/18", "Q", "One", QuestionType.MIDTERM),
        ClassroomQuestion("5/18", "Q", "Two", QuestionType.MIDTERM)
    )

    private val timeline = DayPlanner.buildTimeline(months, questions, emptyList())

    private fun link(arcana: String, name: String? = null) = SocialLink(
        arcana = arcana,
        characterName = name,
        ranks = emptyList(),
        details = SocialLinkDetails(trigger = null, schedule = "Every day", timeOfDay = "Daytime", location = null)
    )

    private fun build(
        date: String?,
        ranks: Map<String, Int> = emptyMap(),
        pinned: Set<String> = emptySet(),
        noSpoilers: Boolean = false,
        links: List<SocialLink> = emptyList(),
        dates: Map<String, SpoilerDates> = emptyMap()
    ) = TodaySummaryBuilder.build(
        "p3r", date, timeline, links, { ranks[it] ?: 0 }, { it in pinned },
        SpoilerGuard(noSpoilers, dates, date?.let { mapOf("p3r" to it) }.orEmpty())
    )

    @Test
    fun noDayMeansNoSummary() {
        assertNull(build(null))
        assertNull(build("not a date"))
        assertNull(
            TodaySummaryBuilder.build(
                "p3r", "5/6", emptyList(), emptyList(), { 0 }, { false }, SpoilerGuard(false, emptyMap(), emptyMap())
            )
        )
    }

    @Test
    fun showsDateAnswerAndNextDeadline() {
        val summary = build("5/6")!!
        assertEquals("May 6", summary.dateLabel)
        assertEquals("Wednesday", summary.weekday)
        assertEquals("Short answer", summary.answer)
        assertFalse(summary.isExam)
        assertEquals(SummaryDeadline("Save someone", "5/9", 3), summary.deadline)
    }

    @Test
    fun deadlineOnTheDayCountsAsToday() {
        assertEquals(SummaryDeadline("Save someone", "5/9", 0), build("5/9")!!.deadline)
        assertEquals("6/8", build("5/11")!!.deadline!!.date)
        assertNull(build("6/9")!!.deadline?.takeIf { it.daysAway != 0 })
    }

    @Test
    fun skippedDateFallsForward() {
        assertEquals("May 11", build("5/10")!!.dateLabel)
    }

    @Test
    fun longAndMultipleAnswersAreShort() {
        val long = build("5/7")!!.answer!!
        assertTrue(long.length <= 80)
        assertTrue(long.endsWith("word…"))

        val exam = build("5/18")!!
        assertEquals("One; Two", exam.answer)
        assertTrue(exam.isExam)
        assertNull(build("5/8")!!.answer)
    }

    @Test
    fun onlyTwoTrackedUnfinishedLinks() {
        val links = listOf(link("Chariot", "Kazushi"), link("Moon"), link("Star"), link("Sun"), link("Tower"))
        val summary = build("5/8", mapOf("Chariot" to 2, "Moon" to 10, "Star" to 5), setOf("Sun"), links = links)!!
        assertEquals(listOf("Sun", "Star"), summary.links.map { it.arcana })
        assertEquals("Kazushi", build("5/8", mapOf("Chariot" to 2), links = links)!!.links.single().characterName)
    }

    @Test
    fun examDayHasNoLinks() {
        assertTrue(build("5/18", mapOf("Chariot" to 2), links = listOf(link("Chariot"))) !!.links.isEmpty())
    }

    @Test
    fun noSpoilersHidesDeadlineNamesAndSpoilerLinks() {
        val links = listOf(link("Judgement"), link("Chariot"))
        val dates = mapOf("p3r" to SpoilerDates(emptyMap(), mapOf("Judgement" to "12/31")))
        val pinned = setOf("Judgement", "Chariot")

        val hidden = build("5/6", pinned = pinned, noSpoilers = true, links = links, dates = dates)!!
        assertEquals(SummaryDeadline(null, "5/9", 3), hidden.deadline)
        assertEquals(listOf("Chariot"), hidden.links.map { it.arcana })

        val started = build("5/6", mapOf("Judgement" to 1), noSpoilers = true, links = links, dates = dates)!!
        assertEquals(listOf("Judgement"), started.links.map { it.arcana })

        val shown = build("5/6", pinned = pinned, links = links, dates = dates)!!
        assertEquals(2, shown.links.size)
    }

    @Test
    fun reminderIsAlwaysInTheFuture() {
        val zone = ZoneId.of("Africa/Cairo")
        val now = ZonedDateTime.of(2026, 1, 31, 18, 0, 0, 0, zone)
        assertEquals(ZonedDateTime.of(2026, 1, 31, 18, 1, 0, 0, zone), ReminderClock.next(now, 18 * 60 + 1))
        assertEquals(ZonedDateTime.of(2026, 2, 1, 18, 0, 0, 0, zone), ReminderClock.next(now, 18 * 60))
        assertEquals(ZonedDateTime.of(2026, 2, 1, 0, 0, 0, 0, zone), ReminderClock.next(now, 0))
    }
}
