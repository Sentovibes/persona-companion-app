package com.persona.companion.today

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.persona.companion.R
import com.persona.companion.utils.ReminderClock
import java.time.LocalDate
import java.time.ZonedDateTime

/** One optional notification a day. Uses an inexact alarm, so it needs no exact-alarm permission. */
object TodayReminder {
    const val ACTION_FIRE = "com.persona.companion.action.TODAY_REMINDER"
    private const val CHANNEL_ID = "daily_reminder"
    private const val NOTIFICATION_ID = 2001
    private const val REQUEST_CODE = 2
    private const val WINDOW_MS = 15 * 60 * 1000L

    /** Sets the next alarm, or clears it when the reminder is off. Safe to call repeatedly. */
    fun schedule(context: Context) {
        val alarms = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = PendingIntent.getBroadcast(
            context,
            REQUEST_CODE,
            Intent(context, TodayReminderReceiver::class.java).setAction(ACTION_FIRE),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val settings = TodaySettings(context)
        if (!settings.reminderEnabled) {
            alarms.cancel(intent)
            return
        }
        val next = ReminderClock.next(ZonedDateTime.now(), settings.reminderMinute)
        alarms.setWindow(AlarmManager.RTC_WAKEUP, next.toInstant().toEpochMilli(), WINDOW_MS, intent)
    }

    fun createChannel(context: Context) {
        val channel = NotificationChannel(
            CHANNEL_ID, context.getString(R.string.today_channel), NotificationManager.IMPORTANCE_DEFAULT
        )
        channel.description = context.getString(R.string.today_channel_description)
        context.getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
    }

    /** False when notifications are blocked for the app, or only for this channel. */
    fun canNotify(context: Context): Boolean {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return false
        return manager.areNotificationsEnabled() &&
            manager.getNotificationChannel(CHANNEL_ID)?.importance != NotificationManager.IMPORTANCE_NONE
    }

    /** Reads assets. Call off the main thread. */
    fun show(context: Context) {
        val settings = TodaySettings(context)
        val today = LocalDate.now().toEpochDay()
        if (!settings.reminderEnabled || settings.lastReminderDay == today) return
        createChannel(context)
        if (!canNotify(context)) return

        val content = TodayContent.load(context)
        val summary = content.summary
        val lines = if (summary == null) {
            listOf(context.getString(if (content.game == null) R.string.today_pick_game else R.string.today_set_day_hint))
        } else {
            listOfNotNull(
                summary.answer?.let { "${TodayText.answerLabel(context, summary)}: $it" },
                summary.deadline?.let { "${context.getString(R.string.today_deadline)}: ${TodayText.deadline(context, it)}" },
                summary.links.takeIf { it.isNotEmpty() }
                    ?.let { "${context.getString(R.string.today_usually_free)}: ${TodayText.links(it, withNames = true)}" }
            ).ifEmpty { listOf(context.getString(R.string.today_nothing)) }
        }
        val title = content.game?.title ?: context.getString(R.string.app_name)
        val notification = Notification.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification_today)
            .setContentTitle(listOfNotNull(title, summary?.dateLabel).joinToString(", "))
            .setContentText(lines.first())
            .setStyle(Notification.BigTextStyle().bigText(lines.joinToString("\n")))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(TodayIntents.open(context, content.game?.id, REQUEST_CODE))
            .setAutoCancel(true)
            .build()
        try {
            context.getSystemService(NotificationManager::class.java)?.notify(NOTIFICATION_ID, notification)
            settings.lastReminderDay = today
        } catch (_: SecurityException) {
            // Permission was taken away between the check and the post.
        }
    }
}

/** Fires the reminder, and sets its alarm again after a restart, an update or a clock change. */
class TodayReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            TodayReminder.ACTION_FIRE -> goAsyncIo {
                TodayReminder.schedule(context)
                TodayReminder.show(context)
            }
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> goAsyncIo { TodayReminder.schedule(context) }
        }
    }
}
