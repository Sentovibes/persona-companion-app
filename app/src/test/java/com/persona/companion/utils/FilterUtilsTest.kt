package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** The Persona and enemy filters, run on the real P5R data. */
class FilterUtilsTest {
    private val gson = Gson()
    private val data = generateSequence(File("").absoluteFile) { it.parentFile }
        .first { File(it, "app/src/main/assets/data").exists() }.let { File(it, "app/src/main/assets/data") }

    private val personas: List<Persona> by lazy {
        JsonParser.parseString(File(data, "persona5/royal_personas.json").readText().removePrefix("﻿")).asJsonObject
            .entrySet().map { (name, v) -> gson.fromJson(v, Persona::class.java).copy(name = name) }
    }
    private val enemies: List<Enemy> by lazy {
        gson.fromJson(File(data, "enemies/p5r_enemies.json").readText().removePrefix("﻿"), object : TypeToken<List<Enemy>>() {}.type)
    }
    private val p5Elements = ResistanceUtils.getElementNames("p5r")

    private fun personasWith(filters: PersonaFilters, skills: Map<String, String> = emptyMap()) =
        FilterUtils.filterAndSortPersonas(personas, filters, emptySet(), "p5", "p5r", p5Elements, skills)

    @Test fun personaAffinityUsesPersonaCodes() {
        // Jack Frost's affinities are "--wn------": weak to Fire, nulls Ice
        val nullIce = personasWith(PersonaFilters(affinityElement = "Ice", affinity = AffinityFilter.NULL)).map { it.name }
        assertTrue("Jack Frost" in nullIce)
        val weakFire = personasWith(PersonaFilters(affinityElement = "Fire", affinity = AffinityFilter.WEAK)).map { it.name }
        assertTrue("Jack Frost" in weakFire)
        val notWeakFire = personasWith(PersonaFilters(affinityElement = "Fire", affinity = AffinityFilter.NOT_WEAK)).map { it.name }
        assertTrue("Jack Frost" !in notWeakFire)
        assertEquals(personas.size, weakFire.size + notWeakFire.size)
        // Repel is "r" for Personas, unlike enemies where "r" means resist
        val repel = personasWith(PersonaFilters(affinityElement = "Phys", affinity = AffinityFilter.REPEL))
        assertTrue(repel.all { it.resists.toString()[0] == 'r' })
    }

    @Test fun levelRangeAndStatSort() {
        val mid = personasWith(PersonaFilters(minLevel = 20, maxLevel = 30))
        assertTrue(mid.isNotEmpty() && mid.all { (it.level ?: 0) in 20..30 })
        val open = personasWith(PersonaFilters(minLevel = 90))
        assertTrue(open.all { (it.level ?: 0) >= 90 })
        val byMagic = personasWith(PersonaFilters(sortOption = PersonaSortOption.MAGIC))
        val magic = byMagic.map { it.magic ?: it.stats?.getOrNull(1) ?: 0 }
        assertEquals(magic.sortedDescending(), magic)
    }

    @Test fun skillElementUsesTheSkillList() {
        val skills = mapOf("Bufu" to "Ice", "Agi" to "Fire")
        val ice = personasWith(PersonaFilters(skillElement = "Ice"), skills)
        assertTrue(ice.isNotEmpty() && ice.all { p -> p.skills.orEmpty().keys.any { skills[it] == "Ice" } })
    }

    @Test fun enemyKindAndAffinity() {
        val f = { filters: EnemyFilters -> FilterUtils.filterAndSortEnemies(enemies, filters, emptySet(), p5Elements, "p5", "p5r") }
        assertEquals(enemies.count { it.isBoss }, f(EnemyFilters(kind = EnemyKind.BOSSES)).size)
        assertEquals(enemies.count { !it.isBoss && !it.isMiniBoss }, f(EnemyFilters(kind = EnemyKind.SHADOWS)).size)
        val weakIce = f(EnemyFilters(affinityElement = "Ice", affinity = AffinityFilter.WEAK))
        assertTrue(weakIce.isNotEmpty() && weakIce.all { it.resists[p5Elements.indexOf("Ice")] == 'w' })
        val hp = f(EnemyFilters(sortOption = EnemySortOption.HP_DESC)).map { it.hp }
        assertEquals(hp.sortedDescending(), hp)
    }

    @Test fun activeCountIgnoresSort() {
        assertEquals(0, PersonaFilters(sortOption = PersonaSortOption.LUCK).activeCount)
        assertEquals(2, PersonaFilters(minLevel = 5, dlc = DlcFilter.HIDE).activeCount)
    }
}
