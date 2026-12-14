package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonArray
import com.google.gson.JsonParser
import com.persona.companion.models.ItemData
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the Android shop guide against tests/shops-fixtures.json, which the web tests build. */
class ShopsTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/shops-fixtures.json").exists() }
    private val fixtures = JsonParser.parseString(File(root, "tests/shops-fixtures.json").readText()).asJsonObject

    private fun items(game: String) = Gson().fromJson(
        File(root, "app/src/main/assets/data/items/${game}_items.json").readText().removePrefix("﻿"),
        ItemData::class.java
    ).items

    private fun strings(array: JsonArray) = array.map { if (it.isJsonNull) "" else it.asString }

    private fun check(game: String) {
        val list = items(game)
        val expected = fixtures.getAsJsonObject(game)
        val guide = Shops.guide(game, list)
        val shops = expected.getAsJsonArray("shops")
        assertEquals("$game shops", shops.size(), guide.size)
        shops.forEachIndexed { i, element ->
            val want = element.asJsonObject
            val got = guide[i]
            assertEquals("$game title", want.get("title").asString, got.title)
            val groups = want.getAsJsonArray("groups").map { g -> g.asJsonArray.let { it[0].asString to it[1].asInt } }
            assertEquals("$game ${got.title} groups", groups, got.groups.map { it.title to it.entries.size })
            val first = want.getAsJsonArray("first").map { strings(it.asJsonArray) }
            val gotFirst = got.groups.map { g ->
                val e = g.entries.first()
                listOf(e.item.name, e.needs.joinToString(", ") { "${it.name} x${it.count}" }, e.note)
            }
            assertEquals("$game ${got.title} first entries", first, gotFirst)
        }
        val uses = Shops.uses(game, list)
        assertEquals("$game uses", expected.get("uses").asInt, uses.size)
        val sample = expected.getAsJsonArray("usesSample").map { pair ->
            pair.asJsonArray.let { it[0].asString to strings(it[1].asJsonArray) }
        }
        val gotSample = uses.keys.sortedWith { a, b -> a.compareTo(b) }.take(3).map { key ->
            key to uses.getValue(key).map { "${it.shop}: ${it.count} for ${it.item}" }
        }
        assertEquals("$game uses sample", sample, gotSample)
    }

    @Test fun p3fes() = check("p3fes")
    @Test fun p3p() = check("p3p")
    @Test fun p3r() = check("p3r")
    @Test fun p4() = check("p4")
    @Test fun p4g() = check("p4g")
    @Test fun p5() = check("p5")
    @Test fun p5r() = check("p5r")

    @Test fun episodeAigisTrades() {
        val main = items("p3r")
        val aigis = Gson().fromJson(
            File(root, "app/src/main/assets/data/items/p3r_aigis_items.json").readText().removePrefix("\uFEFF"),
            ItemData::class.java
        ).items.map { it.copy(gameId = "p3r", episodeAigis = true) }
        val all = main + aigis
        assertEquals(main.size, Shops.forStory(all, false).size)
        val story = Shops.forStory(all, true)
        val overlap = aigis.count { a -> main.any { it.name == a.name } }
        assertEquals(main.size - overlap + aigis.size, story.size)
        assertEquals(true, story.first { it.name == "Metatronius" }.episodeAigis)
        val guide = Shops.guide("p3r", aigis)
        assertEquals(listOf("Police Station", "Mayoido Antiques"), guide.map { it.title })
        assertEquals(aigis.size, guide.sumOf { s -> s.groups.sumOf { it.entries.size } })
    }
}
