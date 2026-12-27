package com.persona.companion.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.CleanStart
import com.persona.companion.data.cloud.CloudSyncManager
import com.persona.companion.data.database.AppDatabase
import com.persona.companion.models.RequestEntity
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Un-ticks that go to and come from other devices, with a stand-in for the cloud vault. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class CloudUntickTest {
    @get:Rule
    val cleanStart = CleanStart()

    private val context: Context = ApplicationProvider.getApplicationContext()
    private val prefs = UserPreferences(context)
    private val key = "pc_" + "a".repeat(36)
    private var vault = JsonObject()
    private var sent = JsonObject()
    private var duringSync: () -> Unit = {}

    private val sync = CloudSyncManager(context) { method, path, _, body ->
        if (method == "POST" && path == "/api/v1/vault/backup") {
            sent = JsonParser.parseString(body).asJsonObject.getAsJsonObject("backup")
            duringSync()
        }
        JsonObject().apply { add("backup", vault.deepCopy()); addProperty("version", 1) }
    }

    @Before
    fun clear() {
        listOf("cloud_sync", "playthroughs", "data_sync", "user_prefs").forEach {
            context.getSharedPreferences(it, Context.MODE_PRIVATE).edit().clear().commit()
        }
        runBlocking { Playthroughs.GAMES.forEach { AppDatabase.getDatabase(context).requestDao().deleteForGame(it) } }
    }

    private fun progress(owned: String, sun: Int, day: String, requests: String = "[]", hearts: String = "[]") = JsonParser.parseString(
        """{"favoritePersonas":$hearts,"playthroughs":{"p5r":{"active":"main","slots":[{"id":"main","name":"Playthrough 1","run":0,"progress":{
            "ownedPersonas":$owned,"completedRequests":$requests,"socialLinkRanks":{"p5r_Sun":$sun},"socialStats":{"p5r_Charm":${sun / 2}},"maxedSocialLinks":${if (sun == 10) "[\"p5r_Sun\"]" else "[]"},
            "currentDay":"$day"}}]}}}"""
    ).asJsonObject

    private fun link() = runBlocking { sync.link(key).let { assertTrue(it.toString(), it is CloudSyncManager.Outcome.Success) } }

    private fun syncNow() = runBlocking { sync.syncNow().let { assertTrue(it.toString(), it is CloudSyncManager.Outcome.Success) } }

    private suspend fun doneRequests() = AppDatabase.getDatabase(context).requestDao().getAllCompletedRequests().map { it.name }

    @Test
    fun anUntickOnAnotherDeviceArrives() = runBlocking {
        val dao = AppDatabase.getDatabase(context).requestDao()
        dao.insertAll(listOf("One", "Two").map { Gson().fromJson("""{"gameId":"p5r","name":"$it","reward":""}""", RequestEntity::class.java) })
        val both = """[{"gameId":"p5r","name":"One","isCompleted":true},{"gameId":"p5r","name":"Two","isCompleted":true}]"""
        vault = progress("""["p5_p5r_Arsene","p5_p5r_Pixie"]""", 10, "7/13", both, """["p5_p5r_Arsene","p5_p5r_Pixie"]""")
        link()
        assertEquals(setOf("p5_p5r_Arsene", "p5_p5r_Pixie"), prefs.getOwnedPersonas())
        assertEquals(listOf("One", "Two"), doneRequests())
        assertEquals(setOf("p5r_Sun"), prefs.getMaxedSocialLinks())

        vault = progress("""["p5_p5r_Pixie"]""", 9, "7/10", """[{"gameId":"p5r","name":"Two","isCompleted":true}]""", """["p5_p5r_Pixie"]""")
        syncNow()
        assertEquals(setOf("p5_p5r_Pixie"), prefs.getOwnedPersonas())
        assertEquals(setOf("p5_p5r_Pixie"), prefs.getFavoritePersonas())
        assertEquals(listOf("Two"), doneRequests())
        assertEquals(emptySet<String>(), prefs.getMaxedSocialLinks())
        assertEquals(mapOf("p5r_Sun" to 9), prefs.getSocialLinkRanks())
        assertEquals("a stat that was set back", mapOf("p5r_Charm" to 4), prefs.getSocialStats())
        assertEquals("7/10", prefs.getCurrentDays()["p5r"])
        assertEquals(null, sent.get("removed"))
    }

    @Test
    fun anUntickHereIsSentAndStays() = runBlocking {
        vault = progress("""["p5_p5r_Arsene","p5_p5r_Pixie"]""", 7, "7/13")
        link()
        prefs.toggleOwnedPersona("p5_p5r_Arsene")
        prefs.setSocialLinkRank("p5r_Sun", 5)
        // A server that does not know un-ticks yet still answers with the old progress
        repeat(2) {
            syncNow()
            assertEquals("""{"p5r/main/0/ownedPersonas":{"p5r_Arsene":"1"},"p5r/main/0/socialLinkRanks":{"p5r_Sun":"7"}}""", sent.get("removed").toString())
            assertEquals(0, sent.getAsJsonArray("ownedPersonas").size())
            assertEquals(setOf("p5_p5r_Pixie"), prefs.getOwnedPersonas())
            assertEquals(mapOf("p5r_Sun" to 5), prefs.getSocialLinkRanks())
        }
        vault = progress("""["p5_p5r_Pixie"]""", 5, "7/13")
        syncNow()
        syncNow()
        assertEquals(null, sent.get("removed"))
    }

    @Test
    fun ticksChangedDuringASyncAreKept() = runBlocking {
        vault = progress("""["p5_p5r_Arsene","p5_p5r_Pixie"]""", 7, "7/13")
        link()
        duringSync = {
            prefs.toggleOwnedPersona("p5_p5r_Arsene")
            prefs.toggleOwnedPersona("p5_p5r_Jack Frost")
        }
        syncNow()
        duringSync = {}
        assertEquals(setOf("p5_p5r_Pixie", "p5_p5r_Jack Frost"), prefs.getOwnedPersonas())
        syncNow()
        assertEquals("""{"p5r/main/0/ownedPersonas":{"p5r_Arsene":"1"}}""", sent.get("removed").toString())
        assertEquals("""["p5_p5r_Jack Frost"]""", sent.get("ownedPersonas").toString())
    }

    @Test
    fun aPlaythroughThatIsNotActiveIsUntickedToo() = runBlocking {
        vault = progress("""["p5_p5r_Arsene","p5_p5r_Pixie"]""", 7, "7/13")
        link()
        val store = PlaythroughStore(context)
        store.add("p5r", "Second")
        store.switchTo("p5r", store.overview("p5r").record.slots.last().id)
        assertEquals(emptySet<String>(), prefs.getOwnedPersonas())
        vault = progress("""["p5_p5r_Pixie"]""", 7, "7/13")
        syncNow()
        assertEquals(emptySet<String>(), prefs.getOwnedPersonas())
        store.switchTo("p5r", "main")
        assertEquals(setOf("p5_p5r_Pixie"), prefs.getOwnedPersonas())
    }
}
