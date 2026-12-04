package com.persona.companion.today

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.persona.companion.R

class TodayWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        goAsyncIo { TodayWidget.render(context, manager, ids) }
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle?) {
        goAsyncIo { TodayWidget.render(context, manager, intArrayOf(id)) }
    }
}

object TodayWidget {
    private const val REQUEST_CODE = 1
    private const val TALL_DP = 160

    /** Reads assets. Call off the main thread. */
    fun render(context: Context, manager: AppWidgetManager, ids: IntArray) {
        if (ids.isEmpty()) return
        val content = TodayContent.load(context)
        ids.forEach { id ->
            val tall = manager.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT) >= TALL_DP
            manager.updateAppWidget(id, views(context, content, tall))
        }
    }

    private fun views(context: Context, content: TodayContent, tall: Boolean): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_today)
        val summary = content.summary
        val lines = if (tall) 2 else 1

        views.setTextViewText(R.id.today_game, content.game?.title ?: context.getString(R.string.app_name))
        views.setTextViewText(
            R.id.today_date,
            summary?.let { TodayText.date(it) } ?: context.getString(R.string.today_set_day)
        )

        fun row(row: Int, label: Int, value: Int, labelText: String, text: String?) {
            views.setViewVisibility(row, if (text == null) View.GONE else View.VISIBLE)
            if (text == null) return
            views.setTextViewText(label, labelText)
            views.setTextViewText(value, text)
            views.setInt(value, "setMaxLines", lines)
        }

        row(
            R.id.today_answer_row, R.id.today_answer_label, R.id.today_answer,
            summary?.let { TodayText.answerLabel(context, it) }.orEmpty(), summary?.answer
        )
        row(
            R.id.today_deadline_row, R.id.today_deadline_label, R.id.today_deadline,
            context.getString(R.string.today_deadline), summary?.deadline?.let { TodayText.deadline(context, it) }
        )
        row(
            R.id.today_links_row, R.id.today_links_label, R.id.today_links,
            context.getString(R.string.today_usually_free),
            summary?.links?.takeIf { it.isNotEmpty() }?.let { TodayText.links(it, withNames = tall) }
        )

        val message = when {
            content.game == null -> R.string.today_pick_game
            summary == null -> R.string.today_set_day_hint
            summary.answer == null && summary.deadline == null && summary.links.isEmpty() -> R.string.today_nothing
            else -> null
        }
        views.setViewVisibility(R.id.today_message, if (message == null) View.GONE else View.VISIBLE)
        if (message != null) views.setTextViewText(R.id.today_message, context.getString(message))

        views.setOnClickPendingIntent(R.id.today_root, TodayIntents.open(context, content.game?.id, REQUEST_CODE))
        return views
    }
}
