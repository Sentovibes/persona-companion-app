package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.data.SeriesData
import com.persona.companion.models.Enemy
import com.persona.companion.models.Persona
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the shopping list against tests/fusion-list-fixtures.json, which the web tests also use. */
class FusionListTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/fusion-list-fixtures.json").exists() }
    private fun asset(path: String) = File(root, "app/src/main/assets/$path").readText().removePrefix("\uFEFF")
    private fun JsonObject.names(key: String) = getAsJsonArray(key).map { it.asString }

    private class Loaded(val levels: Map<String, Int>, val places: Map<String, String>, val data: FusionList.Data, val starter: String)

    private fun load(gameId: String): Loaded {
        val game = SeriesData.allSeries.flatMap { it.games }.first { it.id == gameId }
        // The fixtures leave out DLC and Episode Aigis Personas
        val dlc = FusionData.dlcNames(gameId)
        val personas = JsonParser.parseString(asset(game.dataPath)).asJsonObject.entrySet()
            .map { (name, v) -> gson.fromJson(v, Persona::class.java).copy(name = name) }
            .filter { it.isDlc != true && it.name !in dlc && it.episodeAigis != true }.sortedBy { it.level ?: 0 }
        val engine = FusionCalculator(
            FusionData.parseChart(asset(FusionData.chartPath(gameId)!!))!!, personas,
            FusionData.parseSpecials(asset(FusionData.specialPath(gameId)!!)),
            FusionData.isTriangular(gameId), FusionData.gemPath(gameId)?.let { FusionData.parseGems(asset(it)) }
        )
        val threeWay = FusionData.parseThreeWay(asset(FusionData.THREE_WAY))[gameId].orEmpty()
        val recipes = personas.associate { p ->
            p.name to engine.calculateFusionsFor(p).map { r -> r.personas.map { it.name } } + threeWay[p.name].orEmpty()
        }
        val places = FusionList.places(gameId, gson.fromJson(asset(game.enemyPath!!), Array<Enemy>::class.java).toList(),
            JsonParser.parseString(asset("data/negotiation/negotiation_data.json")).asJsonObject)
        val items = personas.map { FusionList.Item(it.name, it.level ?: 0, engine.isSpecialFusion(it.name), !it.unlock.isNullOrEmpty()) }
        return Loaded(personas.associate { it.name to (it.level ?: 0) }, places,
            FusionList.prepare(items, recipes, places, gameId in FusionList.COMPLETE), FusionList.STARTERS.getValue(gameId.take(2)))
    }

    @Test
    fun listsMatchWeb() {
        val cases = JsonParser.parseString(File(root, "tests/fusion-list-fixtures.json").readText()).asJsonArray.map { it.asJsonObject }
        for ((gameId, rows) in cases.groupBy { it.get("game").asString }) {
            val it = load(gameId)
            for (row in rows) {
                val targets = row.names("targets")
                val upTo = row.getAsJsonObject("owned").get("upTo").asInt
                val skip = row.getAsJsonObject("owned").get("skip").asInt
                val owned = listOf(it.starter) + it.levels.keys.sorted().filterIndexed { i, n -> n != it.starter && it.levels.getValue(n) <= upTo && i % skip != 0 }
                val steps = FusionList.build(it.data, targets, owned, row.get("level").asInt)
                assertEquals("$gameId $targets", row.names("steps"), steps.map { s ->
                    s.kind + " " + s.name + s.from?.joinToString(" + ", " < ") { p -> p.joinToString(" ") }.orEmpty() + if (s.target == true) " *" else ""
                })
                assertEquals("$gameId $targets", gson.fromJson(row.get("totals"), FusionList.Totals::class.java), FusionList.totals(steps) { n -> it.levels.getValue(n) })
                assertEquals("$gameId $targets", row.getAsJsonArray("places").map { p -> p.asJsonArray.map { x -> x.asString } },
                    steps.filter { s -> s.kind == "get" }.map { s -> it.places[s.name].orEmpty() }.map { p -> listOf(p, FusionList.lateDay(gameId, p).orEmpty()) })
            }
        }
    }

    @Test
    fun saysWhatALockedPersonaAsksFor() {
        assertEquals("Max the Death link", FusionList.unlockText("Maxed Social Link: Death Rank 10", "link"))
        assertEquals("Max the Hanged Man confidant", FusionList.unlockText("Maxed Confidant: Hanged Man Rank 10", "confidant"))
        assertEquals("Max Koromaru's link", FusionList.unlockText("Maxed Teammate Link: Koromaru Max Link", "link"))
        assertEquals("Clear Elizabeth's Request 22", FusionList.unlockText("Story Progression: Clear Elizabeth's Request 22", "link"))
        assertEquals("Clear Good Ending, New Game+", FusionList.unlockText("Story Progression: Cleared Good Ending, New Game+", "link"))
        assertEquals("Reach the Third Semester", FusionList.unlockText("Story Progression: Unlocked Third Semester", "confidant"))
        assertEquals("Reach Tziah I 143", FusionList.unlockText("Story Progression: Tziah I 143", "link"))
    }
}
