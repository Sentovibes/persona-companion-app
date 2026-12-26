package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.data.Playthroughs
import com.persona.companion.models.SocialStatsData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

/** Checks StatCheck against tests/social-stats-cases.json, which the web tests also use. */
class StatCheckTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/social-stats-cases.json").exists() }
    private val data = Gson().fromJson(File(root, "app/src/main/assets/data/guides/social_stats.json").readText(), SocialStatsData::class.java)

    @Test
    fun sharedCases() {
        val cases = JsonParser.parseString(File(root, "tests/social-stats-cases.json").readText()).asJsonObject.getAsJsonArray("cases")
        cases.map { it.asJsonObject }.forEach { case ->
            fun text(name: String) = case.get(name).takeIf { !it.isJsonNull }?.asString
            val saved = case.getAsJsonObject("saved").entrySet().associate { it.key to it.value.asInt }
            val check = StatCheck(data.games[text("guide")], saved, text("game")!!)
            val link = text("link")!!
            val rank = case.get("rank").asInt
            assertEquals("$case", text("list"), check.describe(check.nextUnmet(link, rank)))
            assertEquals("$case", text("today"), check.todayLine(link, rank))
        }
        assertNull("nothing without the data file", StatCheck(null, emptyMap(), "p3r").let { it.describe(it.nextUnmet("Lovers", 0)) })
    }

    @Test
    fun theStatsAreTheOnesThatCanBeSaved() {
        data.games.forEach { (id, guide) ->
            val game = id.removeSuffix("_femc")
            assertEquals(id, Playthroughs.STATS[game.take(2)], guide.stats.map { it.name })
            guide.stats.forEach { assertEquals("$id ${it.name}", Playthroughs.topLevel(game), it.levels.size) }
        }
    }
}
