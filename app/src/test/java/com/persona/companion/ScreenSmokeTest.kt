package com.persona.companion

import androidx.compose.ui.test.swipe
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.navigation.NavHostController
import androidx.navigation.compose.rememberNavController
import androidx.test.core.app.ApplicationProvider
import com.persona.companion.data.SeriesData
import com.persona.companion.navigation.GameSection
import com.persona.companion.navigation.GameSections
import com.persona.companion.navigation.NavGraph
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.theme.Look
import com.persona.companion.ui.theme.GlassStrength
import com.persona.companion.ui.theme.PersonaCompanionTheme
import com.persona.companion.utils.JsonLoader
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Opens every game screen on the JVM, so a crash shows up in the unit tests instead of on a phone.
 * A crash in composition or in a launched effect fails the test with its stack trace.
 *
 * Needs Robolectric's Android 14 runtime in `.robolectric/` at the repo root (skipped without it):
 * curl -L -o .robolectric/android-all-instrumented-14-robolectric-10818077-i7.jar \
 *   https://maven-central.storage-download.googleapis.com/maven2/org/robolectric/android-all-instrumented/14-robolectric-10818077-i7/android-all-instrumented-14-robolectric-10818077-i7.jar
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class ScreenSmokeTest {

    @get:Rule
    val compose = createComposeRule()

    @get:Rule
    val cleanStart = CleanStart()

    private lateinit var nav: NavHostController

    private fun start() {
        val dir = System.getProperty("robolectric.dependency.dir")
        org.junit.Assume.assumeTrue(
            "Robolectric runtime missing; see the class comment",
            dir != null && java.io.File(dir).listFiles().orEmpty().any { it.name.endsWith(".jar") && it.length() > 1_000_000 }
        )
        Look.load(ApplicationProvider.getApplicationContext())
        compose.setContent {
            PersonaCompanionTheme {
                nav = rememberNavController()
                NavGraph(nav)
            }
        }
        compose.waitForIdle()
    }

    private fun open(route: String) {
        try {
            compose.runOnUiThread { nav.navigate(route) }
            compose.waitForIdle()
            compose.mainClock.advanceTimeBy(2_000)
            compose.waitForIdle()
        } catch (t: Throwable) {
            throw AssertionError("Crash opening $route", t)
        }
    }

    private val games = SeriesData.allSeries.flatMap { s -> s.games.map { s.id to it.id } }

    @Test
    fun everyGameSectionOpens() {
        start()
        for ((series, game) in games) {
            open(Screen.Category.createRoute(series, game))
            for (section in GameSection.entries) {
                for (femc in listOf(false, true)) {
                    for (part in GameSections.parts(section, series, game, femc)) open(part.route)
                }
            }
            open(Screen.GuidesHub.createRoute(series, game))
            open(Screen.DayGuide.createRoute(series, game))
        }
    }

    @Test
    fun everyBossDetailOpens() {
        start()
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        val guides = JsonLoader.loadBossGuides(context, "data/guides/boss_guides.json")
        for ((series, game) in games) {
            val bosses = guides.firstOrNull { it.gameId == game }?.bosses.orEmpty()
            for (boss in bosses) open(Screen.BossDetail.createRoute(series, game, boss.name))
        }
    }

    @Test
    fun bossTeamPlanFinishes() {
        start()
        for ((series, game, boss) in listOf(
            Triple("p4", "p4g", "Yosuke's Shadow"),
            Triple("p3", "p3r", "Priestess (Arcana Boss)"),
            Triple("p5", "p5r", "Shadow Kamoshida (Asmodeus / Captain Kamoshida)")
        )) {
            open(Screen.BossDetail.createRoute(series, game, boss))
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Your Personas", useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
            }
            compose.waitForIdle()
        }
    }

    @Test
    fun buildPlannerOpensAndHandsOff() {
        start()
        for ((series, game, persona) in listOf(
            Triple("p5", "p5r", "Jack Frost"),
            Triple("p4", "p4g", "Pixie"),
            Triple("p3", "p3r", "Thor")
        )) {
            open(Screen.PersonaDetail.createRoute(series, game, persona))
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Plan a build").fetchSemanticsNodes().isNotEmpty()
            }
            compose.onNodeWithText("Plan a build").performScrollTo().performClick()
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Your level", useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
            }
            compose.waitForIdle()
            if (compose.onAllNodesWithText("Plan inherited skills").fetchSemanticsNodes().isNotEmpty()) {
                compose.onNodeWithText("Plan inherited skills").performScrollTo().performClick()
                compose.waitForIdle()
                compose.mainClock.advanceTimeBy(2_000)
                compose.waitForIdle()
            }
        }
    }

    @Test
    fun partyPlanForAFight() {
        start()
        for ((series, game, boss) in listOf(
            Triple("p4", "p4g", "Yukiko's Shadow"),
            Triple("p5", "p5r", "Shadow Madarame (Azazel) & False Artworks"),
            Triple("p3", "p3r", "Hierophant (Arcana Boss)")
        )) {
            open(Screen.Party.createRoute(series, game))
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Final build (end of the game)", useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
            }
            compose.onNodeWithText("Final build (end of the game)", useUnmergedTree = true).performClick()
            compose.waitForIdle()
            compose.onNodeWithText(boss, substring = true).performScrollTo().performClick()
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Skills for this fight", substring = true, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
            }
            compose.onNodeWithContentDescription("Raise level").assertExists()
            // The level can be typed, not only stepped
            compose.onNodeWithContentDescription("Type a level", substring = true).performScrollTo().performClick()
            compose.waitForIdle()
            compose.onNode(hasSetTextAction()).performTextInput("42")
            compose.onNodeWithText("Set").performClick()
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithContentDescription("Level 42. Type a level").fetchSemanticsNodes().isNotEmpty()
            }
            compose.waitForIdle()
        }
    }

    @Test
    fun routePlansFromTheSavedDay() {
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        prefs.setCurrentDay("p5r", "7/13")
        prefs.setCurrentDay("p4g", "5/4")
        start()
        for ((series, game, day) in listOf(Triple("p5", "p5r", "7/13"), Triple("p4", "p4g", "5/4"))) {
            open(Screen.GameCalendar.createRoute(series, game, route = true))
            compose.waitUntil(timeoutMillis = 60_000) {
                compose.onAllNodesWithText("Route from your day, $day").fetchSemanticsNodes().isNotEmpty()
            }
            compose.onNodeWithText("Some take two").performClick()
            compose.waitForIdle()
            org.junit.Assert.assertEquals("casual", prefs.getRoutePrefs(game).pace)
            open(Screen.DayGuide.createRoute(series, game))
        }
        compose.waitUntil(timeoutMillis = 60_000) {
            compose.onAllNodesWithText("Whole route", useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
        }
    }

    @Test
    fun calendarHoldsTheRoute() {
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        prefs.setCurrentDay("p5r", "7/13")
        org.junit.Assert.assertEquals(listOf("today", "calendar", "classroom", "links"),
            GameSections.parts(com.persona.companion.navigation.GameSection.TODAY, "p5", "p5r").map { it.key })
        start()
        open(Screen.GameCalendar.createRoute("p5", "p5r"))
        waitForText("July") // It opens on the month of your day
        compose.onNodeWithText("Route").performClick()
        waitForText("Route from your day, 7/13")
        compose.onNodeWithText("Months").performClick()
        waitForText("July")
        compose.onNodeWithText("Route from your day", substring = true).assertDoesNotExist()
    }

    @Test
    fun todayCanBeCustomized() {
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        prefs.setCurrentDay("p5r", "10/20")
        prefs.setNoSpoilersMode(false)
        start()
        open(Screen.DayGuide.createRoute("p5", "p5r"))
        waitForText("Customize Today")
        compose.onNodeWithText("Customize Today").performClick()
        waitForText("Ending to aim for")
        compose.onNodeWithText("True ending with Akechi's extra scene").performScrollTo().performClick()
        compose.onNode(androidx.compose.ui.test.hasText("Requests") and androidx.compose.ui.test.isToggleable()).performScrollTo().performClick()
        compose.onNodeWithText("Save").performClick()
        waitForText("Your ending: True ending with Akechi's extra scene")
        waitForText("Rank 8 by 11/17. You have rank 0")
        waitForText("Customize Today (2)")
        assertEquals(com.persona.companion.models.TodayPrefs(hidden = listOf("requests"), ending = "true_akechi"), prefs.getTodayPrefs("p5r"))
        // No Spoilers Mode says that a choice is coming, and nothing else
        prefs.setNoSpoilersMode(true)
        waitForText("Your ending: True ending with an extra scene")
        waitForText("A choice for this ending. Save before this day.")
        compose.onAllNodesWithText("Sae", substring = true, useUnmergedTree = true).fetchSemanticsNodes().let { assertTrue(it.isEmpty()) }
    }

    /** A link saved as left out twice used to crash the Route screen every time its last rows were drawn. */
    @Test
    fun aLinkLeftOutTwiceShowsOnce() {
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        prefs.setCurrentDay("p5r", "7/13")
        prefs.setRoutePrefs("p5r", com.persona.companion.data.UserPreferences.RoutePrefs(skip = listOf("Moon", "Moon")))
        start()
        open(Screen.GameCalendar.createRoute("p5", "p5r", route = true))
        waitForText("Route from your day, 7/13")
        compose.onNode(androidx.compose.ui.test.hasScrollToNodeAction())
            .performScrollToNode(androidx.compose.ui.test.hasText("Put back", substring = true))
        compose.waitForIdle()
        org.junit.Assert.assertEquals(1, compose.onAllNodesWithText("Put back", substring = true).fetchSemanticsNodes().size)
        compose.onNodeWithText("Put back", substring = true).performClick()
        compose.waitForIdle()
        org.junit.Assert.assertEquals(emptyList<String>(), prefs.getRoutePrefs("p5r").skip)
    }

    private fun waitForText(text: String) = compose.waitUntil(timeoutMillis = 60_000) {
        compose.onAllNodesWithText(text, substring = true, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    }

    /** Many enemies share a name in one game, which used to crash the results list. */
    @Test
    fun searchHandlesRepeatedNames() {
        start()
        open(Screen.Search.route)
        compose.onNode(androidx.compose.ui.test.hasSetTextAction()).performTextInput("Maya")
        waitForText("Lv")
        compose.onNode(androidx.compose.ui.test.hasScrollToIndexAction() and androidx.compose.ui.test.hasAnyDescendant(androidx.compose.ui.test.hasText("Maya", substring = true)))
            .performScrollToIndex(20)
        compose.waitForIdle()
    }

    @Test
    fun shuffleTimeFollowsTheGame() {
        start()
        open(Screen.NegotiationGuide.createRoute("p3", "p3fes")); waitForText("Classic Shuffle Time")
        open(Screen.NegotiationGuide.createRoute("p4", "p4")); waitForText("Classic Shuffle Time")
        open(Screen.NegotiationGuide.createRoute("p5", "p5r")); waitForText("Funny / Vague")
    }

    /** Elizabeth's quests are the request checklist, so a tick in the guide is a tick in the list. */
    @Test
    fun questTicksAreRequestTicks() {
        start()
        val first = "Bring me a Muscle Drink. done"
        open(Screen.QuestGuide.createRoute("p3", "p3r", "Elizabeth"))
        compose.waitUntil(20_000) { compose.onAllNodesWithContentDescription(first).fetchSemanticsNodes().isNotEmpty() }
        waitForText("0 of 101 done")
        compose.onNodeWithContentDescription(first).performClick()
        waitForText("1 of 101 done")
        open(Screen.RequestList.createRoute("p3", "p3r"))
        compose.waitUntil(20_000) { compose.onAllNodesWithContentDescription(first).fetchSemanticsNodes().isNotEmpty() }
        // Episode Aigis has a request with the same name, further down the list, which stays open
        compose.onNode(hasSetTextAction()).performTextInput("Muscle Drink")
        compose.waitUntil(20_000) { compose.onAllNodesWithContentDescription(first).fetchSemanticsNodes().size == 2 }
        compose.onAllNodesWithContentDescription(first)[0].assertIsOn()
        compose.onAllNodesWithContentDescription(first)[1].assertIsOff()
        // Margaret's are ranks of her link
        open(Screen.QuestGuide.createRoute("p4", "p4g", "Margaret"))
        waitForText("Rank 3: Matador with Mahama")
        org.junit.Assert.assertTrue(compose.onAllNodesWithContentDescription("Rank 3: Matador with Mahama done").fetchSemanticsNodes().isEmpty())
    }

    /** Royal renamed some shadows and added others, so each version lists its own. */
    @Test
    fun negotiationListsTheShadowsOfTheOpenGame() {
        start()
        for ((game, there, notThere) in listOf(
            Triple("p5", "Troublesome Maid", "Troublesome Housemaid"),
            Triple("p5r", "Troublesome Housemaid", "Shadow Nakanohara")
        )) {
            open(Screen.NegotiationGuide.createRoute("p5", game))
            waitForText("Funny / Vague")
            val list = compose.onNode(androidx.compose.ui.test.hasScrollToNodeAction())
            list.performScrollToNode(hasSetTextAction())
            compose.onNode(hasSetTextAction()).performTextInput(there.substringBefore(' '))
            list.performScrollToNode(androidx.compose.ui.test.hasText(there, substring = true))
            org.junit.Assert.assertTrue(game, compose.onAllNodesWithText(notThere, substring = true, useUnmergedTree = true).fetchSemanticsNodes().isEmpty())
        }
    }

    @Test
    fun recapCardIsDrawn() {
        start()
        open(Screen.Category.createRoute("p5", "p5r"))
        waitForText("Playthroughs")
        // Pressed through its click action: the progress card can appear above it and move it away from a tap.
        // The dialog has to stay open when that happens
        compose.onNode(androidx.compose.ui.test.hasText("Playthroughs", substring = true) and androidx.compose.ui.test.hasClickAction())
            .performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick)
        waitForText("Recap card")
        compose.onNodeWithText("Recap card", useUnmergedTree = true).performScrollTo().performClick()
        compose.waitUntil(timeoutMillis = 60_000) {
            compose.onAllNodes(androidx.compose.ui.test.hasContentDescription("Personas registered", substring = true)).fetchSemanticsNodes().isNotEmpty()
        }
    }

    @Test
    fun newGamePlusAsksWhatToCarryOver() {
        start()
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        prefs.addOwnedPersona("p5_p5r_Arsene")
        prefs.setSocialStat("p5r_Charm", 4)
        prefs.setCurrentDay("p5r", "12/20")
        open(Screen.Category.createRoute("p5", "p5r"))
        waitForText("Playthroughs")
        compose.onNode(androidx.compose.ui.test.hasText("Playthroughs", substring = true) and androidx.compose.ui.test.hasClickAction())
            .performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick)
        waitForText("New Game+")
        compose.onNodeWithText("New Game+", useUnmergedTree = true).performScrollTo().performClick()
        waitForText("What to carry over from Playthrough 1")
        waitForText("Charm 4")
        compose.onNode(androidx.compose.ui.test.hasText("Registered Personas") and androidx.compose.ui.test.isToggleable()).performScrollTo().performClick()
        compose.onNodeWithText("Start New Game+").performClick()
        compose.waitUntil(20_000) { prefs.getCurrentDays()["p5r"] == null }
        org.junit.Assert.assertEquals(emptySet<String>(), prefs.getOwnedPersonas())
        org.junit.Assert.assertEquals(mapOf("p5r_Charm" to 4), prefs.getSocialStats())
    }

    @Test
    fun shoppingListFromPickToTick() {
        start()
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        fun wait(text: String) = compose.waitUntil(60_000) { compose.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty() }
        for ((series, game) in games) {
            compose.runOnUiThread { nav.navigate(Screen.Fusion.createRoute(series, game)) }
            wait("List")
            compose.onNodeWithText("List").performClick()
            wait("Tap the Personas you want")
            compose.onNodeWithText("Search").performTextInput("King Frost")
            compose.waitForIdle()
            compose.onNodeWithText("Lv.", substring = true).performClick()
            wait("Shopping list")
            wait("Room for")
            compose.onAllNodes(androidx.compose.ui.test.isToggleable())[0].performClick()
            compose.waitUntil(60_000) { prefs.getFusionList("$game/main").done == listOf(0) }
            val first = prefs.getFusionList("$game/main").steps!!.first()
            org.junit.Assert.assertEquals("$game ${first.name}", first.kind != "buy", prefs.isPersonaOwned("${series}_${game}_${first.name}"))
        }
    }

    @Test
    fun shoppingListIsPlannedAgainAfterNewGamePlus() {
        val prefs = com.persona.companion.data.UserPreferences(ApplicationProvider.getApplicationContext())
        fun list(run: Int) = com.persona.companion.ui.screens.ShoppingList(prefs, "p5r/main", run)
        val steps = listOf(com.persona.companion.models.FusionListStep("have", "Arsene", target = true))
        list(0).save(listOf("Arsene"), steps, listOf(0), listOf("Arsene"))
        org.junit.Assert.assertEquals(listOf(0), list(0).done)
        org.junit.Assert.assertEquals(listOf("Arsene"), list(1).targets)
        org.junit.Assert.assertTrue(list(1).steps.isEmpty() && list(1).done.isEmpty() && list(1).added.isEmpty())
    }

    @Test
    fun aHiddenBossKeepsItsHpAndExpHiddenToo() {
        val boss = com.persona.companion.utils.JsonLoader.loadEnemies(ApplicationProvider.getApplicationContext(), "data/enemies/p3r_enemies.json").first { it.name == "Nyx Avatar" }
        compose.setContent { PersonaCompanionTheme { com.persona.companion.ui.screens.EnemyCard(boss, "p3r", onClick = {}, isSpoiler = true) } }
        compose.onNodeWithText("Concealed Boss (Spoiler)").assertExists()
        compose.onNodeWithText("HP", substring = true).assertDoesNotExist()
        compose.onNodeWithText("Concealed Boss (Spoiler)").performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Nyx Avatar").assertExists()
        compose.onNodeWithText("HP", substring = true).assertExists()
    }

    @Test
    fun itemsCanSwitchToEpisodeAigis() {
        start()
        open(Screen.ItemList.createRoute("p3", "p3r"))
        compose.onNodeWithText("Episode Aigis").assertExists()
    }

    @Test
    fun requestsSearchByRewardAndHideDone() {
        start()
        open(Screen.RequestList.createRoute("p5", "p5r"))
        waitForText("of 33 done")
        // Found by its reward, which the name does not mention
        compose.onNode(hasSetTextAction()).performTextInput("Attachment Pearl")
        waitForText("showing 1")
        compose.onNodeWithText("Hide done").performClick()
        compose.waitForIdle()
        compose.onNodeWithText("0 of 33 done", substring = true).assertExists()
    }

    @Test
    fun savedStatsShowWhatALinkStillNeeds() {
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        val prefs = com.persona.companion.data.UserPreferences(context)
        listOf("p5r_Guts", "p5r_Charm").forEach { prefs.setSocialStat(it, 1) }
        start()
        open(Screen.SocialLinks.createRoute("p5", "p5r"))
        waitForText("Your stats")
        compose.onNodeWithText("Set them to see which ranks you can reach").performClick()
        repeat(3) { compose.onNodeWithContentDescription("Raise Guts").performClick(); compose.waitForIdle() }
        compose.onNodeWithContentDescription("Raise Charm").performClick()
        compose.waitForIdle()
        assertEquals(mapOf("p5r_Guts" to 4, "p5r_Charm" to 2), prefs.getSocialStats().filterKeys { it.startsWith("p5r_") })
        waitForText("Dauntless")
        compose.onNodeWithContentDescription("Lower Charm").performClick()
        compose.waitForIdle()
        assertEquals("level 1 is not saved", mapOf("p5r_Guts" to 4), prefs.getSocialStats().filterKeys { it.startsWith("p5r_") })
        compose.onNodeWithText("Your stats").performClick()
        waitForText("Needs Knowledge 3, you have 1")
        open(Screen.SocialLinkDetail.createRoute("p5", "p5r", "Hanged-Man"))
        waitForText("Stats needed")
        waitForText("You have it")
        waitForText("You have 4")
        prefs.setSocialStat("p5r_Guts", 1)
    }

    @Test
    fun helpAnswersTheStatsQuestion() {
        start()
        open(Screen.Settings.route)
        waitForText("Help & questions")
        compose.onNodeWithText("Help & questions").performClick()
        val question = "How do I change my stats, like Charm or Courage?"
        waitForText(question)
        compose.onNodeWithText(question).performScrollTo().performClick()
        waitForText("Set each one to what the status screen in your game shows")
        compose.onNodeWithText("How do I raise stats in Persona 5?").performScrollTo().performClick()
        waitForText("Big Bang Burger")
    }

    @Test
    fun dungeonGuidesOpen() {
        start()
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        for ((series, game) in listOf("p5" to "p5r", "p3" to "p3r", "p4" to "p4g")) {
            open(Screen.Dungeons.createRoute(series, game))
            val first = JsonLoader.loadDungeons(context, game).first()
            waitForText(first.name)
            compose.onNodeWithText(first.name, useUnmergedTree = true).performScrollTo().performClick()
            waitForText("Before you go")
            // Ticking the first area saves it and opens the next one
            val list = compose.onNode(androidx.compose.ui.test.hasScrollToIndexAction())
            list.performScrollToIndex(3)
            val steps = first.steps!!
            compose.onNodeWithContentDescription("${steps[0].title} done").performClick()
            compose.waitForIdle()
            org.junit.Assert.assertEquals(
                setOf(com.persona.companion.utils.DungeonGuide.stepKey(game, first, steps[0])),
                com.persona.companion.data.UserPreferences(context).getDungeonSteps().filter { it.startsWith("$game|") }.toSet()
            )
            list.performScrollToIndex(4)
            waitForText(steps[1].actions.first())
            list.performScrollToIndex(0)
            waitForText("1 of ${steps.size} areas done")
        }
    }

    /** The bottom bar's lens: let go over another part to open it, over the open one to stay. */
    @Test
    fun draggingTheBarOpensThePartUnderTheFinger() {
        start()
        val personas = Screen.PersonaList.createRoute("p5", "p5r")
        open(personas)
        val from = compose.onNodeWithText("Personas").fetchSemanticsNode().boundsInRoot.center
        val to = compose.onNodeWithText("Skills").fetchSemanticsNode().boundsInRoot.center
        fun drag(stops: List<Offset>) = compose.onRoot().performTouchInput {
            down(from)
            stops.forEach { stop -> moveTo(stop, delayMillis = 60) }
            up()
        }
        drag(listOf(Offset((from.x + to.x) / 2, from.y), to, from))
        compose.waitForIdle()
        assertEquals("back home nothing opens", Screen.PersonaList.route, nav.currentDestination?.route)
        drag(listOf(Offset((from.x + to.x) / 2, from.y), to))
        compose.waitForIdle()
        assertEquals(Screen.SkillList.route, nav.currentDestination?.route)
        compose.onNodeWithText("Skills").assertIsSelected()
        compose.onNodeWithText("Personas").assertIsNotSelected()
    }

    /** Pulling the list up from the sort strip scrolls and leaves the order alone; pulling sideways changes it. */
    @Test
    fun theSortStripTellsScrollingFromChoosing() {
        start()
        open(Screen.PersonaList.createRoute("p5", "p5r"))
        waitForText("Registered")
        fun middle(text: String) = compose.onNodeWithText(text).fetchSemanticsNode().boundsInRoot.center
        val level = middle("Level")
        compose.onRoot().performTouchInput { swipe(level, Offset(level.x + 6, level.y - 90), 200) }
        compose.waitForIdle()
        assertTrue("the list moved", middle("Level").y < level.y)
        compose.onNodeWithText("Arcana").assertIsSelected()
        compose.onRoot().performTouchInput { swipe(middle("Arcana"), middle("Name"), 200) }
        compose.waitForIdle()
        compose.onNodeWithText("Name").assertIsSelected()
    }

    /** Settings, Look: the open page follows at once, the choice is kept, and the normal look's solid bar opens parts too. */
    @Test
    fun theLookIsChosenInSettings() {
        val context = ApplicationProvider.getApplicationContext<android.content.Context>()
        start()
        open(Screen.Settings.route)
        compose.onNodeWithText("Medium").assertIsSelected()
        compose.onNodeWithText("Strong").performClick().assertIsSelected()
        compose.onNodeWithText("Normal").performClick().assertIsSelected()
        compose.onNodeWithText("Glass strength").assertDoesNotExist()
        Look.load(context)
        assertEquals("kept after a restart", false to GlassStrength.STRONG, Look.glass to Look.strength)

        open(Screen.PersonaList.createRoute("p5", "p5r"))
        compose.onNodeWithText("Skills").performClick()
        compose.waitForIdle()
        assertEquals(Screen.SkillList.route, nav.currentDestination?.route)
        compose.onNodeWithText("Skills").assertIsSelected()

        open(Screen.Settings.route)
        compose.onNodeWithText("Glass").performClick()
        compose.onNodeWithText("Strong").assertIsSelected()
    }
}
