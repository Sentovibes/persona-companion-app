package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.Persona
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the build planner against tests/build-planner-fixtures.json, which the web tests also use. */
class BuildPlannerTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/build-planner-fixtures.json").exists() }
    private val data = File(root, "app/src/main/assets/data")
    private val fixtures = JsonParser.parseString(File(root, "tests/build-planner-fixtures.json").readText()).asJsonObject

    private class Game(
        val personas: Map<String, Persona>,
        val skills: Map<String, SkillInfo>,
        val cards: Map<String, String>,
        val availableAt: Map<String, Int>
    )

    private val games = HashMap<String, Game>()

    private fun read(path: String) = File(data, path).readText().removePrefix("﻿")

    private fun game(id: String) = games.getOrPut(id) {
        val file = when (id) {
            "p3fes" -> "persona3/personas"
            "p3r" -> "persona3/reload_personas"
            "p4g" -> "persona4/golden_personas"
            "p5" -> "persona5/personas"
            "p5r" -> "persona5/royal_personas"
            else -> error("No data for $id")
        }
        val personas = JsonParser.parseString(read("$file.json")).asJsonObject.entrySet()
            .associate { (name, v) -> name to gson.fromJson(v, Persona::class.java).copy(name = name) }
        val items = File(data, "items/${id}_items.json")
        Game(
            personas,
            SkillRouteRanker.parseSkillInfo(read("skills/${id}_skills.json")),
            if (items.exists()) BuildPlanner.cardsFrom(items.readText()) else emptyMap(),
            BuildPlanner.availability(personas.values)
        )
    }

    @Test
    fun suggestionsMatchFixtures() {
        for (el in fixtures.getAsJsonArray("suggestions")) {
            val f = el.asJsonObject
            val id = f.get("game").asString
            val name = f.get("persona").asString
            val role = f.get("role").asString
            val g = game(id)
            val s = BuildPlanner.suggest(id, g.personas.getValue(name), role, g.skills, g.cards, f.get("level").asInt, g.availableAt)
            val expected = f.getAsJsonArray("skills").map { it.asString }
            assertEquals("$id $name $role", expected, s.skills)
            assertEquals("$id $name main", f.get("main")?.takeUnless { it.isJsonNull }?.asString, s.main)
        }
    }

    @Test
    fun reportsMatchFixtures() {
        for (el in fixtures.getAsJsonArray("reports")) {
            val f = el.asJsonObject
            val id = f.get("game").asString
            val name = f.get("persona").asString
            val g = game(id)
            val chosen = f.getAsJsonArray("chosen").map { it.asString }
            val r = BuildPlanner.report(id, g.personas.getValue(name), chosen, g.skills, g.cards, f.get("level").asInt)
            val slots = f.getAsJsonArray("slots").map { it.asJsonObject }
            assertEquals(slots.map { it.get("skill").asString }, r.slots.map { it.skill })
            assertEquals("$name sources", slots.map { it.get("source").asString }, r.slots.map { it.source.name.lowercase() })
            assertEquals("$name levels", slots.map { it.get("learnAt")?.takeUnless { j -> j.isJsonNull }?.asInt }, r.slots.map { it.learnAt })
            assertEquals("$name cards", slots.map { it.get("card")?.takeUnless { j -> j.isJsonNull }?.asString }, r.slots.map { it.card })
            assertEquals(f.getAsJsonArray("inherited").map { it.asString }, r.inherited)
            assertEquals(f.getAsJsonArray("warnings").map { it.asString }, r.warnings)
        }
    }
}
