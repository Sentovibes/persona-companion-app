package com.persona.companion.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** P3R has two compendiums: the main story and Episode Aigis. Screens follow this choice. */
object EpisodeMode {
    const val AIGIS_PERSONAS = "data/persona3/aigis_personas.json"
    private const val KEY = "p3r_aigis"

    var isAigis by mutableStateOf(false)
        private set

    fun load(context: Context) {
        isAigis = AppPreferences(context).getSettings().showEpisodeAigis && prefs(context).getBoolean(KEY, false)
    }

    fun set(context: Context, aigis: Boolean) {
        prefs(context).edit().putBoolean(KEY, aigis).apply()
        load(context)
    }

    /** Episode Aigis has its own compendium, so its registered Personas are kept apart from the main story. */
    fun ownedId(seriesId: String, gameId: String, name: String): String = ownedPrefix(seriesId, gameId) + name

    fun ownedPrefix(seriesId: String, gameId: String): String =
        "${seriesId}_${gameId}_" + if (gameId == "p3r" && isAigis) "aigis:" else ""

    /** Key for the player's level in the skill planner. */
    fun levelKey(gameId: String): String = if (gameId == "p3r" && isAigis) "p3r_aigis" else gameId

    private fun prefs(context: Context) = context.getSharedPreferences("app_settings", Context.MODE_PRIVATE)
}
