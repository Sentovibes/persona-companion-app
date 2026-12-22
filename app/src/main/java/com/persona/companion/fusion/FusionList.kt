package com.persona.companion.fusion

import com.google.gson.JsonObject
import com.persona.companion.models.Enemy
import com.persona.companion.models.FusionListStep

/**
 * Several Personas you want, one list of what to get, buy and fuse, in order.
 * Mirrors docs/fusion-list.js: tests/fusion-list-fixtures.json checks both.
 */
object FusionList {
    const val MAX_TARGETS = 8

    // A level that is too high or a link that is not maxed, then a Persona nobody can tell you how to get.
    // Both only end up in a list when there is no other way.
    private const val BLOCKED = 1_000_000_000L
    private const val NOWHERE = 1_000_000_000_000L

    val STARTERS = mapOf("p3" to "Orpheus", "p4" to "Izanagi", "p5" to "Arsene")

    /** Games whose list of places leaves nothing out. */
    val COMPLETE = setOf("p3r", "p5", "p5r")

    /** Dungeons whose name gives the story away, with the day they open. No Spoilers Mode hides them until then. */
    private val LATE = mapOf(
        "p4g" to mapOf("Heaven" to "11/6", "Magatsu Inaba" to "12/8", "Yomotsu Hirasaka" to "3/20"),
        "p5" to mapOf("Shido's Palace" to "11/25", "Depths of Mementos" to "12/24", "Qliphoth" to "12/24"),
        "p5r" to mapOf("Cruiser" to "11/25", "Depths" to "12/24", "Qliphoth" to "12/24", "Laboratory" to "1/13")
    )

    fun price(level: Int): Long = 27L * level * level + 120L * level + 2000

    // A fusion counts for more than buying its result: fusing the same Persona again and again to save
    // a little yen makes a list nobody wants to follow.
    private fun work(level: Int): Long = 15000 + price(level)

    fun lateDay(gameId: String, place: String): String? =
        LATE[gameId]?.entries?.firstOrNull { it.key in place }?.value

    private val LINK = Regex("""^Maxed\s+(Social Link|Confidant|Teammate Link):\s*(.+?)\s+(?:Rank\s+10|Max Link)$""", RegexOption.IGNORE_CASE)

    /** What a locked Persona asks for, in a few words: "Max the Death link". */
    fun unlockText(unlock: String, linkWord: String): String {
        LINK.find(unlock)?.let { m ->
            val (kind, who) = m.destructured
            return if (kind.startsWith("Teammate", ignoreCase = true)) "Max $who's link" else "Max the $who $linkWord"
        }
        val story = unlock.replace(Regex("""^[^:]*:\s*"""), "")
        return if (story.startsWith("Clear ") || story.startsWith("Cleared ")) story.replace(Regex("^Cleared "), "Clear ")
        else "Reach " + story.replace(Regex("^Unlocked "), "the ")
    }

    /** Where each Persona joins you: a shadow to negotiate with, or the first dungeon whose Shuffle Time has it. */
    fun places(gameId: String, enemies: List<Enemy>, negotiation: JsonObject?): Map<String, String> {
        val out = LinkedHashMap<String, String>()
        fun put(name: String?, text: String) {
            if (!name.isNullOrEmpty() && name !in out) out[name] = text
        }
        when (gameId) {
            "p5", "p5r" -> enemies.filter { !it.isBoss && !it.isMiniBoss }.forEach { put(it.persona_name, "${it.name}, ${it.area}") }
            "p3r", "p4g" -> negotiation?.getAsJsonObject(gameId.take(2))?.getAsJsonArray("dungeon_personas")?.forEach { d ->
                val dungeon = d.asJsonObject.get("dungeon").asString
                d.asJsonObject.getAsJsonArray("personas")?.forEach { p ->
                    val persona = p.asJsonObject
                    put(persona.get("name").asString, if (gameId == "p4g") "${dungeon.substringBefore(" (")} ${persona.get("floor").asString}" else dungeon)
                }
            }
        }
        return out
    }

    data class Item(val name: String, val level: Int, val special: Boolean, val locked: Boolean)

    class Data(val list: List<Item>, val at: Map<String, Int>, val ways: List<List<IntArray>>, val getting: LongArray)

    /**
     * What the planner works on. [recipes] are lists of ingredients and [places] says where to get a Persona.
     * [complete] when places leaves nothing out.
     */
    fun prepare(personas: List<Item>, recipes: Map<String, List<List<String>>>, places: Map<String, String>, complete: Boolean): Data {
        val list = personas.sortedBy { it.name }
        val at = list.withIndex().associate { (i, p) -> p.name to i }
        val ways = list.map { p ->
            recipes[p.name].orEmpty().map { it.sorted() }.filter { r -> r.all { it in at } }
                .sortedBy { it.joinToString("|") }.map { r -> IntArray(r.size) { at.getValue(r[it]) } }
        }
        // Going out to get a Persona. Without a known place it had better be an easy one.
        val getting = LongArray(list.size) { i ->
            val p = list[i]
            when {
                p.name in places -> 20000 + 2 * price(p.level)
                complete || p.special || p.locked -> NOWHERE + price(p.level)
                else -> 40000 + 15 * price(p.level)
            }
        }
        return Data(list, at, ways, getting)
    }

    private fun fusing(p: Item, registered: Boolean): Long = work(p.level) + if (p.locked && !registered) BLOCKED else 0

    class Solution(val cost: LongArray, val way: IntArray)

    /** The best way to have one of each Persona, for a player at [cap] who has registered [owned]. */
    fun solve(data: Data, cap: Int, owned: Set<Int>): Solution {
        val list = data.list
        val high = LongArray(list.size) { if (list[it].level > cap) BLOCKED else 0 }
        val cost = LongArray(list.size) { high[it] + if (it in owned) price(list[it].level) else data.getting[it] }
        val start = cost.copyOf()
        val extra = LongArray(list.size) { high[it] + fusing(list[it], it in owned) }
        fun sum(i: Int, r: IntArray): Long {
            var total = extra[i]
            for (k in r) total += cost[k]
            return total
        }
        do {
            var changed = false
            for (i in list.indices) for (r in data.ways[i]) {
                val total = sum(i, r)
                if (total < cost[i]) {
                    cost[i] = total
                    changed = true
                }
            }
        } while (changed)
        // Costs are settled, so the choice no longer depends on the order they were found in
        val way = IntArray(list.size) { i -> if (cost[i] < start[i]) data.ways[i].indexOfFirst { sum(i, it) == cost[i] } else -1 }
        return Solution(cost, way)
    }

    private class Plan(val steps: MutableList<FusionListStep>, val owned: MutableSet<Int>, var weight: Long = 0) {
        fun copy() = Plan(steps.toMutableList(), owned.toMutableSet(), weight)
    }

    /** Adds the steps for one target to a plan. Everything obtained along the way is registered from then on. */
    private fun add(data: Data, plan: Plan, target: Int, cap: Int) {
        val list = data.list
        val best = solve(data, cap, plan.owned)
        fun obtain(i: Int): List<String> {
            val p = list[i]
            val high = if (p.level > cap) BLOCKED else 0
            val registered = i in plan.owned
            if (registered && (best.way[i] < 0 || price(p.level) + high <= best.cost[i])) {
                plan.weight += price(p.level) + high
                return listOf("buy", p.name)
            }
            if (best.way[i] < 0) {
                plan.weight += high + data.getting[i]
                plan.steps += FusionListStep("get", p.name)
            } else {
                val from = data.ways[i][best.way[i]].map { obtain(it) }
                plan.weight += high + fusing(p, registered)
                plan.steps += FusionListStep("fuse", p.name, from)
            }
            plan.owned += i
            return listOf("have", p.name)
        }
        if (obtain(target)[0] == "buy") plan.steps += FusionListStep("buy", list[target].name, target = true)
        else plan.steps[plan.steps.lastIndex] = plan.steps.last().copy(target = true)
    }

    /** Every order of 0..n-1, the plainest first. */
    private fun orders(n: Int): List<List<Int>> {
        val out = mutableListOf<List<Int>>()
        fun go(rest: List<Int>, done: List<Int>) {
            if (rest.isEmpty()) out += done
            for (x in rest) go(rest - x, done + x)
        }
        go((0 until n).toList(), emptyList())
        return out
    }

    private class Wanted(val i: Int, val cap: Int, val level: Int)

    /**
     * The list for [targets]. [owned] are the registered Personas and [level] is the player's, 0 for not set.
     * A target above that level is planned for the day the player reaches it. [keep] are steps to add on to.
     */
    fun build(data: Data, targets: List<String>, owned: Collection<String>, level: Int, keep: List<FusionListStep> = emptyList()): List<FusionListStep> {
        val wanted = targets.distinct().mapNotNull { data.at[it] }.take(MAX_TARGETS)
            .map { Wanted(it, maxOf(level, data.list[it].level), data.list[it].level) }
            .sortedWith(compareBy({ it.cap }, { it.level }, { it.i }))
        val registered = (owned + keep.map { it.name }).mapNotNull { data.at[it] }
        fun fresh() = Plan(keep.toMutableList(), registered.toMutableSet())
        var best: Plan? = null
        if (wanted.size <= 4) {
            for (order in orders(wanted.size)) {
                if (order.zipWithNext().any { (a, b) -> wanted[a].cap > wanted[b].cap }) continue
                val plan = fresh()
                order.forEach { add(data, plan, wanted[it].i, wanted[it].cap) }
                if (best == null || plan.weight < best.weight) best = plan
            }
        } else {
            // Too many orders to try them all: always take the target that is cheapest next
            var soFar = fresh()
            val left = wanted.toMutableList()
            while (left.isNotEmpty()) {
                val (plan, next) = left.filter { it.cap == left[0].cap }
                    .map { w -> soFar.copy().also { add(data, it, w.i, w.cap) } to w }
                    .minBy { it.first.weight }
                soFar = plan
                left -= next
            }
            best = soFar
        }
        return best?.steps.orEmpty()
    }

    /** [room] is how many Personas you hold at most, [level] the highest level the list asks for. */
    data class Totals(val yen: Long, val buys: Int, val gets: Int, val fusions: Int, val room: Int, val level: Int)

    /** What the list adds up to. */
    fun totals(steps: List<FusionListStep>, levelOf: (String) -> Int): Totals {
        var yen = 0L
        var buys = 0
        var room = 0
        var needs = 0
        val gets = steps.count { it.kind == "get" }
        // What you go out for comes first, so it sits in your stock until it is used
        var held = gets
        for (s in steps) {
            needs = maxOf(needs, levelOf(s.name))
            val bought = if (s.kind == "buy") listOf(s.name) else s.from.orEmpty().filter { it[0] == "buy" }.map { it[1] }
            for (n in bought) {
                yen += price(levelOf(n))
                buys++
                needs = maxOf(needs, levelOf(n))
            }
            held += bought.size
            room = maxOf(room, held)
            if (s.kind == "fuse") held += 1 - s.from.orEmpty().size
        }
        return Totals(yen, buys, gets, steps.count { it.kind == "fuse" }, room, needs)
    }
}
