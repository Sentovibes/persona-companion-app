package com.persona.companion.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.CleanStart
import com.persona.companion.data.backup.UserDataBackupManager
import com.persona.companion.models.PlaythroughProgress
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Backups and Cloud Sync use the same restore, run here against the app's real storage. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class BackupRestoreTest {
    @get:Rule
    val cleanStart = CleanStart()

    private lateinit var context: Context
    private lateinit var prefs: UserPreferences
    private lateinit var slots: PlaythroughStore

    @Before
    fun setUp() {
        val dir = System.getProperty("robolectric.dependency.dir")
        assumeTrue(dir != null && java.io.File(dir).listFiles().orEmpty().any { it.name.endsWith(".jar") && it.length() > 1_000_000 })
        context = ApplicationProvider.getApplicationContext()
        prefs = UserPreferences(context)
        slots = PlaythroughStore(context)
    }

    private fun export(): JsonObject = runBlocking { JsonParser.parseString(UserDataBackupManager.exportToJson(context)).asJsonObject }
    private fun restore(json: JsonObject) = runBlocking { UserDataBackupManager.importFromJson(context, json).getOrThrow() }

    private fun lateGame() {
        prefs.addOwnedPersona("p5_p5r_Arsene")
        prefs.restoreSocialLinkRank("p5r_Sun", 8)
        prefs.restoreCurrentDay("p5r", "12/20")
    }

    @Test
    fun todaySettingsComeBackPerGame() {
        val wanted = com.persona.companion.models.TodayPrefs(goals = listOf("Star"), romance = "Star", ending = "true")
        prefs.setTodayPrefs("p5r", wanted)
        val backup = export()
        backup.getAsJsonObject("todayPrefs").add("p4g_today", JsonParser.parseString("""{"goals":7}"""))
        backup.getAsJsonObject("todayPrefs").add("nonsense", JsonObject())
        prefs.setTodayPrefs("p5r", com.persona.companion.models.TodayPrefs())
        prefs.setTodayPrefs("p4", com.persona.companion.models.TodayPrefs(ending = "normal"))
        restore(backup)
        assertEquals(wanted, prefs.getTodayPrefs("p5r"))
        assertEquals("normal", prefs.getTodayPrefs("p4").ending)
        assertEquals(setOf("p5r_today", "p4_today"), prefs.getAllTodayPrefs().keys)
        // A backup from before this setting, or from the cloud, changes nothing
        restore(JsonObject())
        assertEquals(wanted, prefs.getTodayPrefs("p5r"))
    }

    @Test
    fun anOldCopyDoesNotUndoNewGamePlus() = runBlocking {
        lateGame()
        val old = export()
        slots.startNewGamePlus("p5r", PlaythroughStore.CarryOver(Playthroughs.MAIN))
        restore(old)
        assertNull(prefs.getCurrentDays()["p5r"])
        assertEquals(emptyMap<String, Int>(), prefs.getSocialLinkRanks())
        assertEquals(setOf("p5_p5r_Arsene"), prefs.getOwnedPersonas())

        slots.undoNewGamePlus("p5r")
        assertEquals("12/20", prefs.getCurrentDays()["p5r"])
        assertEquals(mapOf("p5r_Sun" to 8), prefs.getSocialLinkRanks())
    }

    @Test
    fun newGamePlusFromAnotherDeviceIsFollowed() = runBlocking {
        lateGame()
        val before = export()
        slots.startNewGamePlus("p5r", null)
        prefs.restoreCurrentDay("p5r", "4/12")
        val restarted = export()
        slots.undoNewGamePlus("p5r")

        // The same device as it was before the restart
        context.getSharedPreferences("playthroughs", Context.MODE_PRIVATE).edit().clear().commit()
        restore(before)
        assertEquals("12/20", prefs.getCurrentDays()["p5r"])
        restore(restarted)
        assertEquals("4/12", prefs.getCurrentDays()["p5r"])
        assertEquals(emptySet<String>(), prefs.getOwnedPersonas())
        slots.undoNewGamePlus("p5r")
        assertEquals("12/20", prefs.getCurrentDays()["p5r"])
    }

    @Test
    fun newGamePlusCanCarryOverFromAnotherPlaythrough() = runBlocking {
        lateGame()
        prefs.setSocialStat("p5r_Charm", 4)
        slots.add("p5r", "NG+", PlaythroughStore.CarryOver(Playthroughs.MAIN, personas = false))
        slots.add("p5r", "Empty")
        val (_, carried, empty) = slots.overview("p5r").record.slots
        assertEquals(PlaythroughProgress(socialStats = mapOf("p5r_Charm" to 4)), carried.progress)
        assertEquals(PlaythroughProgress(), empty.progress)

        slots.switchTo("p5r", empty.id)
        slots.startNewGamePlus("p5r", PlaythroughStore.CarryOver(Playthroughs.MAIN))
        assertEquals(setOf("p5_p5r_Arsene"), prefs.getOwnedPersonas())
        assertEquals(mapOf("p5r_Charm" to 4), prefs.getSocialStats())
        assertNull(prefs.getCurrentDays()["p5r"])

        slots.switchTo("p5r", Playthroughs.MAIN)
        assertEquals("the playthrough it came from is untouched", "12/20", prefs.getCurrentDays()["p5r"])
        assertEquals(mapOf("p5r_Sun" to 8), prefs.getSocialLinkRanks())
    }

    /** One field of the wrong shape used to stop the restore part-way, after the fields before it were applied. */
    @Test
    fun anOddlyShapedFieldDoesNotStopTheRestore() {
        val file = JsonParser.parseString(
            """{"favoritePersonas":"not a list","recentPersonas":[{"gameId":"p5r","name":"Arsene","timestamp":"yesterday"}],
               "socialLinkRanks":[],"preferences":[],"currentDays":{"p5r":"6/1"},"ownedPersonas":["p5_p5r_Arsene"]}"""
        ).asJsonObject
        restore(file)
        assertEquals("6/1", prefs.getCurrentDays()["p5r"])
        assertEquals(setOf("p5_p5r_Arsene"), prefs.getOwnedPersonas())
        assertEquals(listOf("Arsene"), prefs.getRecentPersonas().map { it.name })
    }

    /** Persona 3 Reload must leave Episode Aigis at once when a restore turns the setting off. */
    @Test
    fun aRestoreThatHidesEpisodeAigisLeavesIt() {
        AppPreferences(context).setShowEpisodeAigis(true)
        EpisodeMode.set(context, true)
        assertEquals(true, EpisodeMode.isAigis)
        restore(JsonParser.parseString("""{"preferences":{"show_episode_aigis":"false"}}""").asJsonObject)
        assertEquals(false, EpisodeMode.isAigis)
        AppPreferences(context).setShowEpisodeAigis(true)
        EpisodeMode.set(context, false)
    }

    @Test
    fun savedBuildsAndLevelsAreInTheBackup() {
        prefs.setPersonaBuild("p5r", "Arsene", UserPreferences.SavedBuild("damage", listOf("Eiha")))
        prefs.setPersonaBuild("p5r", "Pixie", UserPreferences.SavedBuild("healer", null))
        prefs.setSkillPlannerLevel("p5r", 42)
        val file = export()
        prefs.setPersonaBuild("p5r", "Arsene", null)
        prefs.setPersonaBuild("p5r", "Pixie", null)
        prefs.setSkillPlannerLevel("p5r", 0)
        restore(file)
        assertEquals(UserPreferences.SavedBuild("damage", listOf("Eiha")), prefs.getPersonaBuild("p5r", "Arsene"))
        assertEquals(UserPreferences.SavedBuild("healer", null), prefs.getPersonaBuild("p5r", "Pixie"))
        assertEquals(42, prefs.getSkillPlannerLevel("p5r"))
    }
}
