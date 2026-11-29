package com.persona.companion.utils

import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Persona

object ArcanaUnlockUtils {

    private val MAX_LINK_REGEX = Regex(
        pattern = """Maxed\s+(?:Social Link|Confidant):\s*([A-Za-z ]+?)\s+Rank\s+10""",
        option = RegexOption.IGNORE_CASE
    )

    /**
     * Returns the Arcana name required to be maxed (Rank 10) to fuse this Persona,
     * or null if it is not an Arcana Ultimate Persona.
     */
    fun getRequiredMaxArcana(persona: Persona): String? {
        val unlock = persona.unlock?.trim().orEmpty()
        if (unlock.isEmpty()) return null
        val match = MAX_LINK_REGEX.find(unlock) ?: return null
        return match.groupValues.getOrNull(1)?.trim()?.takeIf { it.isNotEmpty() }
    }

    /**
     * Checks whether a Persona's Max Social Link / Confidant requirement is satisfied.
     * Personas without a Max Link unlock requirement always return true.
     */
    fun isArcanaUnlocked(
        persona: Persona,
        gameId: String,
        maxedKeys: Set<String>,
        userPrefs: UserPreferences
    ): Boolean {
        val requiredArcana = getRequiredMaxArcana(persona) ?: return true
        return isArcanaMaxed(requiredArcana, userPrefs.getSocialLinkKey(gameId, ""), maxedKeys)
    }

    /**
     * False when the game's Social Link list has no entry the user could mark as maxed.
     * P4 and P4G have no Judgement entry.
     */
    fun isArcanaTrackable(persona: Persona, gameId: String): Boolean {
        val requiredArcana = getRequiredMaxArcana(persona) ?: return true
        return !(gameId in setOf("p4", "p4g") && canonicalArcana(requiredArcana) == "judgement")
    }

    internal fun isArcanaMaxed(
        requiredArcana: String,
        keyPrefix: String,
        maxedKeys: Set<String>
    ): Boolean {
        val required = canonicalArcana(requiredArcana)
        return maxedKeys.any { key ->
            key.startsWith(keyPrefix, ignoreCase = true) &&
                canonicalArcana(key.substring(keyPrefix.length)) == required
        }
    }

    // Link data uses "Hanged-Man", "Hanged Man" and "Strength (Soccer)"; unlock text uses "Hanged" and "Strength".
    private fun canonicalArcana(arcana: String): String {
        val base = arcana.substringBefore('(').replace('-', ' ').trim().lowercase()
        return when (base) {
            "hanged man" -> "hanged"
            "wheel of fortune" -> "fortune"
            else -> base
        }
    }
}
