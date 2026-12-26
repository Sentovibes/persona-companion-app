package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.models.DayGuideGame
import com.persona.companion.models.LinkRules
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkDetails
import com.persona.companion.models.SocialLinkRank
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

/** Checks every game's route against tests/route-planner-fixtures.json, which the web tests also use. */
class RoutePlannerParityTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/route-planner-fixtures.json").exists() }

    private fun text(path: String) = File(root, path).readText().removePrefix("\uFEFF")
    private fun json(path: String): JsonObject = JsonParser.parseString(text(path)).asJsonObject
    private fun JsonObject.str(key: String) = get(key)?.takeIf { it.isJsonPrimitive }?.asString

    /** Reads links the way SocialLinkLoader does: top-level ranks, then the progression block. */
    private fun links(file: String, game: String): List<SocialLink> =
        json("app/src/main/assets/data/social-links/${file}_social_links.json").entrySet().mapNotNull { (arcana, value) ->
            val data = value.asJsonObject
            fun flag(key: String) = data.get(key)?.asBoolean == true
            if (arcana.startsWith("EXTRA:") || (flag("P4G Exclusive") && game == "p4") || (flag("P5R Exclusive") && game == "p5")) return@mapNotNull null
            if (game == "p5" && data.getAsJsonObject("Details")?.get("P5R Reworked")?.asBoolean == true) {
                return@mapNotNull SocialLink(arcana, null, listOf(SocialLinkRank(1, "Rank 1 to 10: Auto", true)), null)
            }
            val ranks = (data.entrySet() + data.getAsJsonObject("Rank Up Progression")?.entrySet().orEmpty())
                .filter { it.key.startsWith("Rank ") && it.key != "Rank Up Progression" && it.value.isJsonObject }
                .mapIndexed { i, (key, rank) -> SocialLinkRank(i + 1, key, "Auto" in key, requirements = rank.asJsonObject.str("Requirements")) }
            val details = data.getAsJsonObject("Details")
                ?.let { SocialLinkDetails(it.str("Trigger"), it.str("Schedule"), it.str("Time of Day"), it.str("Location")) }
            SocialLink(arcana, null, ranks, details)
        }

    private fun RoutePlan.line() = mapOf(
        "visits" to visits.joinToString("; ") { "${it.date}${if (it.evening) "e" else "d"} ${it.arcana} ${it.rank}${if (it.up) "+" else ""}${if (it.loose) "~" else ""}" },
        "links" to links.joinToString("; ") { "${it.arcana} ${it.reaches}/${it.goal} ${it.finish ?: "-"} ${it.by}" },
        "dungeon" to dungeon.joinToString(" "), "noTime" to noTime.joinToString(" "), "open" to "$openDaytimes $openEvenings"
    )

    @Test
    fun everyGameMatchesWeb() {
        val files = mapOf("p3fes" to "p3fes", "p3p" to "p3p_male", "p3p_femc" to "p3p_femc", "p3r" to "p3r",
            "p4" to "p4+p4g", "p4g" to "p4+p4g", "p5" to "p5+p5r", "p5r" to "p5+p5r")
        val middle = mapOf("p3" to "7/10", "p4" to "7/12", "p5" to "7/13")
        val fixtures = json("tests/route-planner-fixtures.json")
        val guides = Gson().fromJson(text("app/src/main/assets/data/guides/day_guides.json"), Array<DayGuideGame>::class.java)
        val allRules = json("app/src/main/assets/data/guides/link_deadlines.json")
        for ((id, file) in files) {
            val game = id.substringBefore('_')
            val timeline = DayPlanner.buildTimeline(guides.first { it.gameId == game }.months, emptyList(), emptyList())
            val links = links(file, game)
            val rules = Gson().fromJson(allRules.get(game), LinkRules::class.java)
            val protagonist = if (id == "p3p_femc") "FEMC" else "MALE"
            val expected = fixtures.getAsJsonObject(id)
            fun check(name: String, plan: RoutePlan?) =
                assertEquals("$id $name", expected.getAsJsonObject(name).entrySet().associate { it.key to it.value.asString }, plan?.line())
            check("start", RoutePlanner.plan(game, timeline.first().date, timeline, links, { 0 }, rules, protagonist))
            check("middle", RoutePlanner.plan(game, middle.getValue(id.take(2)), timeline, links,
                { if ('(' in it) 0 else it.length % 5 }, rules, protagonist, { it.startsWith("S") }, setOf(links[3].arcana), RoutePace.CASUAL, 4))
            assertNull(RoutePlanner.plan(game, "nonsense", timeline, links, { 0 }, rules, protagonist))
        }
    }
}
