package com.persona.companion.utils

import com.google.gson.JsonParser
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** The same cases as tests/web.test.mjs, so a day is open or closed alike on the phone, the website and the server. */
class LinkScheduleTest {
    @Test
    fun `schedules follow the calendar and the edition`() {
        val cases = JsonParser.parseString(File("../tests/schedule-cases.json").readText()).asJsonArray
        cases.map { it.asJsonObject }.forEach { c ->
            val links = JsonParser.parseString(File("src/main/assets/data/social-links/${c["file"].asString}_social_links.json").readText().removePrefix("\uFEFF")).asJsonObject
            val schedule = links[c["arcana"].asString].asJsonObject["Details"].asJsonObject["Schedule"].asString
            assertEquals("$c", c["meets"].asBoolean, LinkAvailability.meetsOn(c["game"].asString, schedule, c["date"].asString))
        }
    }

    @Test
    fun `Persona 4 and Golden each show only their own days`() {
        val both = "Mon, Fri. Golden: Mon, Thu"
        assertEquals("Mon, Fri", LinkAvailability.editionOf("p4", both))
        assertEquals("Mon, Thu", LinkAvailability.editionOf("p4g", both))
        assertEquals("Tue", LinkAvailability.editionOf("p5r", "Tue"))
    }
}
