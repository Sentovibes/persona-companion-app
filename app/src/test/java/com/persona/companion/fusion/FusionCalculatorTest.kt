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

/** Checks the Android engine against tests/fusion-fixtures.json, which the web tests also use. */
class FusionCalculatorTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/fusion-fixtures.json").exists() }
    private val data = File(root, "app/src/main/assets/data")
    private val fixtures = JsonParser.parseString(File(root, "tests/fusion-fixtures.json").readText()).asJsonObject

    private class Game(val personas: Map<String, Persona>, val calculator: FusionCalculator)

    private fun read(path: String) = File(data, path).readText().removePrefix("﻿")

    private fun load(id: String, personaFile: String, chart: String, special: String, gem: String? = null): Game {
        val raw = JsonParser.parseString(read("$personaFile.json")).asJsonObject
        val list = raw.entrySet().map { (name, v) -> gson.fromJson(v, Persona::class.java).copy(name = name) }
            .sortedBy { it.level ?: 0 }
        val specials: Map<String, List<List<String>>> = gson.fromJson(
            read("special-fusions/$special.json"),
            object : TypeToken<Map<String, List<List<String>>>>() {}.type
        )
        val calculator = FusionCalculator(
            chart = gson.fromJson(read("fusion-charts/$chart.json"), FusionChart::class.java),
            allPersonas = list,
            specialFusions = specials,
            isTriangular = id in setOf("p3r", "p5", "p5r"),
            gemChart = gem?.let { gson.fromJson(read("fusion-charts/$it.json"), GemChart::class.java) }
        )
        return Game(list.associateBy { it.name }, calculator)
    }

    private fun check(id: String, game: Game) {
        val expected: JsonObject = fixtures.getAsJsonObject(id)
        var checked = 0
        for (row in expected.getAsJsonArray("pairs")) {
            val (a, b, want) = row.asJsonArray.map { it.asString }
            val got = game.calculator.fuse(listOf(game.personas.getValue(a), game.personas.getValue(b)))?.name.orEmpty()
            assertEquals("$id: $a + $b", want, got)
            checked++
        }
        for (row in expected.getAsJsonArray("trios")) {
            val names = row.asJsonArray.map { it.asString }
            val parts = names.take(3).map { game.personas.getValue(it) }
            val got = game.calculator.fuseTriangle(parts[0], parts[1], parts[2])?.name.orEmpty()
            assertEquals("$id: ${names.take(3)}", names[3], got)
            checked++
        }
        assertTrue(checked > 300)
    }

    @Test fun p3fes() = check("p3fes", load("p3fes", "persona3/personas", "p3-fusion-chart", "p3-special"))
    @Test fun p3p() = check("p3p", load("p3p", "persona3/portable_personas", "p3p-fusion-chart", "p3-special"))
    @Test fun p3r() = check("p3r", load("p3r", "persona3/reload_personas", "p3r-fusion-chart", "p3r-special"))
    @Test fun episodeAigis() = check("p3r_aigis", load("p3r", "persona3/aigis_personas", "p3r-fusion-chart", "p3r-special"))
    @Test fun p4() = check("p4", load("p4", "persona4/personas", "p4-base-fusion-chart", "p4-special"))
    @Test fun p4g() = check("p4g", load("p4g", "persona4/golden_personas", "p4-fusion-chart", "p4-special"))
    @Test fun p5() = check("p5", load("p5", "persona5/personas", "p5-base-fusion-chart", "p5-special", "p5-gem-chart"))
    @Test fun p5r() = check("p5r", load("p5r", "persona5/royal_personas", "p5-fusion-chart", "p5r-special", "p5r-gem-chart"))

    @Test fun treasureDemonMovesRank() {
        val game = load("p5r", "persona5/royal_personas", "p5-fusion-chart", "p5r-special", "p5r-gem-chart")
        val result = game.calculator.fuse(listOf(game.personas.getValue("Regent"), game.personas.getValue("Jack Frost")))
        assertEquals("Nekomata", result?.name)
    }
}
