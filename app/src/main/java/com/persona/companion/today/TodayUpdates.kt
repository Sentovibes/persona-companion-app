package com.persona.companion.today

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val TAG = "Today"
private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

/** Runs a receiver's work off the main thread and tells the system when it is done. */
internal fun BroadcastReceiver.goAsyncIo(block: () -> Unit) {
    val pending: BroadcastReceiver.PendingResult? = goAsync()
    scope.launch {
        try {
            block()
        } catch (e: Exception) {
            Log.e(TAG, "Today update failed", e)
        } finally {
            pending?.finish()
        }
    }
}

/**
 * Redraws the widget when the day, ranks, pins or spoiler setting change. Listening to the
 * preferences file catches every writer, including backup restore.
 */
object TodayUpdates {
    private const val DEBOUNCE_MS = 400L
    private val WATCHED = listOf("current_day", "social_link", "no_spoilers", "p3p_protagonist", "slot", "playthrough")

    private var listener: SharedPreferences.OnSharedPreferenceChangeListener? = null
    private var job: Job? = null

    /** Called from MainActivity. Nothing writes the preferences while the app is not running. */
    fun start(context: Context) {
        if (listener != null) return
        val app = context.applicationContext
        // SharedPreferences holds listeners weakly, so this one is kept in a field.
        val created = SharedPreferences.OnSharedPreferenceChangeListener { _, key ->
            if (key == null || WATCHED.any { it in key }) refresh(app)
        }
        listener = created
        app.getSharedPreferences("user_prefs", Context.MODE_PRIVATE).registerOnSharedPreferenceChangeListener(created)
        // Force-stopping the app clears its alarms.
        scope.launch { TodayReminder.schedule(app) }
    }

    /** Does nothing when no widget is placed. Quick changes are drawn once. */
    fun refresh(context: Context) {
        val app = context.applicationContext
        job?.cancel()
        job = scope.launch {
            delay(DEBOUNCE_MS)
            try {
                val manager: AppWidgetManager = AppWidgetManager.getInstance(app) ?: return@launch
                TodayWidget.render(app, manager, manager.getAppWidgetIds(ComponentName(app, TodayWidgetProvider::class.java)))
            } catch (e: Exception) {
                Log.e(TAG, "Widget refresh failed", e)
            }
        }
    }
}
