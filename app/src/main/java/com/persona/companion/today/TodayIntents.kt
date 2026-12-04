package com.persona.companion.today

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import com.persona.companion.MainActivity
import com.persona.companion.navigation.Screen

/** Opens the app on a game's Today screen from the widget or the reminder. */
object TodayIntents {
    private const val ACTION_OPEN_TODAY = "com.persona.companion.action.OPEN_TODAY"
    private const val EXTRA_GAME_ID = "today_game_id"

    /** [requestCode] keeps the widget and the reminder from sharing one PendingIntent. */
    fun open(context: Context, gameId: String?, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java)
            .setAction(ACTION_OPEN_TODAY)
            .putExtra(EXTRA_GAME_ID, gameId)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(
            context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    /** MainActivity is exported, so the game must be one the app knows before it becomes a route. */
    fun gameId(intent: Intent?): String? {
        if (intent?.action != ACTION_OPEN_TODAY) return null
        if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
        return runCatching { intent.getStringExtra(EXTRA_GAME_ID) }.getOrNull()
            ?.takeIf { TodaySettings.seriesIdOf(it) != null }
    }

    fun route(gameId: String): String? =
        TodaySettings.seriesIdOf(gameId)?.let { Screen.DayGuide.createRoute(it, gameId) }
}
