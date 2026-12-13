package com.persona.companion.fusion

import com.persona.companion.models.BossGuideItem
import com.persona.companion.models.Teammate
import com.persona.companion.models.TeammateGuide

data class FightSkill(val name: String, val level: Double?, val how: String, val why: String)
data class AvoidSkill(val name: String, val element: String, val label: String)

data class FightMember(
    val name: String,
    val navigator: Boolean,
    val available: Boolean,
    val score: Int,
    val hits: List<String>,
    val weakTo: List<String>,
    val guards: List<String>,
    val skills: List<FightSkill>,
    val avoid: List<AvoidSkill>
)

data class PartyFightPlan(
    val cap: Int,
    val solo: Boolean,
    val dated: Boolean,
    val estimated: Boolean,
    val bring: List<String>,
    val members: List<FightMember>
)

/**
 * Which teammates to bring to a boss and the 8 skills each has by then.
 * Mirrors docs/party-planner.js; tests/party-planner-fixtures.json keeps them in step.
 */
object PartyPlanner {
    const val PARTY_SIZE = 3
    private val BLOCK_WORDS = mapOf("null" to "Nu", "absorb" to "Dr", "drain" to "Dr", "repel" to "Rp")
    private val LABELS = mapOf("Nu" to "nulls", "Dr" to "absorbs", "Rp" to "repels", "Rs" to "resists")
    private val DATE = Regex("\\b(\\d{1,2})/(\\d{1,2})\\b")

    /** "4/15" to a day count from April, so January comes after December */
    fun dayOf(text: String?): Int? {
        val m = DATE.find(text.orEmpty()) ?: return null
        val month = m.groupValues[1].toInt()
        val day = m.groupValues[2].toInt()
        if (month !in 1..12 || day !in 1..31) return null
        return ((month + 8) % 12) * 31 + day
    }

    /** "Fire (null)", "Wind (absorb)", "Elec": element and how well the member takes it */
    fun memberAffinities(gameId: String, member: Teammate): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        member.weak.orEmpty().forEach { w ->
            BossCounterPlanner.normalizeElement(gameId, w.split(' ', '(').first())?.let { out[it] = "Wk" }
        }
        member.resists.orEmpty().forEach { r ->
            val e = BossCounterPlanner.normalizeElement(gameId, r.split(' ', '(').first()) ?: return@forEach
            val word = Regex("\\((\\w+)\\)").find(r)?.groupValues?.get(1).orEmpty().lowercase()
            out[e] = BLOCK_WORDS[word] ?: "Rs"
        }
        return out
    }

    fun fightDay(boss: BossGuideItem): Int? = dayOf(boss.date) ?: dayOf(boss.location) ?: dayOf(boss.name)

    /** The teammate is who you fight: "Chie's Shadow", "Shadow Kanji", "Black Mask (Goro Akechi)" */
    fun isOpponent(boss: BossGuideItem, member: Teammate): Boolean {
        val name = boss.name.lowercase()
        val full = member.name.lowercase()
        val first = full.split(Regex("\\s+")).first()
        val title = name.substringBefore(" (")
        return name.contains("$first's shadow") || Regex("\\bshadow ${Regex.escape(first)}\\b").containsMatchIn(name) ||
            (full.contains(' ') && name.contains(full)) ||
            (first.length >= 3 && Regex("^${Regex.escape(first)}\\b").containsMatchIn(title))
    }

    /** In the party on that day: joined, and not away */
    fun inParty(member: Teammate, day: Int?): Boolean {
        val joins = dayOf(member.joins)
        val leaves = dayOf(member.leaves)
        val rejoins = dayOf(member.rejoins)
        if (day == null) return leaves == null || rejoins != null
        if (joins != null && joins > day) return false
        if (leaves != null && day >= leaves) return rejoins != null && day >= rejoins
        return true
    }

    /** An undated fight happens before the first dated fight at or above its level */
    fun estimateDay(boss: BossGuideItem, bosses: List<BossGuideItem>): Int? =
        bosses.filter { it.level >= boss.level }.mapNotNull { fightDay(it) }.minOrNull()

    private fun learnedBy(level: Double?, cap: Int) = level != null && level <= cap

    private class Skills(val skills: List<FightSkill>, val avoid: List<AvoidSkill>)

    private fun fightSkills(gameId: String, member: Teammate, fight: BossFight, skillEl: Map<String, String>, cap: Int): Skills {
        fun element(name: String) = BossCounterPlanner.normalizeElement(gameId, skillEl[name])
        val learned = member.skills.orEmpty().filter { learnedBy(it.level, cap) }
        val avoid = mutableListOf<AvoidSkill>()
        val usable = learned.filter { s ->
            val e = element(s.name)
            val b = e?.let { fight.blocked[it] }
            if (b != null && b != "Rs") { avoid += AvoidSkill(s.name, e, LABELS[b].orEmpty()); false } else true
        }
        val chosen = mutableListOf<String>()
        val why = HashMap<String, String>()
        fun take(name: String, reason: String) {
            if (chosen.size < 8 && name !in chosen) { chosen += name; why[name] = reason }
        }
        val byLevel = compareByDescending<com.persona.companion.models.TeammateSkill> { it.level ?: 0.0 }.thenBy { it.name }
        fight.weaknesses.forEach { weak ->
            usable.filter { element(it.name) == weak }.sortedWith(byLevel).take(2).forEach { take(it.name, "weak") }
        }
        member.build?.keep.orEmpty().forEach { n -> usable.firstOrNull { it.name == n }?.let { take(it.name, "build") } }
        usable.sortedWith(byLevel).forEach { take(it.name, "other") }
        val byName = member.skills.orEmpty().associateBy { it.name }
        return Skills(chosen.map { n -> FightSkill(n, byName[n]?.level, byName[n]?.how.orEmpty(), why[n].orEmpty()) }, avoid)
    }

    private class Score(val score: Int, val hits: List<String>, val weakTo: List<String>, val guards: List<String>)

    private fun score(gameId: String, member: Teammate, fight: BossFight, skillEl: Map<String, String>, cap: Int): Score {
        val aff = memberAffinities(gameId, member)
        val learned = member.skills.orEmpty().filter { learnedBy(it.level, cap) }
            .mapNotNull { BossCounterPlanner.normalizeElement(gameId, skillEl[it.name]) }
        val hits = fight.weaknesses.filter { it in learned }
        val weakTo = fight.attacks.filter { aff[it] == "Wk" }
        val guards = fight.attacks.filter { aff[it] != null && aff[it] != "Wk" }
        val open = learned.distinct().filter { val b = fight.blocked[it]; b == null || b == "Rs" }
        val shut = learned.any { val b = fight.blocked[it]; b != null && b != "Rs" }
        var total = hits.size * 12 - weakTo.size * 10 + minOf(open.size, 3) * 3
        guards.forEach { total += if (aff[it] == "Rs") 3 else 6 }
        if (open.isEmpty() && shut) total -= 15
        return Score(total, hits, weakTo, guards)
    }

    fun plan(
        gameId: String,
        guide: TeammateGuide?,
        boss: BossGuideItem,
        fight: BossFight,
        skillEl: Map<String, String>,
        level: Int,
        bosses: List<BossGuideItem>
    ): PartyFightPlan {
        val cap = level.coerceIn(1, 99)
        val members = guide?.members.orEmpty()
        val solo = Regex("(?i)\\bsolo\\b").containsMatchIn(boss.party)
        val own = fightDay(boss)
        val day = own ?: estimateDay(boss, bosses)
        val out = members.map { m ->
            val s = score(gameId, m, fight, skillEl, cap)
            val k = fightSkills(gameId, m, fight, skillEl, cap)
            FightMember(
                name = m.name,
                navigator = m.role == "Navigator",
                available = !solo && !isOpponent(boss, m) && inParty(m, day),
                score = s.score, hits = s.hits, weakTo = s.weakTo, guards = s.guards,
                skills = k.skills, avoid = k.avoid
            )
        }
        val bring = out.withIndex()
            .filter { it.value.available && !it.value.navigator }
            .sortedWith(compareByDescending<IndexedValue<FightMember>> { it.value.score }.thenBy { it.index })
            .take(PARTY_SIZE).map { it.value.name }
        return PartyFightPlan(cap, solo, solo || own != null, !solo && own == null && day != null, bring, out)
    }

    /** Boss picker groups: the dungeon part of a location */
    fun dungeonOf(location: String?): String {
        val text = location.orEmpty().replace(Regex("(?i)^[^:()]*disagree:\\s*"), "")
            .split(Regex("\\s+-\\s+|\\s*\\(|\\s+/\\s+|,|\\s+\\d+F\\b|\\s+B\\d+F\\b")).first().trim()
        return text.ifEmpty { "Other" }
    }

}
