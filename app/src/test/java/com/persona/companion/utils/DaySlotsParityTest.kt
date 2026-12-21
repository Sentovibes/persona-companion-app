package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.models.DayGuideDay
import com.persona.companion.models.DayGuideGame
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkDetails
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks daytime and evening for every guide day against tests/day-slots-fixtures.json, which the web tests also use. */
class DaySlotsParityTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/day-slots-fixtures.json").exists() }

    private fun json(path: String): JsonObject =
        JsonParser.parseString(File(root, path).readText().removePrefix("\uFEFF")).asJsonObject

    private fun links(file: String): List<SocialLink> =
        json("app/src/main/assets/data/social-links/${file}_social_links.json").entrySet().mapNotNull { (arcana, value) ->
            val details = value.takeIf { it.isJsonObject }?.asJsonObject?.getAsJsonObject("Details") ?: return@mapNotNull null
            fun text(key: String) = details.get(key)?.takeIf { it.isJsonPrimitive }?.asString
            SocialLink(arcana, null, emptyList(), SocialLinkDetails(text("Trigger"), text("Schedule"), text("Time of Day"), text("Location")))
        }

    @Test
    fun everyDayMatchesWeb() {
        val files = mapOf("p3fes" to "p3fes", "p3p" to "p3p_male", "p3r" to "p3r", "p4" to "p4+p4g", "p4g" to "p4+p4g", "p5" to "p5+p5r", "p5r" to "p5+p5r")
        val fixtures = json("tests/day-slots-fixtures.json")
        val guides = Gson().fromJson(
            File(root, "app/src/main/assets/data/guides/day_guides.json").readText().removePrefix("\uFEFF"),
            Array<DayGuideGame>::class.java
        )
        for (g in guides) {
            val timeline = DayPlanner.buildTimeline(g.months, emptyList(), emptyList())
            val links = links(files.getValue(g.gameId))
            val actual = timeline.filter { it.guide != null }.associate { day ->
                val s = DaySlots.of(day.guide!!)
                val shown = LinkAvailability.forDay(g.gameId, day, timeline, links, { 1 }) { false }
                day.date to (if (s.known) "" else "?") + (if (s.daytime) "D" else "-") + (if (s.evening) "E" else "-") + " ${shown.size}"
            }
            assertEquals(g.gameId, fixtures.getAsJsonObject(g.gameId).entrySet().associate { it.key to it.value.asString }, actual)
        }
    }

    @Test
    fun aFullDayDoesNotCloseTheEvening() {
        fun day(category: String, free: String?) = DaySlots.of(DayGuideDay("5/3", "", category, "", free))
        val evening = day("story", "evening")
        assertEquals(listOf(false, true), listOf(evening.suits("Daytime"), evening.suits("Evening (Non-Rainy)")))
        assertEquals("Free in the evening, daytime is taken", evening.text)
        val daytime = day("deadline", "day")
        assertEquals(listOf(true, false, true), listOf(daytime.suits("Daytime"), daytime.suits("Evening"), daytime.suits("Any Time")))
        assertEquals("The guide doesn't say if you get free time", day("exam", null).text)
        assertEquals("Free in the daytime and evening", day("free", null).text)
        assertEquals("No free time", day("event", "none").text)
    }
}
