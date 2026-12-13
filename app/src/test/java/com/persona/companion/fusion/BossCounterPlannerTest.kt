package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.Enemy
import com.persona.companion.models.Persona
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class BossCounterPlannerTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "app/src/main/assets/data").exists() }
    private val data = File(root, "app/src/main/assets/data")
    private fun read(path: String) = File(data, path).readText().removePrefix("﻿")

    private fun personas(path: String): List<Persona> {
        val type = TypeToken.getParameterized(Map::class.java, String::class.java, Persona::class.java).type
        val map: Map<String, Persona> = Gson().fromJson(read(path), type)
        return map.map { (name, p) -> p.copy(name = name, isP5Data = path.contains("persona5/")) }
    }

    private fun enemies(path: String): List<Enemy> =
        Gson().fromJson(read(path), TypeToken.getParameterized(List::class.java, Enemy::class.java).type)

    private fun skillElements(path: String): Map<String, String> =
        JsonParser.parseString(read(path)).asJsonObject.entrySet().associate { (_, v) ->
            v.asJsonObject.get("name").asString to v.asJsonObject.get("element").asString
        }

    @Test
    fun enemyCodesReadResistAndRepel() {
        // Enemy files: r = Resist, p = Repel
        val aff = BossCounterPlanner.enemyAffinities("p5r", "-w-wr---rw")
        assertEquals("Rs", aff["Elec"])
        assertEquals("Wk", aff["Gun"])
        assertEquals("Rp", BossCounterPlanner.enemyAffinities("p5r", "-----p----")["Wind"])
    }

    @Test
    fun p4UppercaseResistIsRead() {
        val p = Persona(name = "Test", resists = "--nw-SS-")
        assertEquals(listOf("Light", "Dark"), p.resistances)
    }

    @Test
    fun matchesGuideTitlesToEnemies() {
        val p4g = enemies("enemies/p4g_enemies.json")
        assertNotNull(BossCounterPlanner.matchEnemy("Yosuke's Shadow", p4g))
        val p5r = enemies("enemies/p5r_enemies.json")
        val kamoshida = BossCounterPlanner.matchEnemy("Shadow Kamoshida (Asmodeus / Captain Kamoshida)", p5r)
        assertTrue(kamoshida?.name.orEmpty().contains("Kamoshida"))
    }

    @Test
    fun yosukesShadowWantsElecWithinLevel() {
        val list = personas("persona4/golden_personas.json")
        val enemy = BossCounterPlanner.matchEnemy("Yosuke's Shadow", enemies("enemies/p4g_enemies.json"))
        val plan = BossCounterPlanner.plan(
            gameId = "p4g", bossLevel = 3, weaknessText = "Elec (Weak)", strategyText = "",
            enemy = enemy, personas = list, skillElements = skillElements("skills/p4g_skills.json"),
            owned = setOf("Izanagi"), levelCap = 8, recipeFor = { if (it.name != "Izanagi") FusionRecipe(listOf(it)) else null }
        )
        assertEquals(listOf("Elec"), plan.weaknesses)
        assertTrue(plan.toFuse.isNotEmpty())
        assertTrue(plan.toFuse.all { (it.persona.level ?: 99) <= 8 })
        assertTrue("an Elec user should rank first", plan.toFuse.first().hits.any { "Elec" in it })
        // Yosuke's Shadow casts Wind, which Izanagi is weak to, so it is left out
        assertTrue("Wind" in plan.attackElements)
        assertTrue(plan.yours.none { it.persona.name == "Izanagi" })
    }

    @Test
    fun personasWeakToTheBossAttacksAreSkipped() {
        val list = personas("persona5/royal_personas.json")
        val plan = BossCounterPlanner.plan(
            gameId = "p5r", bossLevel = 30, weaknessText = "None", strategyText = "It spams heavy Fire attacks.",
            enemy = null, personas = list, skillElements = skillElements("skills/p5r_skills.json"),
            owned = emptySet(), levelCap = 30, recipeFor = { FusionRecipe(listOf(it)) }
        )
        assertEquals(listOf("Fire"), plan.attackElements)
        assertTrue(plan.toFuse.none { "Fire" in it.persona.weaknesses })
    }
}
