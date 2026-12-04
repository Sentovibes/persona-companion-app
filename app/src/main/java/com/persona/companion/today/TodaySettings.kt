package com.persona.companion.today

import android.content.Context
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Game

/** Choices for the Today widget and the daily reminder. Kept apart from the playthrough data. */
class TodaySettings(context: Context) {
    private val prefs = context.getSharedPreferences("today_settings", Context.MODE_PRIVATE)

    var chosenGameId: String?
        get() = prefs.getString("game_id", null)
        set(value) = prefs.edit().putString("game_id", value).apply()

    var reminderEnabled: Boolean
        get() = prefs.getBoolean("reminder_enabled", false)
        set(value) = prefs.edit().putBoolean("reminder_enabled", value).apply()

    /** Minutes after midnight. */
    var reminderMinute: Int
        get() = prefs.getInt("reminder_minute", DEFAULT_MINUTE).coerceIn(0, 24 * 60 - 1)
        set(value) = prefs.edit().putInt("reminder_minute", value).apply()

    /** Real-world date of the last reminder, so a clock change cannot send two in a day. */
    var lastReminderDay: Long
        get() = prefs.getLong("last_reminder_day", Long.MIN_VALUE)
        set(value) = prefs.edit().putLong("last_reminder_day", value).apply()

    /** The picked game, or the first one with a day set. */
    fun game(userPrefs: UserPreferences): Game? =
        findGame(chosenGameId) ?: userPrefs.getCurrentDays().keys.firstNotNullOfOrNull { findGame(it) }

    companion object {
        private const val DEFAULT_MINUTE = 18 * 60

        fun findGame(gameId: String?): Game? =
            SeriesData.allSeries.firstNotNullOfOrNull { series -> series.games.find { it.id == gameId } }

        fun seriesIdOf(gameId: String): String? =
            SeriesData.allSeries.find { series -> series.games.any { it.id == gameId } }?.id
    }
}
