package com.persona.companion.utils

import com.persona.companion.fusion.BossCounterPlanner
import com.persona.companion.fusion.BossFight
import com.persona.companion.fusion.FightMember
import com.persona.companion.models.Dungeon
import com.persona.companion.models.DungeonLoot
import com.persona.companion.models.DungeonStep
import com.persona.companion.models.Enemy

class DungeonFoes(val bosses: List<Enemy>, val minis: List<Enemy>, val shadows: List<Enemy>)

/** Kept in step with DungeonGuide in docs/dungeons.js through tests/dungeon-fixtures.json. */
object DungeonGuide {
    private fun lives(dungeon: Dungeon, enemy: Enemy): Boolean {
        val area = (enemy.area as String?).orEmpty()
        return area.split(" / ").any { part -> dungeon.areaMatch.orEmpty().any { part.startsWith(it) } } &&
            dungeon.areaExcept.orEmpty().none { it in area }
    }

    /** What fights here, lowest level first. */
    fun foes(dungeon: Dungeon, enemies: List<Enemy>): DungeonFoes {
        val here = enemies.filter { lives(dungeon, it) }
            .sortedWith(compareBy<Enemy> { it.level }.thenBy { it.name })
        return DungeonFoes(
            bosses = here.filter { it.isBoss },
            minis = here.filter { it.isMiniBoss && !it.isBoss },
            shadows = here.filter { !it.isBoss && !it.isMiniBoss }
        )
    }

    fun weaknesses(gameId: String, enemy: Enemy): List<String> =
        ResistanceUtils.getWeaknesses((enemy.resists as String?).orEmpty(), gameId).filter { it != "Almighty" }

    /** A fight with several parts or forms often has its weaknesses there and none of its own. */
    fun weakText(gameId: String, enemy: Enemy): String {
        val weak = weaknesses(gameId, enemy)
        if (weak.isNotEmpty()) return "Weak to ${weak.joinToString(", ")}"
        val forms = enemy.phases.orEmpty().map { it.resists as String? } + enemy.parts.orEmpty().map { it.resists as String? }
        return if (forms.any { r -> ResistanceUtils.getWeaknesses(r.orEmpty(), gameId).any { it != "Almighty" } }) "Weakness varies" else "No weakness"
    }

    /** Elements that hit the most ordinary enemies here, with how many are weak to each. */
    fun bestElements(gameId: String, shadows: List<Enemy>): List<Pair<String, Int>> =
        shadows.flatMap { weaknesses(gameId, it) }.groupingBy { it }.eachCount().toList().sortedByDescending { it.second }.take(4)

    /** "Elec hits 5 of 14 enemies, Wind 4" */
    fun bestText(best: List<Pair<String, Int>>, total: Int): String =
        best.mapIndexed { i, (element, weak) -> if (i == 0) "$element hits $weak of $total enemies" else "$element $weak" }.joinToString(", ")

    /** Where the saved day stands: before it opens, open now, or past the deadline. Empty when that is unknown. */
    fun status(dungeon: Dungeon, today: String?): String {
        val at = DayPlanner.ordinal(today.orEmpty()) ?: return ""
        val opens = DayPlanner.ordinal(dungeon.opens.orEmpty()) ?: return ""
        fun days(n: Int) = "$n ${if (n == 1) "day" else "days"}"
        if (at < opens) return "Opens in ${days(opens - at)}"
        val ends = DayPlanner.ordinal(dungeon.deadline.orEmpty()) ?: return "Open now"
        if (at > ends) return "Deadline passed"
        return if (at == ends) "Open now, last day" else "Open now, ${days(ends - at)} left"
    }

    /** Elements the most enemies attack with. */
    fun attackElements(gameId: String, shadows: List<Enemy>, skillElements: Map<String, String>): List<String> =
        shadows.flatMap { e -> (e.skills as List<String>?).orEmpty().mapNotNull { BossCounterPlanner.normalizeElement(gameId, skillElements[it]) }.distinct() }
            .groupingBy { it }.eachCount().toList().sortedByDescending { it.second }.take(3).map { it.first }

    /** What to plan a team for: the elements that hit most enemies, and the two they use most. */
    fun fight(best: List<Pair<String, Int>>, attacks: List<String>) = BossFight(best.map { it.first }, attacks.take(2), emptyMap())

    /** "Ryuji Sakamoto hits Elec, but is weak to Wind" */
    fun mateText(m: FightMember): String = m.name +
        (if (m.hits.isEmpty()) "" else " hits ${m.hits.joinToString(", ")}") +
        (if (m.weakTo.isEmpty()) "" else "${if (m.hits.isEmpty()) "" else ", but"} is weak to ${m.weakTo.joinToString(", ")}")

    /** The day to plan the team for: the saved day while the dungeon is open, else the day it opens. */
    fun planDay(dungeon: Dungeon, today: String?): String? {
        val at = DayPlanner.ordinal(today.orEmpty()) ?: return dungeon.opens
        val opens = DayPlanner.ordinal(dungeon.opens.orEmpty()) ?: return today
        val ends = DayPlanner.ordinal(dungeon.deadline.orEmpty())
        return if (at >= opens && (ends == null || at <= ends)) today else dungeon.opens
    }

    /** A level in the middle of the dungeon, for players who have not saved theirs. */
    fun middleLevel(dungeon: Dungeon): Int = ((dungeon.levelMin ?: 99) + (dungeon.levelMax ?: 99) + 1) / 2

    private val NOT_SLUG = Regex("[^a-z0-9]+")
    fun slug(text: String): String = text.lowercase().replace(NOT_SLUG, "-").removePrefix("-").removeSuffix("-")

    /** How a finished area is saved, the same on the web: p5r|kamoshida-s-palace|central-hall-2f */
    fun stepKey(gameId: String, dungeon: Dungeon, step: DungeonStep): String = "$gameId|${slug(dungeon.name)}|${slug(step.title)}"

    private val ZONES = Regex(",\\s*(?=[A-Z][a-z]{2,})")
    private val FLOORS = Regex("(\\d+)(?:-(\\d+))?")

    /** Which enemies live on the floors of one step. Empty for steps without floors or a [DungeonStep.zone]. */
    fun stepShadows(dungeon: Dungeon, step: DungeonStep, shadows: List<Enemy>): List<Enemy> {
        if (step.floors == null && step.zone == null) return emptyList()
        val from = step.floors?.firstOrNull() ?: 0
        val to = step.floors?.lastOrNull() ?: 0
        fun onFloors(part: String) = part.split(ZONES).any { zone ->
            (step.zone == null || zone.startsWith(step.zone)) && (step.floors == null || FLOORS.findAll(zone).any { m ->
                val first = m.groupValues[1].toInt()
                first <= to && (m.groupValues[2].toIntOrNull() ?: first) >= from
            })
        }
        return shadows.filter { e ->
            (e.area as String?).orEmpty().split(" / ").any { part -> dungeon.areaMatch.orEmpty().any { part.startsWith(it) } && onFloors(part) }
        }
    }

    /** The enemy a fight means. A guardian often shares its name with an ordinary enemy of later floors. */
    fun fightEnemy(dungeon: Dungeon, step: DungeonStep, name: String, enemies: List<Enemy>): Enemy? {
        val known = enemies.filter { it.name == name }
        val list = known.filter { lives(dungeon, it) }.ifEmpty { known }
        val onFloors = stepShadows(dungeon, step, list).toSet()
        val door = "Monad Door" in step.title
        return list.minWithOrNull(compareBy({ e ->
            (if (("Monad Door" in (e.area as String?).orEmpty()) == door) 0 else 4) + (if (e in onFloors) 0 else 2) + (if (e.isBoss || e.isMiniBoss) 0 else 1)
        }, { it.level }))
    }

    /** Everything to pick up, with the area it is in. */
    fun allLoot(dungeon: Dungeon): List<Pair<DungeonLoot, String?>> =
        dungeon.steps.orEmpty().flatMap { s -> s.loot.orEmpty().map { it to s.title } } + dungeon.loot.orEmpty().map { it to null }

    /** Where the player is in a dungeon. [daysLeft] is null without a deadline. */
    data class Place(val dungeon: Dungeon, val done: Int, val total: Int, val next: String, val daysLeft: Int?)

    /** The dungeon to go on with on a day: open and not finished, the nearest deadline first, else the newest. */
    fun current(gameId: String, dungeons: List<Dungeon>, today: String, ticks: Set<String>): Place? {
        val at = DayPlanner.ordinal(today) ?: return null
        return dungeons.mapNotNull { d ->
            val opens = DayPlanner.ordinal(d.opens.orEmpty()) ?: return@mapNotNull null
            val ends = DayPlanner.ordinal(d.deadline.orEmpty())
            if (d.aigis == true || d.answer == true || at < opens || (ends != null && at > ends)) return@mapNotNull null
            val steps = d.steps.orEmpty()
            val left = steps.filter { stepKey(gameId, d, it) !in ticks }
            if (left.isEmpty()) null else opens to Place(d, steps.size - left.size, steps.size, left[0].title, ends?.minus(at))
        }.sortedWith(compareBy<Pair<Int, Place>>({ it.second.daysLeft ?: Int.MAX_VALUE }, { -it.first })).firstOrNull()?.second
    }

    fun facts(d: Dungeon): String = listOfNotNull(
        d.opens?.let { if (d.deadline == it) "$it only" else if (d.deadline != null) "$it to ${d.deadline}" else "From $it" },
        d.levelMin?.let { "Level $it to ${d.levelMax}" }
    ).joinToString(", ")
}
