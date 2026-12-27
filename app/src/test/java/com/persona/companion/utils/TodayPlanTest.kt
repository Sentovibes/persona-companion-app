package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.EndingGuide
import com.persona.companion.models.EndingLink
import com.persona.companion.models.LinkRules
import com.persona.companion.models.LinkTarget
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkDetails
import com.persona.companion.models.TodayPrefs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Customize Today and endings against tests/today-plan-cases.json, which the web tests also use. */
class TodayPlanTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/today-plan-cases.json").exists() }
    private fun text(path: String) = File(root, path).readText().removePrefix("\uFEFF")
    private fun json(path: String): JsonObject = JsonParser.parseString(text(path)).asJsonObject
    private val cases by lazy { json("tests/today-plan-cases.json") }
    private val base = LinkRules("2/1", listOf(LinkTarget("Justice", 8, "11/18", "x"), LinkTarget("Faith", 5, "12/17", "y", continues = true)))

    @Test
    fun linkListsMatchTheWeb() {
        for ((id, expected) in cases.getAsJsonObject("romance").entrySet()) {
            val (game, file) = id.split(" ")
            val raw = text("app/src/main/assets/data/social-links/${file}_social_links.json")
            val links = JsonParser.parseString(raw).asJsonObject.entrySet().filter { (arcana, v) ->
                val exclusive = v.asJsonObject.get(if (game == "p4") "P4G Exclusive" else "P5R Exclusive")?.asBoolean == true
                !arcana.startsWith("EXTRA:") && !(exclusive && game in listOf("p4", "p5"))
            }.mapNotNull { (arcana, v) ->
                // The original Persona 5 has no days with Akechi, see SocialLinkLoader
                if (game == "p5" && v.asJsonObject.getAsJsonObject("Details")?.get("P5R Reworked")?.asBoolean == true) return@mapNotNull null
                val time = v.asJsonObject.getAsJsonObject("Details")?.get("Time of Day")?.asString
                SocialLink(arcana, null, emptyList(), SocialLinkDetails(null, null, time, null))
            }
            assertEquals(id, expected.asJsonArray.map { it.asString }, TodayPlan.romanceArcana(raw).filter { a -> links.any { it.arcana == a } })
            assertEquals(id, cases.getAsJsonObject("plannable").get(id).asString, TodayPlan.plannable(links).joinToString(" | ") { it.arcana })
        }
    }

    @Test
    fun endingsMatchTheWeb() {
        val type = object : TypeToken<Map<String, List<EndingGuide>>>() {}.type
        val endings: Map<String, List<EndingGuide>> = Gson().fromJson(text("app/src/main/assets/data/guides/endings.json"), type)
        val deadlines = json("app/src/main/assets/data/guides/link_deadlines.json")
        val expected = cases.getAsJsonObject("endings")
        assertEquals(expected.size(), endings.values.sumOf { it.size })
        for ((game, list) in endings) for (e in list) {
            val case = expected.getAsJsonObject("$game ${e.id}")
            fun check(name: String, actual: List<String>) = assertEquals("$game ${e.id} $name", case.getAsJsonArray(name).map { it.asString }, actual)
            val rules = TodayPlan.rules(Gson().fromJson(deadlines.get(game), LinkRules::class.java), e)
            check("targets", rules!!.targets.map { "${it.arcana} ${it.rank} ${it.by} ${it.why}${if (it.continues == true) " +" else ""}" })
            check("steps", TodayPlan.endingSteps(e, e.steps[0].date).map { it.date })
            check("needs", e.links.flatMap { l -> listOf(0 to l.by, l.rank to l.by, 2 to "12/30").map { (rank, date) -> TodayPlan.endingNeed(l, rank, date).text } })
            check("names", listOf(TodayPlan.endingName(e, false), TodayPlan.endingName(e, true)))
            check("shown", TodayPlan.visible(listOf("Star", "Councillor", "Jester", "Moon", "Sun"), TodayPrefs(goals = listOf("Star"), romance = "Moon"), { it == "Sun" }, e, "MALE"))
        }
    }

    @Test
    fun savedSettingsAreCleaned() {
        val p = TodayPlan.clean(TodayPrefs(listOf("guide", "nope", "guide"), listOf("Chariot", "<b>"), "Priestess", ending = "\""))
        assertEquals(TodayPrefs(listOf("guide"), listOf("Chariot"), "Priestess"), p)
        assertEquals(3, TodayPlan.count(p))
        assertFalse(TodayPlan.shows(p, "guide"))
        assertTrue(TodayPlan.aims(p, "Chariot") && TodayPlan.aims(p, "Priestess") && !TodayPlan.aims(p, "Star"))
        assertEquals(TodayPrefs(), TodayPlan.clean(Gson().fromJson("""{"hidden":null,"goals":[null],"romance":null,"ending":null,"deadlinesOff":null}""", TodayPrefs::class.java)))
        assertEquals(listOf("p5r_today", "p3p_femc_today"), listOf("p5r_today", "p3p_femc_today", "p3p_today", "p5r", "x_today", "_today").filter(TodayPlan::isSavedKey))
    }

    @Test
    fun anEndingAddsItsDeadlinesAndCanNotBeMuted() {
        val ending = EndingGuide("a", "A", kind = "true", summary = "", links = listOf(EndingLink("Justice", 8, "11/17"), EndingLink("Faith", 5, "12/22"), EndingLink("Star", 3, "9/1")))
        assertEquals(
            listOf(LinkTarget("Justice", 8, "11/17", "Needed for your ending"), base.targets[1], LinkTarget("Star", 3, "9/1", "Needed for your ending")),
            TodayPlan.rules(base, ending)?.targets
        )
        assertNull(TodayPlan.rules(null, ending))
        fun warning(arcana: String, goal: Int, by: String) = LinkForecastItem(arcana, null, ForecastStatus.TIGHT, 0, goal, by, 5, goal, "")
        val found = listOf(warning("Justice", 8, "11/18"), warning("Justice", 10, "2/1"), warning("Faith", 5, "12/17"))
        val prefs = TodayPrefs(deadlinesOff = base.targets.map(TodayPlan::targetKey))
        assertEquals(listOf(found[1]), TodayPlan.warnings(found, prefs, base, null, "MALE"))
        assertEquals(3, TodayPlan.warnings(found, prefs, base, ending, "MALE").size)
        assertNull(TodayPlan.chosenEnding(listOf(ending.copy(protagonist = "FEMC")), TodayPrefs(ending = "a"), "MALE"))
    }
}
