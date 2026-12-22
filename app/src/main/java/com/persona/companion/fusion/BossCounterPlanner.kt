package com.persona.companion.fusion

import com.persona.companion.models.Enemy
import com.persona.companion.models.Persona
import com.persona.companion.utils.ResistanceUtils

/** One Persona worth bringing to a boss fight. */
data class BossCounter(
    val persona: Persona,
    val owned: Boolean,
    val score: Int,
    /** Skills that hit the boss's weakness, e.g. "Zio (Elec)". */
    val hits: List<String>,
    /** Boss attack elements this Persona resists, nulls, repels or drains. */
    val guards: List<String>,
    /** Cheapest recipe the player can make now; only set for Personas to fuse. */
    val recipe: FusionRecipe? = null
)

/** A boss's weaknesses, attack elements and the elements it resists, nulls, repels or drains (Rs/Nu/Rp/Dr). */
data class BossFight(
    val weaknesses: List<String>,
    val attacks: List<String>,
    val blocked: Map<String, String>
)

data class BossPlan(
    val weaknesses: List<String>,
    val attackElements: List<String>,
    val levelCap: Int,
    val yours: List<BossCounter>,
    val toFuse: List<BossCounter>
)

/**
 * Ranks Personas against a boss, the same way the AI boss helper does:
 * hit its weakness, guard against what it casts, and avoid elements it blocks.
 */
object BossCounterPlanner {

    private const val WK = "Wk"
    private const val RS = "Rs"
    private const val NU = "Nu"
    private const val RP = "Rp"
    private const val DR = "Dr"
    private val IMMUNE = setOf(NU, RP, DR)
    private val NOT_AN_ATTACK = setOf("almighty", "ailment", "recovery", "support", "passive", "special")

    fun elements(gameId: String): List<String> =
        ResistanceUtils.getElementNames(gameId).filter { it != "Almighty" }

    /** Skill element as written in skill files ("Nuclear") to the affinity column name ("Nuke"). */
    fun normalizeElement(gameId: String, raw: String?): String? {
        val key = raw?.trim()?.lowercase() ?: return null
        if (key.isEmpty() || key in NOT_AN_ATTACK) return null
        val aliased = when (key) {
            "nuclear" -> "nuke"
            "electric" -> "elec"
            "psychic" -> "psy"
            "physical" -> if (gameId.startsWith("p3")) null else "phys"
            "light" -> if (gameId.startsWith("p5")) "bless" else "light"
            "dark" -> if (gameId.startsWith("p5")) "curse" else "dark"
            "bless" -> if (gameId.startsWith("p5")) "bless" else "light"
            "curse" -> if (gameId.startsWith("p5")) "curse" else "dark"
            else -> key
        } ?: return null
        return elements(gameId).firstOrNull { it.equals(aliased, ignoreCase = true) }
    }

    /** Enemy files use r = Resist and p = Repel (Persona files use s and r). */
    fun enemyAffinities(gameId: String, resists: String?): Map<String, String> {
        val cols = ResistanceUtils.getElementNames(gameId)
        val out = LinkedHashMap<String, String>()
        resists.orEmpty().forEachIndexed { i, c ->
            if (i >= cols.size) return@forEachIndexed
            val label = when (c.lowercaseChar()) {
                'w' -> WK
                's', 'r' -> RS
                'n', '_' -> NU
                'p' -> RP
                'd', 'a' -> DR
                else -> null
            }
            if (label != null && cols[i] != "Almighty") out[cols[i]] = label
        }
        return out
    }

    fun personaAffinities(persona: Persona): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        fun put(list: List<String>, label: String) = list.forEach { out[it.trim().lowercase()] = label }
        put(persona.weaknesses, WK)
        put(persona.resistances, RS)
        put(persona.nullifies, NU)
        put(persona.repels, RP)
        put(persona.absorbs, DR)
        return out
    }

    /** Element names mentioned in guide text, e.g. "Elec (all phases)" gives [Elec]. */
    fun elementsInText(gameId: String, text: String?): List<String> {
        if (text.isNullOrBlank() || text.trim().lowercase().startsWith("none")) return emptyList()
        val words = Regex("[a-zA-Z]+").findAll(text).map { it.value.lowercase() }
        val found = LinkedHashSet<String>()
        for (word in words) {
            if (word == "physical" || word == "phys") {
                if (gameId.startsWith("p3")) found += listOf("Slash", "Strike", "Pierce") else found += "Phys"
                continue
            }
            normalizeElement(gameId, word)?.let { found += it }
        }
        return found.toList()
    }

    /** The enemy entry a boss guide title refers to, e.g. "Shadow Kanji, Nice Guy & Tough Guy" to Shadow Kanji. */
    fun matchEnemy(title: String, enemies: List<Enemy>): Enemy? {
        fun norm(s: String) = s.lowercase().replace(Regex("[^a-z0-9]"), "")
        val base = title.substringBefore(" (").trim()
        val variants = mutableListOf(title, base)
        variants += base.split(Regex("\\s*(?:&|,|/| and )\\s*")).map { it.trim() }.filter { it.isNotEmpty() }
        Regex("^(.+?)['’]s Shadow$", RegexOption.IGNORE_CASE).find(base)?.let { variants += "Shadow ${it.groupValues[1]}" }
        Regex("^Shadow (.+)$", RegexOption.IGNORE_CASE).find(base)?.let { variants += "${it.groupValues[1]}'s Shadow" }
        for (v in variants) {
            val key = norm(v)
            if (key.isEmpty()) continue
            enemies.firstOrNull { norm(it.name) == key }?.let { return it }
        }
        val titleKey = norm(base)
        return enemies
            .filter { norm(it.name).length >= 4 && titleKey.contains(norm(it.name)) }
            .maxByOrNull { it.name.length }
    }

    /** What a boss is weak to, what it casts and what it blocks. Enemy data first, then the guide text. */
    fun fight(
        gameId: String,
        weaknessText: String?,
        strategyText: String?,
        enemy: Enemy?,
        skillElements: Map<String, String>
    ): BossFight {
        val enemyAff = enemyAffinities(gameId, enemy?.resists)
        val weaknesses = enemyAff.filterValues { it == WK }.keys.toList()
            .ifEmpty { elementsInText(gameId, weaknessText) }
        val attacks = LinkedHashSet<String>()
        enemy?.skills.orEmpty().forEach { skill -> normalizeElement(gameId, skillElements[skill])?.let { attacks += it } }
        if (attacks.isEmpty()) {
            // Many bosses have no skill data; their guide names what they cast
            Regex("(?i)\\b([A-Za-z]+)\\s+(?:damage|attacks?|skills?|magic|spells?)\\b")
                .findAll(strategyText.orEmpty())
                .forEach { m -> normalizeElement(gameId, m.groupValues[1])?.let { attacks += it } }
        }
        return BossFight(weaknesses, attacks.toList(), enemyAff.filterValues { it != WK })
    }

    fun plan(
        gameId: String,
        bossLevel: Int,
        weaknessText: String?,
        strategyText: String?,
        enemy: Enemy?,
        personas: List<Persona>,
        skillElements: Map<String, String>,
        owned: Set<String>,
        levelCap: Int,
        /** Cheapest recipe the player can make now, or null. Only asked for the few shown. */
        recipeFor: (Persona) -> FusionRecipe?,
        limit: Int = 3
    ): BossPlan = plan(
        gameId, fight(gameId, weaknessText, strategyText, enemy, skillElements),
        personas, skillElements, owned, levelCap, recipeFor, limit
    )

    fun plan(
        gameId: String,
        fight: BossFight,
        personas: List<Persona>,
        skillElements: Map<String, String>,
        owned: Set<String>,
        levelCap: Int,
        recipeFor: (Persona) -> FusionRecipe?,
        limit: Int = 3
    ): BossPlan {
        val weaknesses = fight.weaknesses
        val attacks = LinkedHashSet(fight.attacks)
        val blocked = fight.blocked
        val cap = levelCap.coerceIn(1, 99)
        val candidates = personas.mapNotNull { persona ->
            val level = persona.level ?: return@mapNotNull null
            if (level > cap) return@mapNotNull null
            val aff = personaAffinities(persona)
            if (attacks.any { aff[it.lowercase()] == WK }) return@mapNotNull null

            val learned = persona.skills.orEmpty().filter { (_, at) -> at <= maxOf(cap, level).toDouble() }.keys
            var score = aff.values.count { it in IMMUNE } * 4 - aff.values.count { it == WK } * 3
            val hits = weaknesses.mapNotNull { weak ->
                learned.firstOrNull { normalizeElement(gameId, skillElements[it]).equals(weak, ignoreCase = true) }
                    ?.let { "$it ($weak)" }
            }
            score += hits.size * 12
            val guards = attacks.filter { atk ->
                when (aff[atk.lowercase()]) {
                    in IMMUNE -> { score += 8; true }
                    RS -> { score += 4; true }
                    else -> false
                }
            }
            if (blocked.isNotEmpty()) {
                var usable = 0
                var hardBlocked = 0
                var resisted = 0
                for (skill in learned) {
                    val element = normalizeElement(gameId, skillElements[skill]) ?: continue
                    when (blocked[element]) {
                        RP, DR -> { score -= 7; hardBlocked++ }
                        NU -> { score -= 5; hardBlocked++ }
                        RS -> { score -= 1; resisted++ }
                        else -> usable++
                    }
                }
                score += minOf(usable, 3) * 5
                if (usable == 0 && hardBlocked > 0) score -= 25 else if (usable == 0 && resisted > 0) score -= 15
            }
            BossCounter(persona, persona.name in owned, score, hits, guards)
        }.sortedWith(compareByDescending<BossCounter> { it.score }.thenByDescending { it.persona.level ?: 0 })

        return BossPlan(
            weaknesses = weaknesses,
            attackElements = attacks.toList(),
            levelCap = cap,
            yours = candidates.filter { it.owned }.take(limit),
            toFuse = candidates.asSequence()
                .filter { !it.owned }
                .mapNotNull { c -> recipeFor(c.persona)?.let { c.copy(recipe = it) } }
                .take(limit)
                .toList()
        )
    }
}
