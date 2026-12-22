package com.persona.companion.utils

import com.persona.companion.models.Dungeon
import com.persona.companion.models.Enemy

class DungeonFoes(val bosses: List<Enemy>, val minis: List<Enemy>, val shadows: List<Enemy>)

/** Kept in step with DungeonGuide in docs/dungeons.js through tests/dungeon-fixtures.json. */
object DungeonGuide {
    /** What fights here, lowest level first. */
    fun foes(dungeon: Dungeon, enemies: List<Enemy>): DungeonFoes {
        fun lives(area: String) = area.split(" / ").any { part -> dungeon.areaMatch.orEmpty().any { part.startsWith(it) } } &&
            dungeon.areaExcept.orEmpty().none { it in area }
        val here = enemies.filter { lives((it.area as String?).orEmpty()) }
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

    fun facts(d: Dungeon): String = listOfNotNull(
        d.opens?.let { if (d.deadline == it) "$it only" else if (d.deadline != null) "$it to ${d.deadline}" else "From $it" },
        d.levelMin?.let { "Level $it to ${d.levelMax}" }
    ).joinToString(", ")
}
