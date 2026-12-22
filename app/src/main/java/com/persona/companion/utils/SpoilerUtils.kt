package com.persona.companion.utils

import com.persona.companion.models.SpoilerDates

/**
 * Utility to identify sensitive late-game storyline spoilers
 * for No-Spoilers Mode (Bosses, Personas, Social Links, and Quests).
 */
object SpoilerUtils {

    // Story bosses that reveal secret villains, traitors, or final deities
    private val SPOILER_BOSS_NAMES = setOf(
        // Persona 3
        "ryoji mochizuki", "jin", "takaya", "chidori", "nyx", "nyx avatar", "erebus",
        // Persona 4
        "shadow rise", "shadow mitsuo", "kunino-sagiri", "tohru adachi", "magatsu-izanagi",
        "ameno-sagiri", "marie", "kusumi-no-okami", "izanami", "izanami-no-okami",
        // Persona 5 / Royal
        "goro akechi", "crow", "loki", "robin hood", "cognitive akechi",
        "masayoshi shido", "samael", "beast of human sacrifice", "tomb of human sacrifice", "wings of human sacrifice",
        "holy grail", "yaldabaoth", "god of control",
        "takuto maruki", "azathoth", "adam kadmon", "kasumi yoshizawa", "cendrillon",
        "lavenza", "caroline & justine"
    )

    // Whole names only: "jin" is not in "Tenjin Musha", nor "crow" in "Executioner's Crown"
    private val SPOILER_BOSS_REGEX =
        Regex("\\b(?:${SPOILER_BOSS_NAMES.joinToString("|") { Regex.escape(it) }})\\b", RegexOption.IGNORE_CASE)

    // Late fights against your own party in The Answer and Episode Aigis. Exact names, as other texts mention them too
    private val PARTY_BOSS_REGEX = Regex(
        "\\?\\?\\?.*|(?:akihiko|ken|junpei|koromaru|yukari|mitsuru)(?: (?:sanada|amada|iori|takeba|kirijo))?|.*colosseo.*",
        RegexOption.IGNORE_CASE
    )

    // Personas tied to endgame/plot-twist revelations
    private val SPOILER_PERSONA_NAMES = setOf(
        "satanael", "izanagi-no-okami", "izanagi-no-okami picaro",
        "messiah", "messiah picaro", "thanatos",
        "loki", "magatsu-izanagi", "magatsu-izanagi picaro",
        "lucifer", "helel", "raoul", "hereward", "ella", "kaguya", "kaguya picaro"
    )

    // Confidants / Social Links with late-game story identities or twists
    private val SPOILER_CONFIDANT_ARCANAS = setOf(
        "jester", "hunger", "councillor", "faith", "judgment", "judgement"
    )

    private val SPOILER_CONFIDANT_CHARACTERS = setOf(
        "akechi", "goro akechi", "maruki", "takuto maruki", "adachi", "tohru adachi",
        "kasumi", "sumire", "kasumi yoshizawa", "sumire yoshizawa",
        "ryoji", "ryoji mochizuki", "pharos", "nyx"
    )

    fun isSpoilerBoss(name: String): Boolean {
        return SPOILER_BOSS_REGEX.containsMatchIn(name) || PARTY_BOSS_REGEX.matches(name.trim())
    }

    fun isSpoilerPersona(name: String): Boolean {
        val lower = name.trim().lowercase()
        return SPOILER_PERSONA_NAMES.contains(lower)
    }

    fun isSpoilerSocialLink(arcanaOrName: String, characterName: String? = null): Boolean {
        val arcanaLower = arcanaOrName.trim().lowercase()
        if (SPOILER_CONFIDANT_ARCANAS.any { arcanaLower.contains(it) }) return true
        if (SPOILER_CONFIDANT_CHARACTERS.any { arcanaLower.contains(it) }) return true
        if (!characterName.isNullOrBlank()) {
            val charLower = characterName.trim().lowercase()
            if (SPOILER_CONFIDANT_CHARACTERS.any { charLower.contains(it) }) return true
        }
        return false
    }

    /**
     * [matched] means the name lists above call it a spoiler. A date decides only when both dates
     * are known. Mirrors isSpoilerNow in docs/spoilers.js.
     */
    fun isSpoilerNow(enabled: Boolean, matched: Boolean, spoilerDate: String?, currentDate: String?): Boolean {
        if (!enabled) return false
        val today = DayPlanner.ordinal(currentDate.orEmpty())
        val at = DayPlanner.ordinal(spoilerDate.orEmpty())
        if (today == null || at == null) return matched
        return at > today
    }

    private val POSSESSIVE = Regex("""['\u2019]s\b""")
    private val NOT_WORD = Regex("""[^\p{L}\p{N}]+""")
    private val NAME_BREAK = Regex("""[&,/]""")

    private fun words(text: String): List<String> =
        text.lowercase().replace(POSSESSIVE, "").split(NOT_WORD).filter { it.isNotEmpty() }

    /**
     * Boss guides use longer titles than the enemy list, so match on words. A name the title spells out in full wins,
     * the longest one first: "Goro Akechi (Confidant Duel)" is the Duel, not Goro Akechi. Otherwise the latest date.
     */
    fun guideSpoilerDate(title: String, bosses: Map<String, String>): String? {
        val all = words(title).toSet()
        val parts = title.substringBefore('(').split(NAME_BREAK).map { words(it) }.filter { it.isNotEmpty() }
        return bosses.entries
            .mapNotNull { (name, date) ->
                val own = words(name)
                when {
                    all.containsAll(own) -> own.size to date
                    parts.any { own.containsAll(it) } -> 0 to date
                    else -> null
                }
            }
            .maxWithOrNull(compareBy({ it.first }, { DayPlanner.ordinal(it.second) ?: 0 }))
            ?.second
    }
}

/** What No Spoilers Mode hides right now, given each game's saved in-game date. */
class SpoilerGuard(
    val enabled: Boolean,
    private val dates: Map<String, SpoilerDates>,
    val currentDays: Map<String, String>,
    private val revealed: Set<String> = emptySet()
) {
    companion object {
        /** Keys for spoilers the player has revealed; saved by UserPreferences.revealSpoiler. */
        fun bossKey(gameId: String, name: String) = "boss|$gameId|${name.trim().lowercase()}"
        fun guideKey(gameId: String, title: String) = "guide|$gameId|${title.trim().lowercase()}"
        fun linkKey(gameId: String, arcana: String) = "link|$gameId|${arcana.trim().lowercase()}"
        fun dungeonKey(gameId: String, name: String) = "dungeon|$gameId|${name.trim().lowercase()}"
        fun itemKey(gameId: String, title: String) = "item|$gameId|${title.trim().lowercase()}"
        fun answersKey(gameId: String, arcana: String, rank: String) =
            "answers|$gameId|${arcana.trim().lowercase()}|${rank.trim().lowercase()}"
    }

    fun isRevealed(key: String): Boolean = key in revealed

    /** Search results that only carry a spoiler flag. */
    fun hidesFlagged(gameId: String, title: String, flagged: Boolean): Boolean =
        enabled && flagged && itemKey(gameId, title) !in revealed

    fun hidesBoss(gameId: String, name: String): Boolean =
        bossKey(gameId, name) !in revealed && SpoilerUtils.isSpoilerNow(enabled, SpoilerUtils.isSpoilerBoss(name), dates[gameId]?.bosses?.get(name), currentDays[gameId])

    fun hidesBossGuide(gameId: String, title: String): Boolean =
        guideKey(gameId, title) !in revealed && SpoilerUtils.isSpoilerNow(
            enabled,
            SpoilerUtils.isSpoilerBoss(title),
            SpoilerUtils.guideSpoilerDate(title, dates[gameId]?.bosses.orEmpty()),
            currentDays[gameId]
        )

    /** Party members who join later in the story, until your saved day reaches their join date. */
    fun hidesTeammate(gameId: String, teammate: com.persona.companion.models.Teammate): Boolean =
        SpoilerUtils.isSpoilerNow(enabled, teammate.spoiler == true, teammate.joins, currentDays[gameId])

    /** Late dungeons, until your saved day reaches the day they open. */
    fun hidesDungeon(gameId: String, dungeon: com.persona.companion.models.Dungeon): Boolean =
        dungeonKey(gameId, dungeon.name) !in revealed &&
            SpoilerUtils.isSpoilerNow(enabled, dungeon.spoiler == true, dungeon.opens, currentDays[gameId])

    /** A late dungeon named as the place to get a Persona, until your saved day reaches the day it opens. */
    fun hidesPlace(gameId: String, place: String): Boolean =
        com.persona.companion.fusion.FusionList.lateDay(gameId, place)
            ?.let { SpoilerUtils.isSpoilerNow(enabled, true, it, currentDays[gameId]) } == true

    /** Only links the name lists match are ever hidden. */
    fun hidesLink(gameId: String, arcana: String, characterName: String? = null): Boolean =
        linkKey(gameId, arcana) !in revealed &&
            SpoilerUtils.isSpoilerSocialLink(arcana, characterName) &&
            SpoilerUtils.isSpoilerNow(enabled, true, dates[gameId]?.links?.get(arcana), currentDays[gameId])
}
