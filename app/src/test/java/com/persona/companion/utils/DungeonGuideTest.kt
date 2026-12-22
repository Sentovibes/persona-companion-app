package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.data.SeriesData
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.models.Dungeon
import com.persona.companion.models.Enemy
import com.persona.companion.models.SpoilerDates
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Checks the dungeon guides against tests/dungeon-fixtures.json, which the web tests also use. */
class DungeonGuideTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/dungeon-fixtures.json").exists() }
    private fun asset(path: String) = File(root, "app/src/main/assets/data/$path").readText().removePrefix("\uFEFF")

    @Test
    fun todayMatchesWeb() {
        val rows = JsonParser.parseString(File(root, "tests/dungeon-today-fixtures.json").readText()).asJsonArray.map { it.asJsonObject }
        assertTrue(rows.isNotEmpty())
        for ((game, wanted) in rows.groupBy { it.get("game").asString }) {
            val dungeons = gson.fromJson(asset("dungeons/$game.json"), Array<Dungeon>::class.java).toList()
            val ticks = dungeons.flatMapIndexed { i, d -> d.steps!!.filterIndexed { n, _ -> i == 0 || n == 0 }.map { DungeonGuide.stepKey(game, d, it) } }.toSet()
            for (want in wanted) {
                val day = want.get("day").asString
                val at = DungeonGuide.current(game, dungeons, day, if (want.get("ticked").asBoolean) ticks else emptySet())
                fun text(key: String) = want.get(key).takeIf { !it.isJsonNull }?.asString
                assertEquals("$game $day", text("name"), at?.dungeon?.name)
                assertEquals("$game $day", text("next"), at?.next)
                assertEquals("$game $day", text("daysLeft"), at?.daysLeft?.toString())
                assertEquals("$game $day", want.get("done").asInt to want.get("total").asInt, (at?.done ?: 0) to (at?.total ?: 0))
            }
        }
    }

    @Test
    fun matchesWeb() {
        val rows = JsonParser.parseString(File(root, "tests/dungeon-fixtures.json").readText()).asJsonArray.map { it.asJsonObject }
        assertTrue(rows.isNotEmpty())
        for ((game, wanted) in rows.groupBy { it.get("game").asString }) {
            val enemies = gson.fromJson(asset("enemies/${game}_enemies.json"), Array<Enemy>::class.java).sortedBy { it.level }
            val dungeons = gson.fromJson(asset("dungeons/$game.json"), Array<Dungeon>::class.java).toList()
            assertEquals(wanted.map { it.get("name").asString }, dungeons.map { it.name })
            val skillPath = SeriesData.findGame(game.take(2), game)!!.skillPath!!.removePrefix("data/")
            val elements = SkillRouteRanker.parseSkillInfo(asset(skillPath)).mapValues { it.value.element }
            dungeons.zip(wanted).forEach { (d, want) ->
                val foes = DungeonGuide.foes(d, enemies)
                fun names(key: String) = want.getAsJsonArray(key).map { it.asString }
                assertEquals(names("bosses"), foes.bosses.map { it.name })
                assertEquals(names("minis"), foes.minis.map { it.name })
                assertEquals(names("shadows"), foes.shadows.map { it.name })
                assertEquals("$game ${d.name}", names("weak"), (foes.bosses + foes.minis).map { DungeonGuide.weakText(game, it) })
                val best = DungeonGuide.bestElements(game, foes.shadows)
                assertEquals("$game ${d.name}", want.get("best").asString, if (best.isEmpty()) "" else DungeonGuide.bestText(best, foes.shadows.size))
                assertEquals("$game ${d.name}", names("attacks"), DungeonGuide.attackElements(game, foes.shadows, elements))
                assertEquals(want.get("level").asInt, DungeonGuide.middleLevel(d))
                assertEquals(want.get("day").takeIf { !it.isJsonNull }?.asString, DungeonGuide.planDay(d, "9/20"))
                assertEquals(want.get("loot").asInt, DungeonGuide.allLoot(d).size)
                val steps = want.getAsJsonArray("steps").map { it.asJsonObject }
                assertEquals(steps.map { it.get("key").asString }, d.steps!!.map { DungeonGuide.stepKey(game, d, it) })
                d.steps!!.zip(steps).forEach { (step, w) ->
                    assertTrue(step.actions.isNotEmpty())
                    assertEquals("$game ${step.title}", w.getAsJsonArray("shadows").map { it.asString }, DungeonGuide.stepShadows(d, step, foes.shadows).map { it.name })
                    assertEquals("$game ${step.title}", w.getAsJsonArray("fights").map { it.asString },
                        step.fights.orEmpty().map { f -> DungeonGuide.fightEnemy(d, step, f.enemy, enemies)!!.let { "${it.name} ${it.level}" } })
                }
                for ((day, text) in want.getAsJsonObject("status").entrySet()) {
                    assertEquals("$game ${d.name} $day", text.asString, DungeonGuide.status(d, day.takeIf { it != "none" }))
                }
            }
        }
    }

    @Test
    fun lateDungeonsStayHiddenUntilTheyOpen() {
        val late = Dungeon("Late", opens = "1/13", spoiler = true)
        fun guard(day: String?, revealed: Set<String> = emptySet(), on: Boolean = true) =
            SpoilerGuard(on, emptyMap<String, SpoilerDates>(), listOfNotNull(day?.let { "p5r" to it }).toMap(), revealed)
        assertTrue(guard(null).hidesDungeon("p5r", late))
        assertTrue(guard("1/12").hidesDungeon("p5r", late))
        assertFalse(guard("1/13").hidesDungeon("p5r", late))
        assertFalse(guard(null, on = false).hidesDungeon("p5r", late))
        assertFalse(guard(null, setOf(SpoilerGuard.dungeonKey("p5r", "Late"))).hidesDungeon("p5r", late))
        assertFalse(guard(null).hidesDungeon("p5r", late.copy(spoiler = null)))
    }
}
