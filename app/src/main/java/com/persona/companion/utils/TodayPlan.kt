package com.persona.companion.utils

import com.google.gson.JsonParser
import com.persona.companion.data.Playthroughs
import com.persona.companion.models.EndingGuide
import com.persona.companion.models.EndingLink
import com.persona.companion.models.EndingStep
import com.persona.companion.models.LinkRules
import com.persona.companion.models.LinkTarget
import com.persona.companion.models.SocialLink
import com.persona.companion.models.TodayPrefs

/** What an ending still asks of a link: the words for it, and whether it is too late. */
data class EndingNeed(val text: String, val late: Boolean)

/**
 * Customize Today: which sections show, who to aim for, and the ending to work towards.
 * docs/today-plan.js mirrors this, and tests/today-plan-cases.json keeps them in step. Change both together.
 */
object TodayPlan {
    val SECTIONS = listOf(
        "guide" to "Guide text", "ending" to "Your ending", "upcoming" to "Coming up", "answers" to "Class, exam and quiz answers",
        "crosswords" to "Crosswords", "dungeon" to "Dungeon", "route" to "Suggested for this day", "forecast" to "Running out of time",
        "links" to "Who is free", "requests" to "Requests"
    )

    private val UNSAFE = Regex("[<>\"`]")
    private val ROMANCE = Regex("""\bRomance\b|"Rank [\d.]+ Lovers"|Lovers route""")
    private val PLANNABLE = Regex("daytime|evening", RegexOption.IGNORE_CASE)
    private const val ENDING_WHY = "Needed for your ending"

    private fun plain(value: String?) = !value.isNullOrBlank() && value.length <= 160 && !UNSAFE.containsMatchIn(value)

    /** Saved settings and backups can hold anything, even nulls Kotlin does not expect, so only what makes sense is kept. */
    @Suppress("USELESS_CAST")
    fun clean(prefs: TodayPrefs?): TodayPrefs {
        fun list(values: List<String>?) = (values as List<String?>?).orEmpty().filterNotNull().filter(::plain).distinct()
        fun one(value: String?) = value?.takeIf(::plain).orEmpty()
        if (prefs == null) return TodayPrefs()
        val ids = SECTIONS.map { it.first }
        return TodayPrefs(list(prefs.hidden).filter { it in ids }, list(prefs.goals), one(prefs.romance), list(prefs.deadlinesOff), one(prefs.ending))
    }

    /** "p5r_today", or "p3p_femc_today" for a route in P3P */
    fun isSavedKey(key: String): Boolean {
        val game = key.removeSuffix("_today")
        return key != game && (game == "p3p_male" || game == "p3p_femc" || (game != "p3p" && game in Playthroughs.GAMES))
    }

    /** How many settings differ from the defaults, for the button. */
    fun count(prefs: TodayPrefs) = listOf(
        prefs.hidden.isNotEmpty(), prefs.goals.isNotEmpty(), prefs.romance.isNotEmpty(), prefs.deadlinesOff.isNotEmpty(), prefs.ending.isNotEmpty()
    ).count { it }

    fun shows(prefs: TodayPrefs, section: String) = section !in prefs.hidden

    /** A goal or the romance counts like a pinned link, even at rank 0. */
    fun aims(prefs: TodayPrefs, arcana: String) = arcana in prefs.goals || (prefs.romance.isNotEmpty() && prefs.romance == arcana)

    private fun applies(only: String?, protagonist: String?) = only == null || only == protagonist

    fun targetKey(t: LinkTarget) = "${t.arcana}|${t.rank}|${t.protagonist.orEmpty()}"

    fun endings(all: List<EndingGuide>, protagonist: String?) = all.filter { applies(it.protagonist, protagonist) }

    fun chosenEnding(all: List<EndingGuide>, prefs: TodayPrefs, protagonist: String?): EndingGuide? =
        if (prefs.ending.isEmpty()) null else endings(all, protagonist).find { it.id == prefs.ending }

    fun endingLinks(ending: EndingGuide?, protagonist: String?): List<EndingLink> = ending?.links.orEmpty().filter { applies(it.protagonist, protagonist) }

    fun endingName(ending: EndingGuide, noSpoilers: Boolean) = ending.safeName?.takeIf { noSpoilers } ?: ending.name

    /** The game's own deadlines plus the ending's. When both name the same rank, the earlier date wins. */
    fun rules(base: LinkRules?, ending: EndingGuide?): LinkRules? {
        if (base == null || ending == null) return base
        val targets = base.targets.toMutableList()
        ending.links.forEach { l ->
            val at = targets.indexOfFirst { it.arcana == l.arcana && it.rank == l.rank && it.protagonist.orEmpty() == l.protagonist.orEmpty() }
            if (at < 0) targets += LinkTarget(l.arcana, l.rank, l.by, ENDING_WHY, l.protagonist)
            else if ((DayPlanner.ordinal(l.by) ?: return@forEach) < (DayPlanner.ordinal(targets[at].by) ?: return@forEach)) {
                targets[at] = targets[at].copy(by = l.by, why = ENDING_WHY)
            }
        }
        return base.copy(targets = targets)
    }

    /** Time warnings without the deadlines that are switched off. The ending's own always stay. */
    fun warnings(found: List<LinkForecastItem>, prefs: TodayPrefs, base: LinkRules?, ending: EndingGuide?, protagonist: String?): List<LinkForecastItem> {
        val needed = endingLinks(ending, protagonist)
        val off = base?.targets.orEmpty().filter { t ->
            applies(t.protagonist, protagonist) && targetKey(t) in prefs.deadlinesOff && needed.none { it.arcana == t.arcana && it.rank == t.rank }
        }
        return found.filterNot { f -> off.any { it.arcana == f.arcana && it.rank == f.goal && it.by == f.by } }
    }

    /** An ending's steps from a date on, soonest first. */
    fun endingSteps(ending: EndingGuide?, date: String): List<EndingStep> {
        val today = DayPlanner.ordinal(date) ?: return emptyList()
        return ending?.steps.orEmpty().mapNotNull { s -> DayPlanner.ordinal(s.date)?.let { s to it } }
            .filter { it.second >= today }.sortedBy { it.second }.map { it.first }
    }

    fun endingNeed(link: EndingLink, rank: Int, date: String): EndingNeed {
        if (rank >= link.rank) return EndingNeed("Rank ${link.rank} reached", false)
        val late = (DayPlanner.ordinal(date) ?: 0) > (DayPlanner.ordinal(link.by) ?: Int.MAX_VALUE)
        return EndingNeed(if (late) "Rank ${link.rank} was due by ${link.by}" else "Rank ${link.rank} by ${link.by}. You have rank $rank", late)
    }

    /** Pinned, a goal, the romance, or needed for the ending. */
    fun wanted(prefs: TodayPrefs, ending: EndingGuide?, protagonist: String?, isPinned: (String) -> Boolean): (String) -> Boolean {
        val needed = endingLinks(ending, protagonist).map { it.arcana }.toSet()
        return { isPinned(it) || aims(prefs, it) || it in needed }
    }

    /**
     * With goals set, only those, the romance, the ending's links and pinned ones stay.
     * Goals that are not in this game's list are left out, so an old setting can't empty the page.
     */
    fun visible(names: List<String>, prefs: TodayPrefs, isPinned: (String) -> Boolean, ending: EndingGuide?, protagonist: String?): List<String> =
        if (prefs.goals.none { it in names }) names else names.filter(wanted(prefs, ending, protagonist, isPinned))

    /** Links whose data offers a romance: a "Romance" or "Lovers" route, not the word in dialogue. Reads the raw link file, as the web app does. */
    fun romanceArcana(linksJson: String?): List<String> {
        val root = runCatching { JsonParser.parseString(linksJson.orEmpty().removePrefix("\uFEFF")).asJsonObject }.getOrNull() ?: return emptyList()
        return root.entrySet().filter { (arcana, value) -> !arcana.startsWith("EXTRA:") && ROMANCE.containsMatchIn(value.toString()) }.map { it.key }
    }

    /** Links you spend time with. The rest follow the story, so aiming for them would change nothing. */
    fun plannable(links: List<SocialLink>) = links.filter { PLANNABLE.containsMatchIn(it.details?.timeOfDay.orEmpty()) }
}
