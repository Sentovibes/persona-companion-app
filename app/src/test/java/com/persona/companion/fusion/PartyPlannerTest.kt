package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.BossGuideGame
import com.persona.companion.models.Enemy
import com.persona.companion.models.TeammateGuide
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the Android party planner against tests/party-planner-fixtures.json, which the web tests build. */
class PartyPlannerTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/party-planner-fixtures.json").exists() }
    private fun read(path: String) = File(root, path).readText().removePrefix("﻿")
    private val fixtures = JsonParser.parseString(read("tests/party-planner-fixtures.json")).asJsonObject
    private val teammates: Map<String, TeammateGuide> = Gson().fromJson(
        read("docs/data/guides/teammates.json"), object : TypeToken<Map<String, TeammateGuide>>() {}.type
    )
    private val guides: List<BossGuideGame> = Gson().fromJson(
        read("docs/data/guides/boss_guides.json"), object : TypeToken<List<BossGuideGame>>() {}.type
    )

    private fun skillElements(game: String): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        JsonParser.parseString(read("docs/data/skills/${game}_skills.json")).asJsonObject.entrySet().forEach { (_, v) ->
            val o = v.asJsonObject
            val name = o.get("name")?.takeIf { !it.isJsonNull }?.asString ?: return@forEach
            if (name !in out) out[name] = o.get("element")?.takeIf { !it.isJsonNull }?.asString.orEmpty()
        }
        return out
    }

    private fun strings(el: com.google.gson.JsonElement) = el.asJsonArray.map { it.asString }

    private fun check(game: String) {
        val skillEl = skillElements(game)
        val enemies: List<Enemy> = Gson().fromJson(read("docs/data/enemies/${game}_enemies.json"), object : TypeToken<List<Enemy>>() {}.type)
        val bosses = guides.first { it.gameId == game }.bosses
        val expected = fixtures.getAsJsonArray(game)
        assertEquals("$game bosses", expected.size(), bosses.size)
        bosses.forEachIndexed { i, boss ->
            val e = expected[i].asJsonObject
            val label = "$game ${boss.name}"
            val enemy = BossCounterPlanner.matchEnemy(boss.name, enemies)
            val fight = BossCounterPlanner.fight(game, boss.weaknesses, boss.strategy + " " + boss.buildPrep, enemy, skillEl)
            val plan = PartyPlanner.plan(game, teammates[game], boss, fight, skillEl, boss.level, bosses)
            assertEquals("$label dungeon", e.get("dungeon").asString, PartyPlanner.dungeonOf(boss.location))
            assertEquals("$label weak", strings(e.get("weak")), fight.weaknesses)
            assertEquals("$label attacks", strings(e.get("attacks")), fight.attacks)
            assertEquals("$label solo", e.get("solo").asBoolean, plan.solo)
            assertEquals("$label available", strings(e.get("available")), plan.members.filter { it.available }.map { it.name })
            assertEquals("$label bring", strings(e.get("bring")), plan.bring)
            val skills = e.getAsJsonObject("skills")
            plan.members.filter { it.name in plan.bring }.forEach { m ->
                assertEquals("$label ${m.name}", strings(skills.get(m.name)), m.skills.map { it.name })
            }
        }
    }

    @Test fun p3fes() = check("p3fes")
    @Test fun p3p() = check("p3p")
    @Test fun p3r() = check("p3r")
    @Test fun p4() = check("p4")
    @Test fun p4g() = check("p4g")
    @Test fun p5() = check("p5")
    @Test fun p5r() = check("p5r")
}
