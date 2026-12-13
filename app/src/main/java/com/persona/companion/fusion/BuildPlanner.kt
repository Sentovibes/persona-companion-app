package com.persona.companion.fusion

import com.google.gson.JsonParser
import com.persona.companion.models.Persona

/** Where one skill in a build comes from. */
enum class SkillSource { NATURAL, LATER, INHERIT, CARD, BLOCKED }

data class BuildSlot(
    val skill: String,
    val source: SkillSource,
    val learnAt: Int?,
    val card: String?,
    val element: String
)

data class BuildReport(
    val slots: List<BuildSlot>,
    val inherited: List<String>,
    val extraNatural: List<String>,
    val warnings: List<String>
)

data class BuildSuggestion(val main: String?, val skills: List<String>)

/**
 * Plans all eight skill slots of one Persona: where each skill comes from and a suggested set
 * for a role. docs/build-planner.js mirrors this object; tests/build-planner-fixtures.json checks both.
 */
object BuildPlanner {
    const val SLOTS = 8
    const val MAX_ROUTED = 4
    val ROLES = listOf("damage", "healer", "support", "balanced")
    val ROLE_LABELS = mapOf("damage" to "Damage", "healer" to "Healer", "support" to "Support", "balanced" to "Balanced")

    private val ATTACK = setOf(
        "Slash", "Strike", "Pierce", "Phys", "Gun", "Fire", "Ice", "Elec", "Wind",
        "Light", "Dark", "Bless", "Curse", "Psy", "Nuclear", "Nuke"
    )
    private val QUOTAS = mapOf(
        "damage" to listOf("main" to 2, "boost" to 2, "charge" to 1, "other" to 1, "passive" to 2),
        "healer" to listOf("heal" to 3, "buff" to 2, "main" to 1, "passive" to 2),
        "support" to listOf("buff" to 3, "debuff" to 2, "heal" to 1, "main" to 1, "passive" to 1),
        "balanced" to listOf("main" to 2, "heal" to 2, "buff" to 1, "debuff" to 1, "boost" to 1, "passive" to 1)
    )
    private val FILL_ORDER = listOf("main", "boost", "passive", "buff", "heal", "other", "debuff", "charge")
    private val BUFF = Regex("kaja$|^Heat Riser$|^Thermopylae$|^Rebellion$|^Revolution$|^Concentrate$|^Charge$|^Tetrakarn$|^Makarakarn$", RegexOption.IGNORE_CASE)
    private val DEBUFF = Regex("nda$|^Debilitate$", RegexOption.IGNORE_CASE)
    private val CHARGE = Regex("^(Concentrate|Charge|Mind Charge|Power Charge)$", RegexOption.IGNORE_CASE)
    private val BASIC = Regex("^(Attack|Guard)$", RegexOption.IGNORE_CASE)
    private val INSTAKILL = Regex("insta-?kill|instant(ly)? kill", RegexOption.IGNORE_CASE)
    private val ELEMENT_ORDER = listOf(
        "Fire", "Ice", "Elec", "Wind", "Psy", "Nuclear", "Bless", "Curse", "Light", "Dark",
        "Phys", "Slash", "Strike", "Pierce", "Gun"
    )
    private const val SPECIAL = SkillRouteRanker.SPECIAL_SKILL_LEVEL

    private fun sameElement(a: String, b: String) = a.replace("Nuclear", "Nuke") == b.replace("Nuclear", "Nuke")
    private fun rankOf(skills: Map<String, SkillInfo>, name: String) = skills[name]?.rank ?: 0.0

    fun sourceOf(
        gameId: String, persona: Persona, skill: String,
        skills: Map<String, SkillInfo>, cards: Map<String, String>, level: Int
    ): BuildSlot {
        val at = persona.skills?.get(skill)
        val card = cards[skill]
        val element = skills[skill]?.element.orEmpty()
        if (at != null) {
            val learnAt = if (at < 1) (persona.level ?: 1) else at.toInt()
            val later = learnAt >= SPECIAL || (level > 0 && learnAt > level)
            return BuildSlot(skill, if (later) SkillSource.LATER else SkillSource.NATURAL, learnAt, card, element)
        }
        val info = skills[skill]
        if (info != null && SkillRouteRanker.canInherit(gameId, persona.inherits, info)) {
            return BuildSlot(skill, SkillSource.INHERIT, null, card, element)
        }
        if (card != null) return BuildSlot(skill, SkillSource.CARD, null, card, element)
        return BuildSlot(skill, SkillSource.BLOCKED, null, null, element)
    }

    fun report(
        gameId: String, persona: Persona, chosen: List<String>,
        skills: Map<String, SkillInfo>, cards: Map<String, String>, level: Int
    ): BuildReport {
        val slots = chosen.take(SLOTS).map { sourceOf(gameId, persona, it, skills, cards, level) }
        val inherited = slots.filter { it.source == SkillSource.INHERIT }.map { it.skill }
        val picked = chosen.toSet()
        val extraNatural = persona.skills.orEmpty().keys.filter { it !in picked }
        val warnings = mutableListOf<String>()
        if (chosen.size > SLOTS) warnings += "Only $SLOTS skills fit. The last ${chosen.size - SLOTS} are left out."
        val blocked = slots.filter { it.source == SkillSource.BLOCKED }.map { it.skill }
        if (blocked.isNotEmpty()) warnings += "It can't learn ${blocked.joinToString(", ")}: not natural, not inheritable and no skill card."
        if (inherited.size > MAX_ROUTED) warnings += "${inherited.size} inherited skills: plan them in two fusions or use skill cards for some."
        if (extraNatural.isNotEmpty() && slots.size + extraNatural.size > SLOTS) {
            warnings += "It also learns ${extraNatural.size} skill${if (extraNatural.size == 1) "" else "s"} you didn't pick. Forget them as they come."
        }
        return BuildReport(slots, inherited, extraNatural, warnings)
    }

    fun mainElement(gameId: String, persona: Persona, skills: Map<String, SkillInfo>): String? {
        var best: String? = null
        for (s in persona.skills.orEmpty().keys) {
            val e = skills[s]?.element ?: continue
            if (e in ATTACK && (best == null || rankOf(skills, s) > rankOf(skills, best))) best = s
        }
        if (best != null) return skills[best]?.element
        return ELEMENT_ORDER.firstOrNull { SkillRouteRanker.canInherit(gameId, persona.inherits, SkillInfo(it, 1.0)) }
    }

    fun kindOf(name: String, element: String, main: String?, effect: String = ""): String? {
        if (BASIC.matches(name)) return null
        if (INSTAKILL.containsMatchIn(effect)) return null
        if (element == "Recovery" || element == "Healing") return "heal"
        if (element == "Support") {
            if (CHARGE.matches(name)) return "charge"
            if (DEBUFF.containsMatchIn(name)) return "debuff"
            if (BUFF.containsMatchIn(name)) return "buff"
            return "support"
        }
        if (element == "Passive") {
            if (main != null && Regex("^${main.replace("Nuclear", "Nu(?:ke|clear)")} (Boost|Amp)$").matches(name)) return "boost"
            return "passive"
        }
        if (element in ATTACK) return if (main != null && sameElement(element, main)) "main" else "other"
        return null
    }

    fun suggest(
        gameId: String, persona: Persona, role: String,
        skills: Map<String, SkillInfo>, cards: Map<String, String>, level: Int,
        availableAt: Map<String, Int> = emptyMap()
    ): BuildSuggestion {
        val main = mainElement(gameId, persona, skills)
        val quotas = QUOTAS[role] ?: QUOTAS.getValue("balanced")
        fun usable(name: String): Boolean {
            val src = sourceOf(gameId, persona, name, skills, cards, level)
            if (src.source == SkillSource.BLOCKED || src.source == SkillSource.LATER) return false
            // Inherited or card skills: only those some Persona at your level already learns
            if (src.source != SkillSource.NATURAL && level > 0 && (availableAt[name] ?: Int.MAX_VALUE) > level) return false
            return true
        }
        val natural = persona.skills.orEmpty().keys
        val byKind = LinkedHashMap<String, MutableList<String>>()
        for ((name, info) in skills) {
            val kind = kindOf(name, info.element, main, info.effect) ?: continue
            if (!usable(name)) continue
            byKind.getOrPut(kind) { mutableListOf() }.add(name)
        }
        val order = compareByDescending<String> { rankOf(skills, it) }
            .thenByDescending { it in natural }
            .thenComparator { a, b -> localeCompare(a, b) }
        byKind.values.forEach { it.sortWith(order) }
        val picked = mutableListOf<String>()
        val otherElements = mutableSetOf<String>()
        for ((kind, count) in quotas) {
            var n = 0
            for (name in byKind[kind].orEmpty()) {
                if (n >= count || picked.size >= SLOTS) break
                if (name in picked) continue
                if (kind == "other") {
                    val e = skills[name]?.element.orEmpty()
                    if (!otherElements.add(e)) continue
                }
                picked += name; n++
            }
        }
        for (kind in FILL_ORDER) {
            for (name in byKind[kind].orEmpty()) {
                if (picked.size >= SLOTS) break
                if (name !in picked) picked += name
            }
        }
        return BuildSuggestion(main, picked)
    }

    /** Matches JavaScript's localeCompare for the plain names in the data: case-insensitive first. */
    private fun localeCompare(a: String, b: String): Int {
        val c = a.compareTo(b, ignoreCase = true)
        return if (c != 0) c else a.compareTo(b)
    }

    /** Lowest Persona level that learns each skill. */
    fun availability(personas: Collection<Persona>): Map<String, Int> {
        val out = HashMap<String, Int>()
        for (p in personas) {
            val lvl = p.level ?: 1
            for ((s, at) in p.skills.orEmpty()) {
                val whenAt = if (at < 1) lvl else maxOf(lvl, at.toInt())
                if (whenAt < SPECIAL && (out[s] == null || whenAt < out.getValue(s))) out[s] = whenAt
            }
        }
        return out
    }

    /** Skill card locations by skill name, from an items file. */
    fun cardsFrom(json: String): Map<String, String> {
        val root = JsonParser.parseString(json.removePrefix("﻿"))
        val arr = when {
            root.isJsonArray -> root.asJsonArray
            root.isJsonObject && root.asJsonObject.get("items")?.isJsonArray == true -> root.asJsonObject.getAsJsonArray("items")
            else -> return emptyMap()
        }
        val out = LinkedHashMap<String, String>()
        for (el in arr) {
            if (!el.isJsonObject) continue
            val o = el.asJsonObject
            val name = o.get("name")?.takeIf { it.isJsonPrimitive }?.asString ?: continue
            if (o.get("category")?.takeIf { it.isJsonPrimitive }?.asString != "Skill Card") continue
            if (name !in out) out[name] = (o.get("location")?.takeIf { it.isJsonPrimitive }?.asString?.takeUnless { it.isEmpty() } ?: "Skill card").substringBefore('\n')
        }
        return out
    }
}
