package com.persona.companion.today

import android.content.Context
import com.persona.companion.R
import com.persona.companion.data.ClassroomAnswerLoader
import com.persona.companion.data.SocialLinkLoader
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Game
import com.persona.companion.utils.DayPlanner
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerGuard
import com.persona.companion.utils.SummaryDeadline
import com.persona.companion.utils.SummaryLink
import com.persona.companion.utils.TodayPlan
import com.persona.companion.utils.TodaySummary
import com.persona.companion.utils.TodaySummaryBuilder

/** [game] is null until one is picked or has a day. [summary] is null until its day is set. */
data class TodayContent(val game: Game?, val summary: TodaySummary?) {

    companion object {
        /** Reads assets. Call off the main thread. */
        fun load(context: Context): TodayContent {
            val prefs = UserPreferences(context)
            val game = TodaySettings(context).game(prefs) ?: return TodayContent(null, null)
            val currentDays = prefs.getCurrentDays()
            val savedDate = currentDays[game.id] ?: return TodayContent(game, null)

            val months = JsonLoader.loadDayGuides(context, "data/guides/day_guides.json")
                .find { it.gameId.equals(game.id, ignoreCase = true) }
                ?.months.orEmpty()
            val questions = ClassroomAnswerLoader.loadClassroomAnswers(context, game.id)?.questions.orEmpty()
            val crosswords = JsonLoader.loadCrosswords(context, game.id)
            val links = SocialLinkLoader.loadSocialLinks(context, game.id)?.socialLinks.orEmpty()
            val ranks = prefs.getSocialLinkRanks()
            val maxed = prefs.getMaxedSocialLinks()
            val pinned = prefs.getPinnedSocialLinks()

            val todayPrefs = prefs.getTodayPrefs(game.id)
            val protagonist = prefs.getP3PProtagonist().name

            val summary = TodaySummaryBuilder.build(
                gameId = game.id,
                savedDate = savedDate,
                timeline = DayPlanner.buildTimeline(months, questions, crosswords, JsonLoader.loadTvQuizzes(context, game.id)),
                links = links,
                rankOf = { arcana ->
                    val key = prefs.getSocialLinkKey(game.id, arcana)
                    if (key in maxed) 10 else ranks[key] ?: 0
                },
                isPinned = { arcana -> prefs.getSocialLinkKey(game.id, arcana) in pinned },
                spoilers = SpoilerGuard(prefs.isNoSpoilersMode(), JsonLoader.loadSpoilerDates(context), currentDays),
                prefs = todayPrefs,
                ending = TodayPlan.chosenEnding(JsonLoader.loadEndings(context, game.id), todayPrefs, protagonist),
                protagonist = protagonist
            )
            return TodayContent(game, summary)
        }
    }
}

object TodayText {
    /** Weekday last, so it is what gets cut on a narrow widget. */
    fun date(summary: TodaySummary): String = listOfNotNull(summary.dateLabel, summary.weekday).joinToString(", ")

    /** Days first, so a long name is what gets cut. */
    fun deadline(context: Context, deadline: SummaryDeadline): String {
        val title = deadline.title ?: context.getString(R.string.today_story_deadline)
        val days = if (deadline.daysAway == 0) {
            context.getString(R.string.today_due_today)
        } else {
            context.resources.getQuantityString(R.plurals.today_days_left, deadline.daysAway, deadline.daysAway)
        }
        return "$days, $title"
    }

    fun links(links: List<SummaryLink>, withNames: Boolean): String = links.joinToString("; ") { link ->
        val name = if (withNames) listOfNotNull(link.arcana, link.characterName).joinToString(", ") else link.arcana
        link.warning?.let { "$name (${it.replaceFirstChar { c -> c.lowercase() }})" } ?: name
    }

    fun answerLabel(context: Context, summary: TodaySummary): String =
        context.getString(if (summary.isExam) R.string.today_exam else R.string.today_answer)
}
