package com.persona.companion.fusion

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.FusionPuzzle
import com.persona.companion.models.Persona
import com.persona.companion.models.PlaythroughProgress
import com.persona.companion.models.PlaythroughRequest
import com.persona.companion.models.PuzzleStreak
import com.persona.companion.models.Request
import com.persona.companion.data.SeriesData
import com.persona.companion.utils.PlaythroughRecap
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.time.LocalDate

/** Checks the daily puzzles with the app's own fusion engine, and the shared rules against tests/puzzle-fixtures.json. */
class DailyPuzzleTest {
    private val gson = Gson()
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/puzzle-fixtures.json").exists() }
    private fun asset(path: String) = File(root, "app/src/main/assets/$path").readText().removePrefix("\uFEFF")
    private val fixtures = JsonParser.parseString(File(root, "tests/puzzle-fixtures.json").readText()).asJsonObject
    private val games = SeriesData.allSeries.flatMap { it.games }

    private fun personas(path: String): List<Persona> = JsonParser.parseString(asset(path)).asJsonObject.entrySet()
        .map { (name, v) -> gson.fromJson(v, Persona::class.java).copy(name = name) }.sortedBy { it.level ?: 0 }

    /** The fewest fusions from [hand] to [target], trying every order. */
    private fun fewest(hand: List<String>, target: String, fuse: (String, String) -> String?): Int? {
        var states = setOf(hand.toSet())
        for (depth in 1 until hand.size) {
            val next = mutableSetOf<Set<String>>()
            for (cards in states) {
                val list = cards.toList()
                for (i in list.indices) for (j in i + 1 until list.size) {
                    val made = fuse(list[i], list[j]) ?: continue
                    if (made in cards) continue
                    if (made == target) return depth
                    next += cards - list[i] - list[j] + made
                }
            }
            states = next
        }
        return null
    }

    @Test
    fun everyPuzzleHasItsBestScore() {
        for (game in games) {
            val pool = DailyPuzzle.pool(game.id, personas(game.dataPath))
            val byName = pool.associateBy { it.name }
            val engine = FusionCalculator(
                FusionData.parseChart(asset(FusionData.chartPath(game.id)!!))!!, pool,
                FusionData.parseSpecials(asset(FusionData.specialPath(game.id)!!)),
                FusionData.isTriangular(game.id), FusionData.gemPath(game.id)?.let { FusionData.parseGems(asset(it)) }
            )
            val memo = HashMap<Set<String>, String?>()
            val fuse = { a: String, b: String ->
                memo.getOrPut(setOf(a, b)) { engine.fuse(listOf(byName.getValue(a), byName.getValue(b)))?.name }
            }
            val puzzles = gson.fromJson(asset("data/puzzles/${game.id}.json"), Array<FusionPuzzle>::class.java)
            assertEquals(364, puzzles.size)
            puzzles.forEachIndexed { day, p ->
                assertEquals("${game.id} day $day", p.steps.size, fewest(p.hand, p.target, fuse))
                val end = p.steps.fold(p.hand) { cards, (a, b) ->
                    assertTrue("${game.id} day $day", a in cards && b in cards)
                    DailyPuzzle.handAfter(cards, listOf(listOf(a, b, fuse(a, b)!!)))
                }
                assertTrue("${game.id} day $day", p.target in end)
            }
        }
    }

    @Test
    fun rulesMatchWeb() {
        for (row in fixtures.getAsJsonArray("days").map { it.asJsonObject }) {
            val (y, m, d) = row.getAsJsonArray("date").map { it.asInt }
            assertEquals(row.get("index").asInt, DailyPuzzle.dayIndex(LocalDate.of(y, m, d)))
        }
        for (row in fixtures.getAsJsonArray("streaks").map { it.asJsonObject }) {
            val saved = row.get("saved").takeIf { !it.isJsonNull }?.let { gson.fromJson(it, PuzzleStreak::class.java) }
            val day = row.get("day").asInt
            assertEquals(gson.fromJson(row.get("after"), PuzzleStreak::class.java), DailyPuzzle.streakAfter(saved, day))
            assertEquals(row.get("live").asInt, DailyPuzzle.liveStreak(saved, day))
        }
        for (row in fixtures.getAsJsonArray("shares").map { it.asJsonObject }) {
            val a = row.getAsJsonArray("args")
            assertEquals(row.get("text").asString, DailyPuzzle.shareText(a[0].asInt, a[1].asString, a[2].asInt, a[3].asInt))
        }
    }

    @Test
    fun recapMatchesWeb() {
        for (row in fixtures.getAsJsonArray("recaps").map { it.asJsonObject }) {
            val id = row.get("game").asString
            val game = games.first { it.id == id }
            val saved = row.getAsJsonObject("progress")
            val done = saved.getAsJsonArray("requests").map { PlaythroughRequest(id, it.asString) }.toSet()
            val progress = gson.fromJson(saved, PlaythroughProgress::class.java).copy(completedRequests = done, completedQuests = emptySet(), pinnedSocialLinks = emptySet())
            val requests = gson.fromJson(asset(game.requestPath!!), Array<Request>::class.java)
                .filter { id != "p5" || it.royalOnly != true }.map { it.name }
            val want = row.getAsJsonObject("stats")
            val got = PlaythroughRecap.stats(id, progress, personas(game.dataPath), requests)
            fun str(key: String) = want.get(key)?.takeIf { !it.isJsonNull }?.asString
            assertEquals(id, listOf(str("personas"), str("personasTotal"), str("strongest"), str("arcana"), str("links"), str("requests"), str("requestsTotal"), str("days"), str("date")),
                listOf("${got.personas}", "${got.personasTotal}", got.strongest, got.arcana, "${got.links}", "${got.requests}", "${got.requestsTotal}", "${got.days}", got.date))
        }
    }
}
