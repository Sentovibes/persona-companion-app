package com.persona.companion.utils

import com.google.gson.Gson
import com.persona.companion.models.Enemy
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class EnemyScanTest {
    private val games = listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")
    private fun enemies(game: String): List<Enemy> =
        Gson().fromJson(File("src/main/assets/data/enemies/${game}_enemies.json").readText().removePrefix("\uFEFF"), Array<Enemy>::class.java).toList()
    private val party = listOf("Yukari Takeba", "Junpei Iori", "Ken Amada", "Koromaru", "Akihiko Sanada", "Mitsuru Kirijo")

    private fun EnemyScan.names(vararg lines: String) = hits(lines.toList()).map { it.name }

    @Test
    fun `every enemy is found by the name the game shows`() {
        games.forEach { game ->
            val all = enemies(game)
            val scan = EnemyScan(all)
            all.flatMap { e -> EnemyScan.aliases(e).filter { '(' !in it }.map { it to e } }.distinct().forEach { (name, e) ->
                listOf(name, name.uppercase(), "Lv 8 $name 120").forEach { line ->
                    val hits = scan.names(line)
                    assertEquals("$game: $line", 1, hits.size)
                    assertTrue("$game: $line found $hits", SearchText.flat(hits[0]) == SearchText.flat(name))
                }
                assertTrue("$game: $name", scan.entries(name).any { it.enemy.name == e.name } || scan.entries(name).size == 4)
            }
        }
    }

    @Test
    fun `one misread letter almost never gives another enemy`() {
        val swaps = listOf("o" to "0", "l" to "I", "i" to "1", "s" to "5", "m" to "rn", "b" to "8", "e" to "c", "a" to "o", "u" to "v")
        var right = 0; var missed = 0
        val wrong = mutableSetOf<String>()
        games.forEach { game ->
            val scan = EnemyScan(enemies(game))
            enemies(game).map { it.name }.distinct().filter { '(' !in it }.forEach { name ->
                swaps.forEach { (from, to) ->
                    val at = name.lowercase().indexOf(from)
                    if (at >= 0) {
                        val read = name.replaceRange(at, at + from.length, to)
                        val got = scan.names(read)
                        if (got.map(SearchText::flat) == listOf(SearchText.flat(name))) right++ else if (got.isEmpty()) missed++ else wrong += "$game: $read -> $got"
                    }
                }
            }
        }
        println("scan: right $right, missed $missed, wrong ${wrong.size} $wrong")
        assertTrue("wrong: $wrong", wrong.size * 200 < right)
        assertTrue("right $right, missed $missed", right > missed * 12)
    }

    @Test
    fun `battle menus and party names are not enemies`() {
        val screen = arrayOf("ATTACK GUARD ITEM PERSONA SKILL TACTICS ESCAPE", "Lv 12 HP 230 SP 104", "WEAK CRITICAL MISS RESIST NULL DRAIN REPEL",
            "All-Out Attack 1 MORE BATON PASS", "Yukari 104 Junpei 120 Ken 88 Koromaru 99 Akihiko Mitsuru", "Confirm Back Analyze Target All Enemies",
            "Fire Ice Elec Wind Light Dark Slash Strike Pierce", "Agi Bufu Zio Garu Dia Tarukaja Rakukaja", "Next Turn Theurgy Shift Rush")
        games.forEach { game -> assertEquals(game, emptyList<String>(), EnemyScan(enemies(game), party).names(*screen)) }
    }

    @Test
    fun `P5 enemies answer to both names`() {
        val scan = EnemyScan(enemies("p5r"))
        assertEquals(listOf("Pixie"), scan.names("PIXIE"))
        assertEquals("Pixie", scan.entries("Beguiling Girl").single().enemy.persona_name)
        assertEquals("Beguiling Girl", scan.entries("Pixie").first().enemy.name)
    }

    @Test
    fun `same-named enemies with the same affinities share one entry`() {
        val scan = EnemyScan(enemies("p3r"))
        val repeated = enemies("p3r").groupBy { it.name }.maxByOrNull { it.value.size }!!
        val entries = scan.entries(repeated.key)
        assertEquals(entries.size, entries.map { it.enemy.resists }.distinct().size)
        assertTrue(entries.sumOf { it.places.size } > 1)
    }

    @Test
    fun `a guessed name needs two frames and names stay until newer ones come`() {
        val tracker = EnemyScan.Tracker(keep = 2)
        fun hit(name: String, exact: Boolean) = ScanMatcher.Hit(name, exact, name)
        assertEquals(emptyMap<String, Boolean>(), tracker.frame(listOf(hit("A", false)), 0))
        assertEquals(emptyMap<String, Boolean>(), tracker.frame(listOf(hit("A", false)), 9_000))
        assertEquals(mapOf("A" to false), tracker.frame(listOf(hit("A", false)), 9_500))
        assertEquals(listOf("B", "A"), tracker.frame(listOf(hit("B", true)), 10_000).keys.toList())
        assertEquals(listOf("B", "A"), tracker.frame(emptyList(), 60_000).keys.toList())
        val after = tracker.frame(listOf(hit("C", true)), 61_000)
        assertEquals(listOf("C", "B"), after.keys.toList())
        // Coming back from an enemy's page picks up where it was
        assertEquals(listOf("D", "C"), EnemyScan.Tracker(after, keep = 2).frame(listOf(hit("C", true), hit("D", true)), 62_000).keys.toList())
        assertEquals(mapOf("E" to false, "F" to true), tracker.picture(listOf(hit("E", false), hit("F", true)), 63_000))
        assertEquals(listOf("E", "F"), tracker.frame(emptyList(), 63_500).keys.toList())
    }
}
