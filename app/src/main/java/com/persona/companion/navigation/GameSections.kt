package com.persona.companion.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Pets
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Style
import androidx.compose.ui.graphics.vector.ImageVector
import com.persona.companion.data.SeriesData

/**
 * The game menu shows one button per section; screens about the same thing are parts of one section,
 * switched with a bar at the bottom of the screen.
 */
enum class GameSection(val title: String, val icon: ImageVector) {
    TODAY("Today & Links", Icons.Default.Event),
    PERSONAS("Personas & Fusion", Icons.AutoMirrored.Filled.MenuBook),
    REQUESTS("Requests & Quests", Icons.AutoMirrored.Filled.Assignment),
    BATTLE("Battle", Icons.Default.Shield),
    ITEMS("Items", Icons.Default.Inventory2)
}

/** One part of a section. [key] names the part so a screen can say which one it is. */
data class SectionPart(val key: String, val label: String, val icon: ImageVector, val route: String)

object GameSections {
    const val TODAY = "today"
    const val CALENDAR = "calendar"
    const val ROUTE = "route"
    const val CLASSROOM = "classroom"
    const val LINKS = "links"
    const val PERSONAS = "personas"
    const val FUSION = "fusion"
    const val SKILLS = "skills"
    const val PARTY = "party"
    const val REQUEST_LIST = "requests"
    const val ENEMIES = "enemies"
    const val BOSSES = "bosses"
    const val DUNGEONS = "dungeons"
    const val NEGOTIATION = "negotiation"
    const val ITEMS = "items"
    fun questKey(giver: String) = "quest:$giver"

    private val CLASSROOM_GAMES = setOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")

    /** The parts of [section] this game has data for, in bar order. */
    fun parts(section: GameSection, seriesId: String, gameId: String, femc: Boolean = false): List<SectionPart> {
        val game = SeriesData.findGame(seriesId, gameId) ?: return emptyList()
        val isP5 = gameId == "p5" || gameId == "p5r"
        return when (section) {
            GameSection.TODAY -> listOfNotNull(
                SectionPart(TODAY, "Today", Icons.Default.Event, Screen.DayGuide.createRoute(seriesId, gameId)),
                SectionPart(CALENDAR, "Calendar", Icons.Default.CalendarMonth, Screen.GameCalendar.createRoute(seriesId, gameId)),
                game.socialLinkPath?.let { SectionPart(ROUTE, "Route", Icons.Default.Route, Screen.RoutePlanner.createRoute(seriesId, gameId)) },
                if (gameId in CLASSROOM_GAMES) SectionPart(
                    CLASSROOM, if (isP5) "Class & Quiz" else "Classroom", Icons.Default.School,
                    Screen.ClassroomAnswers.createRoute(seriesId, gameId)
                ) else null,
                game.socialLinkPath?.let {
                    SectionPart(LINKS, if (seriesId == "p5") "Confidants" else "Links", Icons.Default.Groups, Screen.SocialLinks.createRoute(seriesId, gameId))
                }
            )
            GameSection.PERSONAS -> listOfNotNull(
                SectionPart(PERSONAS, "Personas", Icons.AutoMirrored.Filled.MenuBook, Screen.PersonaList.createRoute(seriesId, gameId)),
                SectionPart(FUSION, "Fusion", Icons.Default.AutoAwesome, Screen.Fusion.createRoute(seriesId, gameId)),
                game.skillPath?.let { SectionPart(SKILLS, "Skills", Icons.Default.Style, Screen.SkillList.createRoute(seriesId, gameId)) },
                SectionPart(PARTY, "Party", Icons.Default.Groups, Screen.Party.createRoute(seriesId, gameId))
            )
            GameSection.REQUESTS -> listOfNotNull(
                game.requestPath?.let { SectionPart(REQUEST_LIST, "Checklist", Icons.AutoMirrored.Filled.Assignment, Screen.RequestList.createRoute(seriesId, gameId)) }
            ) + questGivers(gameId, femc).map { (giver, label) ->
                SectionPart(questKey(giver), label, if (giver == "The Fox") Icons.Default.Pets else Icons.AutoMirrored.Filled.MenuBook,
                    Screen.QuestGuide.createRoute(seriesId, gameId, giver))
            }
            GameSection.BATTLE -> listOfNotNull(
                game.enemyPath?.let { SectionPart(ENEMIES, "Enemies", Icons.Default.Shield, Screen.EnemyList.createRoute(seriesId, gameId)) },
                SectionPart(BOSSES, "Bosses", Icons.Default.EmojiEvents, Screen.BossGuide.createRoute(seriesId, gameId)),
                SectionPart(DUNGEONS, "Dungeons", Icons.Default.Map, Screen.Dungeons.createRoute(seriesId, gameId)),
                SectionPart(
                    NEGOTIATION, if (seriesId == "p5") "Negotiation" else "Shuffle Time",
                    if (seriesId == "p5") Icons.Default.Forum else Icons.Default.AutoAwesome,
                    Screen.NegotiationGuide.createRoute(seriesId, gameId)
                )
            )
            GameSection.ITEMS -> listOfNotNull(
                game.itemPath?.let { SectionPart(ITEMS, "Items", Icons.Default.Inventory2, Screen.ItemList.createRoute(seriesId, gameId)) }
            )
        }
    }

    /** Quest guide givers per game, with a short label that fits the bottom bar. */
    private fun questGivers(gameId: String, femc: Boolean): List<Pair<String, String>> = when (gameId) {
        "p3p" -> if (femc) listOf("Theodore" to "Theodore") else listOf("Elizabeth" to "Elizabeth")
        "p3fes", "p3r" -> listOf("Elizabeth" to "Elizabeth")
        "p4", "p4g" -> listOf("Margaret" to "Margaret", "The Fox" to "The Fox", "Inaba Residents" to "Inaba")
        "p5", "p5r" -> listOf("The Twins" to "Twins", "Mementos Targets" to "Mementos")
        else -> emptyList()
    }
}
