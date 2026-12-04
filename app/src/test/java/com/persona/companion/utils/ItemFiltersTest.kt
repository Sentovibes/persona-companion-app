package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.ItemData
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks the Android item filters against tests/item-filters-fixtures.json, which the web tests build. */
class ItemFiltersTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "tests/item-filters-fixtures.json").exists() }
    private val fixtures = JsonParser.parseString(File(root, "tests/item-filters-fixtures.json").readText()).asJsonObject

    private fun items(game: String) = Gson().fromJson(
        File(root, "app/src/main/assets/data/items/${game}_items.json").readText().removePrefix("﻿"),
        ItemData::class.java
    ).items

    private fun check(game: String) {
        val list = items(game)
        val want = fixtures.getAsJsonObject(game)
        val strings = { key: String -> want.getAsJsonArray(key).map { it.asString } }
        val names = { f: ItemFilter -> ItemFilters.apply(list, f).map { it.name } }
        val equips = ItemFilters.equipChoices(list)
        assertEquals("$game equip", strings("equip"), equips)
        val sources = want.getAsJsonObject("sources").entrySet().associate { it.key to it.value.asInt }
        assertEquals("$game sources", sources, ItemFilters.sourceChoices(list).associate { (k, _) -> k to names(ItemFilter(source = k)).size })
        assertEquals("$game attack", strings("topAttack"), names(ItemFilter(category = "Weapon", sort = ItemSort.ATTACK)).take(3))
        assertEquals("$game defense", strings("topDefense"), names(ItemFilter(category = "Armor", sort = ItemSort.DEFENSE)).take(3))
        assertEquals("$game cheapest", strings("cheapest"), names(ItemFilter(category = "Consumable", sort = ItemSort.PRICE_ASC)).take(3))
        assertEquals("$game first equip", want.get("firstEquip").asInt, if (equips.isEmpty()) 0 else names(ItemFilter(equip = equips[0])).size)
    }

    @Test fun p3fes() = check("p3fes")
    @Test fun p3p() = check("p3p")
    @Test fun p3r() = check("p3r")
    @Test fun p4() = check("p4")
    @Test fun p4g() = check("p4g")
    @Test fun p5() = check("p5")
    @Test fun p5r() = check("p5r")
}
