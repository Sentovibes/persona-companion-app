package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.FusionChart
import com.persona.companion.models.GemChart
import com.persona.companion.models.Persona
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Checks skill routes against tests/skill-planner-fixtures.json, which the web tests also use. */
class SkillRouteRankerTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/skill-planner-fixtures.json").exists() }
    private val data = File(root, "app/src/main/assets/data")
    private val fixtures = JsonParser.parseString(File(root, "tests/skill-planner-fixtures.json").readText()).asJsonObject

    private class Game(val personas: List<Persona>, val calculator: FusionCalculator, val skills: Map<String, SkillInfo>)

    private fun read(path: String) = File(data, path).readText().removePrefix("﻿")

    private fun load(id: String): Game {
        val game = id.substringBefore('_')
        val (personaFile, chart, special) = when (id) {
            "p3fes" -> listOf("persona3/personas", "p3-fusion-chart", "p3-special")
            "p3p" -> listOf("persona3/portable_personas", "p3p-fusion-chart", "p3-special")
            "p3r" -> listOf("persona3/reload_personas", "p3r-fusion-chart", "p3r-special")
            "p3r_aigis" -> listOf("persona3/aigis_personas", "p3r-fusion-chart", "p3r-special")
            "p4g" -> listOf("persona4/golden_personas", "p4-fusion-chart", "p4-special")
            "p5r" -> listOf("persona5/royal_personas", "p5-fusion-chart", "p5r-special")
            else -> error("No data for $id")
        }
        val personas = JsonParser.parseString(read("$personaFile.json")).asJsonObject.entrySet()
            .map { (name, v) -> gson.fromJson(v, Persona::class.java).copy(name = name) }
            .sortedBy { it.level ?: 0 }
        val specials: Map<String, List<List<String>>> = gson.fromJson(
            read("special-fusions/$special.json"),
            object : TypeToken<Map<String, List<List<String>>>>() {}.type
        )
        val calculator = FusionCalculator(
            chart = gson.fromJson(read("fusion-charts/$chart.json"), FusionChart::class.java),
            allPersonas = personas,
            specialFusions = specials,
            isTriangular = game in setOf("p3r", "p5r"),
            gemChart = if (game == "p5r") gson.fromJson(read("fusion-charts/p5r-gem-chart.json"), GemChart::class.java) else null
        )
        return Game(personas, calculator, SkillRouteRanker.parseSkillInfo(read("skills/${game}_skills.json")))
    }

    private fun plan(id: String, target: String, skills: List<String>, level: Int, owned: (Persona) -> Boolean): SkillPlan {
        val game = load(id)
        return SkillRouteRanker.plan(
            gameId = id.substringBefore('_'),
            personas = game.personas,
            calculator = game.calculator,
            skillInfo = game.skills,
            target = game.personas.first { it.name == target },
            wanted = skills,
            owned = game.personas.filter(owned).map { it.name }.toSet(),
            level = level
        )
    }

    private fun unlocks(list: List<SkillUnlock>) = list.map { it.name to it.count }

    private fun unlocks(fixture: JsonObject) =
        fixture.getAsJsonArray("unlocks").map { it.asJsonArray[0].asString to it.asJsonArray[1].asInt }

    @Test fun skillsPassOnlyToTypesThatAcceptThem() {
        for (row in fixtures.getAsJsonArray("inherit")) {
            val (game, inherits, element) = row.asJsonArray.take(3).map { it.asString }
            val info = SkillInfo(element, row.asJsonArray[3].asDouble)
            assertEquals("$game $inherits $element", row.asJsonArray[4].asBoolean, SkillRouteRanker.canInherit(game, inherits, info))
        }
    }

    @Test fun ranking() {
        for (f in fixtures.getAsJsonArray("rank").map { it.asJsonObject }) {
            val name = f.get("name").asString
            val routes = f.getAsJsonArray("routes").map { it.asJsonArray }.map { r ->
                SkillRoute(r[0].asString, r[1].asJsonArray.map { it.asString }, r[2].asInt, r[3].asInt, r[4].asInt)
            }
            val owned = f.getAsJsonArray("owned").map { it.asString }.toSet()
            val ranked = SkillRouteRanker.rank(routes, owned, f.get("level").asInt)
            assertEquals(name, f.getAsJsonArray("order").map { it.asString }, ranked.map { it.route.key })
            for (r in ranked) {
                val want = f.getAsJsonObject("needsLevel")?.get(r.route.key)?.asInt ?: 0
                assertEquals("$name ${r.route.key}", want, r.needsLevel)
            }
            assertEquals(name, unlocks(f), unlocks(SkillRouteRanker.suggestUnlocks(ranked)))
        }
    }

    @Test fun routesMatchTheWebApp() {
        for (f in fixtures.getAsJsonArray("games").map { it.asJsonObject }) {
            val id = f.get("game").asString
            val skills = f.getAsJsonArray("skills").map { it.asString }
            val label = "$id ${f.get("target").asString} $skills"
            val upTo = f.get("ownedUpTo").asInt
            val result = plan(id, f.get("target").asString, skills, f.get("level").asInt) { (it.level ?: 0) <= upTo }
            assertEquals(label, f.get("count").asInt, result.routes.size)
            val top = f.getAsJsonArray("top").map { it.asJsonArray }.map { Triple(it[0].asString, it[1].asInt, it[2].asInt) }
            assertEquals(label, top, result.routes.take(6).map { Triple(it.route.key, it.missing.size, it.needsLevel) })
            assertEquals(label, unlocks(f), unlocks(result.unlocks))
        }
    }

    @Test fun specialSkillsAreNeverInherited() {
        val result = plan("p3fes", "Vetala", listOf("Cadenza"), 0) { true }
        assertTrue(result.routes.isEmpty())
        assertEquals(listOf("Cadenza"), result.unlearned)
    }
}
