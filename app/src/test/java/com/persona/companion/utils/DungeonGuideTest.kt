package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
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
    fun matchesWeb() {
        val rows = JsonParser.parseString(File(root, "tests/dungeon-fixtures.json").readText()).asJsonArray.map { it.asJsonObject }
        assertTrue(rows.isNotEmpty())
        for ((game, wanted) in rows.groupBy { it.get("game").asString }) {
            val enemies = gson.fromJson(asset("enemies/${game}_enemies.json"), Array<Enemy>::class.java).sortedBy { it.level }
            val dungeons = gson.fromJson(asset("dungeons/$game.json"), Array<Dungeon>::class.java).toList()
            assertEquals(wanted.map { it.get("name").asString }, dungeons.map { it.name })
            dungeons.zip(wanted).forEach { (d, want) ->
                val foes = DungeonGuide.foes(d, enemies)
                fun names(key: String) = want.getAsJsonArray(key).map { it.asString }
                assertEquals(names("bosses"), foes.bosses.map { it.name })
                assertEquals(names("minis"), foes.minis.map { it.name })
                assertEquals(names("shadows"), foes.shadows.map { it.name })
                assertEquals("$game ${d.name}", names("weak"), (foes.bosses + foes.minis).map { DungeonGuide.weakText(game, it) })
                val best = DungeonGuide.bestElements(game, foes.shadows)
                assertEquals("$game ${d.name}", want.get("best").asString, if (best.isEmpty()) "" else DungeonGuide.bestText(best, foes.shadows.size))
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
