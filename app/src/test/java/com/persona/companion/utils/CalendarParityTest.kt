package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.DayGuideGame
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the whole-game calendar against tests/calendar-fixtures.json, which the web tests also use. */
class CalendarParityTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/calendar-fixtures.json").exists() }
    private val fixtures = JsonParser.parseString(File(root, "tests/calendar-fixtures.json").readText()).asJsonObject

    @Test
    fun countsMatchWeb() {
        val guides = Gson().fromJson(
            File(root, "app/src/main/assets/data/guides/day_guides.json").readText().removePrefix("﻿"),
            Array<DayGuideGame>::class.java
        )
        for (g in guides) {
            val f = fixtures.getAsJsonObject(g.gameId)
            val timeline = DayPlanner.buildTimeline(g.months, emptyList(), emptyList())
            val from = f.get("from").asString
            fun check(label: String, s: CalendarSummary, o: com.google.gson.JsonObject) {
                assertEquals("${g.gameId} $label", listOf(o["daysLeft"].asInt, o["freeDays"].asInt, o["deadlines"].asInt, o["examDays"].asInt),
                    listOf(s.daysLeft, s.freeDays, s.deadlines, s.examDays))
            }
            check("whole", DayPlanner.calendarSummary(timeline, null), f.getAsJsonObject("whole"))
            check("from $from", DayPlanner.calendarSummary(timeline, from), f.getAsJsonObject("fromDay"))
            val counts = f.getAsJsonObject("counts")
            for (m in g.months) {
                val cells = DayPlanner.monthGrid(g.gameId, m.month, timeline)
                val expected = counts.getAsJsonObject(m.month)
                for (filter in DayPlanner.CALENDAR_FILTERS) {
                    assertEquals("${g.gameId} ${m.month} $filter", expected[filter].asInt,
                        cells.count { it != null && DayPlanner.matchesFilter(it, filter) })
                }
            }
        }
    }
}
