package com.persona.companion.utils

import com.persona.companion.data.Playthroughs
import com.persona.companion.models.StatGuide
import com.persona.companion.models.StatNeed

/** Compares the social stats you saved with what links ask for. Mirrors docs/social-stats.js. */
class StatCheck(val guide: StatGuide?, private val saved: Map<String, Int>, private val gameId: String) {

    /** False until one stat is raised above the level everyone starts at. */
    val tracked: Boolean = Playthroughs.STATS[gameId.take(2)].orEmpty().any { have(it) > 1 }

    fun have(stat: String): Int = saved["${gameId}_$stat"] ?: 1

    fun needsOf(link: String): List<StatNeed> = guide?.needs.orEmpty().filter { it.link == link }

    /** The first rank above [rank] that asks for a stat you don't have yet. A rank can ask for two. */
    fun nextUnmet(link: String, rank: Int): List<StatNeed> {
        val open = needsOf(link).filter { it.rank > rank && have(it.stat) < it.level }
        val first = open.minOfOrNull { it.rank }
        return open.filter { it.rank == first }
    }

    /** "Needs Charm 6, you have 3" or "Needs Guts 5 for rank 8, you have 4". Without saved stats only the need is shown. */
    fun describe(needs: List<StatNeed>): String? {
        if (needs.isEmpty()) return null
        val at = if (needs[0].rank > 1) " for rank ${needs[0].rank}" else ""
        val mine = if (tracked) ", you have ${needs.joinToString(" and ") { "${have(it.stat)}" }}" else ""
        return "Needs ${needs.joinToString(" and ") { "${it.stat} ${it.level}" }}$at$mine"
    }

    /** On Today: only a stat that stops the very next rank. An unstarted link already shows its own conditions there. */
    fun todayLine(link: String, rank: Int): String? =
        if (!tracked && rank == 0) null else describe(nextUnmet(link, rank).filter { it.rank == rank + 1 })
}
