package com.persona.companion.data

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.persona.companion.models.PlaythroughProgress
import com.persona.companion.models.PlaythroughRecord
import com.persona.companion.models.PlaythroughRequest
import com.persona.companion.models.PlaythroughSlot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The same cases as tests/playthroughs.test.mjs, for the Android copy of the logic. */
class PlaythroughsTest {
    private val gson = Gson()

    private val live = LiveProgress(
        ownedPersonas = setOf("p5_p5r_Arsene", "p5_p5_Arsene", "p4_p4g_Izanagi", "p3_p3r_Orpheus"),
        completedQuests = setOf("p5r_quest_1", "p5_quest_1"),
        pinnedSocialLinks = setOf("p5r_Moon", "p3p_male_Star"),
        maxedSocialLinks = setOf("p5r_Sun", "p3p_male_Moon", "p3p_femc_Sun"),
        socialLinkRanks = mapOf("p5r_Sun" to 10, "p5r_Moon" to 3, "p3p_femc_Star" to 4, "p5_Moon" to 2),
        socialStats = mapOf("p5r_Charm" to 3, "p5r_Guts" to 5, "p5_Charm" to 2, "p3p_Courage" to 6),
        completedDayTasks = setOf("p5r|4/12", "p5|4/12"),
        dungeonSteps = setOf("p5r|madarame-s-palace|garden", "p5|madarame-s-palace|garden"),
        currentDays = mapOf("p5r" to "5/3", "p5" to "4/12")
    )
    private val requests = setOf(PlaythroughRequest("p5r", "First Request"))
    private val p5r = Playthroughs.capture(live, requests, "p5r")

    private fun add(record: PlaythroughRecord, id: String, name: String) = Playthroughs.add(record, id, name)!!

    @Test
    fun captureTakesOneGame() {
        assertEquals(setOf("p5_p5r_Arsene"), p5r.ownedPersonas)
        assertEquals(setOf("p5r_quest_1"), p5r.completedQuests)
        assertEquals(mapOf("p5r_Sun" to 10, "p5r_Moon" to 3), p5r.socialLinkRanks)
        assertEquals(mapOf("p5r_Charm" to 3, "p5r_Guts" to 5), p5r.socialStats)
        assertEquals("5/3", p5r.currentDay)
        assertEquals(setOf("p5r|madarame-s-palace|garden"), p5r.dungeonSteps)
        val p3p = Playthroughs.capture(live, emptySet(), "p3p")
        assertEquals(setOf("p3p_male_Moon", "p3p_femc_Sun"), p3p.maxedSocialLinks)
        assertEquals(mapOf("p3p_femc_Star" to 4), p3p.socialLinkRanks)
    }

    @Test
    fun replaceLeavesOtherGamesAlone() {
        val emptied = Playthroughs.replace(live, "p5r", PlaythroughProgress())
        assertTrue(Playthroughs.isEmpty(Playthroughs.capture(emptied, emptySet(), "p5r")))
        Playthroughs.GAMES.filter { it != "p5r" }.forEach {
            assertEquals(Playthroughs.capture(live, emptySet(), it), Playthroughs.capture(emptied, emptySet(), it))
        }
        assertEquals(live, Playthroughs.replace(emptied, "p5r", p5r))
    }

    @Test
    fun switchKeepsBothSlots() {
        val record = add(Playthroughs.newRecord(), "b", "Second")
        assertNull(Playthroughs.beginSwitch(record, Playthroughs.MAIN, p5r))
        val pending = Playthroughs.beginSwitch(record, "b", p5r)!!
        assertEquals(p5r, pending.slot(Playthroughs.MAIN)!!.progress)
        assertEquals(PlaythroughProgress(), pending.pending!!.progress)
        val reread = Playthroughs.readRecord(JsonParser.parseString(gson.toJson(pending)), "p5r")
        assertEquals("an interrupted switch survives a restart", pending, reread)
        val done = Playthroughs.finish(pending)
        assertEquals("b", done.active)
        assertNull(done.pending)
        assertNull(done.slot("b")!!.progress)
        assertEquals(p5r, Playthroughs.beginSwitch(done, Playthroughs.MAIN, PlaythroughProgress())!!.pending!!.progress)
    }

    @Test
    fun newGamePlusCanBeUndone() {
        val record = Playthroughs.newRecord()
        assertNull(Playthroughs.beginUndo(record))
        val pending = Playthroughs.beginReset(record, p5r, Playthroughs.carry(p5r, stats = true, personas = true))
        assertEquals(PlaythroughProgress(ownedPersonas = p5r.ownedPersonas, socialStats = p5r.socialStats), pending.pending!!.progress)
        val undo = Playthroughs.beginUndo(Playthroughs.finish(pending))!!
        assertEquals(p5r, undo.pending!!.progress)
        val undone = Playthroughs.finish(undo)
        assertEquals("a restart and its undo are both newer than the first copy", 2, undone.activeSlot.run)
        assertEquals(record.activeSlot, undone.activeSlot.copy(run = 0))
    }

    @Test
    fun onlyWhatIsAskedIsCarriedOver() {
        assertEquals(PlaythroughProgress(socialStats = p5r.socialStats), Playthroughs.carry(p5r, stats = true, personas = false))
        assertEquals(PlaythroughProgress(ownedPersonas = p5r.ownedPersonas), Playthroughs.carry(p5r, stats = false, personas = true))
        assertEquals(PlaythroughProgress(), Playthroughs.carry(p5r, stats = false, personas = false))
        assertEquals("Guts 5, Charm 3", Playthroughs.statsText(p5r, "p5r"))
    }

    @Test
    fun aLaterRunReplacesAndAnOlderOneIsIgnored() {
        fun record(run: Int, progress: PlaythroughProgress?, undo: PlaythroughProgress? = null) = PlaythroughRecord(
            Playthroughs.MAIN, listOf(PlaythroughSlot(Playthroughs.MAIN, "Playthrough 1", progress, undo, run))
        )
        val fresh = PlaythroughProgress(currentDay = "4/12")
        val late = PlaythroughProgress(currentDay = "12/5", ownedPersonas = setOf("p5_p5r_Pixie"))

        // This device restarted. The cloud still has the old run, with a little more in it than the undo copy.
        val ignored = Playthroughs.mergeBackup(record(1, null, p5r), record(0, late), fresh)
        assertEquals(false, ignored.sameActive)
        assertEquals(false, ignored.replaced)
        assertEquals(fresh, ignored.record.pending!!.progress)
        assertEquals("12/5", ignored.record.activeSlot.undo!!.currentDay)
        assertEquals(p5r.ownedPersonas + late.ownedPersonas, ignored.record.activeSlot.undo!!.ownedPersonas)

        // Another device restarted. This one follows.
        val followed = Playthroughs.mergeBackup(record(0, null), record(1, fresh, p5r), late)
        assertEquals(false, followed.sameActive)
        assertEquals(true, followed.replaced)
        assertEquals(fresh, followed.record.pending!!.progress)
        assertEquals(1, followed.record.activeSlot.run)

        val json = JsonParser.parseString(gson.toJson(followed.record))
        assertEquals(1, Playthroughs.readRecord(json, "p5r")!!.activeSlot.run)
    }

    @Test
    fun slotsAreLimitedAndNamesChecked() {
        var record = Playthroughs.newRecord()
        listOf("b", "c", "d", "e").forEach { record = add(record, it, "") }
        assertEquals((1..5).map { "Playthrough $it" }, record.slots.map { it.name })
        assertNull(Playthroughs.add(record, "f", "Six"))
        assertNull(Playthroughs.remove(record, Playthroughs.MAIN))
        assertEquals(4, Playthroughs.remove(record, "c")!!.slots.size)
        assertNull(Playthroughs.rename(record, "c", "<img src=x>"))
        assertNull(Playthroughs.rename(record, "c", "  "))
        assertEquals("Kanji first", Playthroughs.rename(record, "c", "  Kanji   first ")!!.slot("c")!!.name)
    }

    @Test
    fun mergeNeverLowers() {
        val older = PlaythroughProgress(
            pinnedSocialLinks = setOf("p5r_Sun"),
            socialLinkRanks = mapOf("p5r_Moon" to 1, "p5r_Star" to 10),
            socialStats = mapOf("p5r_Charm" to 2, "p5r_Kindness" to 4),
            currentDay = "4/20"
        )
        val merged = Playthroughs.merge(p5r, older)
        assertEquals(3, merged.socialLinkRanks["p5r_Moon"])
        assertEquals(mapOf("p5r_Charm" to 3, "p5r_Guts" to 5, "p5r_Kindness" to 4), merged.socialStats)
        assertEquals(setOf("p5r_Sun", "p5r_Star"), merged.maxedSocialLinks)
        assertEquals(setOf("p5r_Moon"), merged.pinnedSocialLinks)
        assertEquals("5/3", merged.currentDay)
        assertEquals("1/5", Playthroughs.merge(p5r, PlaythroughProgress(currentDay = "1/5")).currentDay)
    }

    @Test
    fun restoreKeepsExistingSlots() {
        val file = add(Playthroughs.newRecord(), "b", "Second").copy(active = "b")
        val mine = PlaythroughProgress(ownedPersonas = setOf("p5_p5r_Pixie"))
        val merged = Playthroughs.mergeBackup(Playthroughs.newRecord(), file, mine)
        assertEquals(false, merged.sameActive)
        assertEquals(Playthroughs.MAIN, merged.record.active)
        assertEquals(listOf(Playthroughs.MAIN, "b"), merged.record.slots.map { it.id })
        assertEquals(mine, merged.record.pending!!.progress)

        val onEmptyDevice = Playthroughs.mergeBackup(Playthroughs.newRecord(), file, PlaythroughProgress())
        assertEquals("b", Playthroughs.finish(onEmptyDevice.record).active)

        var full = Playthroughs.newRecord()
        listOf("w", "x", "y", "z").forEach { full = add(full, it, "") }
        val crowded = Playthroughs.mergeBackup(full, file, mine)
        assertEquals(listOf("Second"), crowded.skipped)
        assertEquals(full.slots, crowded.record.slots)
    }

    @Test
    fun readsOnlyValidValues() {
        val json = """{"active":"<b>","slots":[null,"x",{"id":"<b>","name":"a"},{"id":"ok1","name":"<b>","progress":{
            "ownedPersonas":["p5_p5r_<b>","p5r_Pixie","p5_p5r_Arsene","p4_p4g_Izanagi",7],
            "completedRequests":[{"gameId":"p5r","name":"<b>"},null,{"name":"First Request"},{"name":"Undone","isCompleted":false}],
            "completedQuests":["p4g_quest_1","p5r_quest_2"],
            "socialLinkRanks":{"p5r_Sun":11,"p5r_Moon":4,"p4g_Sun":3,"p5r_Star":"<b>"},
            "socialStats":{"p5r_Charm":3,"p5r_Guts":6,"p5r_Kindness":1,"p5r_Courage":3,"p5_Guts":3,"p5r_Knowledge":"4","p5r_Proficiency":2.5},
            "completedDayTasks":["p5r|4/12","p5|4/12"],"dungeonSteps":["p5r|a|b","p5|a|b","<b>",7],"currentDay":"99/99"}}]}"""
        val record = Playthroughs.readRecord(JsonParser.parseString(json), "p5r")!!
        assertEquals("ok1", record.active)
        assertEquals("Playthrough 1", record.slots.single().name)
        assertEquals(
            PlaythroughProgress(
                ownedPersonas = setOf("p5_p5r_Pixie", "p5_p5r_Arsene"),
                completedRequests = setOf(PlaythroughRequest("p5r", "First Request")),
                completedQuests = setOf("p5r_quest_2"),
                socialLinkRanks = mapOf("p5r_Moon" to 4),
                socialStats = mapOf("p5r_Charm" to 3),
                completedDayTasks = setOf("p5r|4/12"),
                dungeonSteps = setOf("p5r|a|b")
            ),
            record.slots.single().progress
        )
        assertNull(Playthroughs.readRecord(null, "p5r"))
        assertNull(Playthroughs.readRecord(JsonParser.parseString("""{"slots":"x"}"""), "p5r"))
    }

    @Test
    fun stripGameRemovesOnlyThatGame() {
        val root = JsonParser.parseString(
            """{"ownedPersonas":["p5_p5r_Alice","p5_p5_Alice",{"gameId":"p5r","personaName":"Pixie"}],
            "completedRequests":[{"gameId":"p5r","name":"a"},{"gameId":"p5","name":"a"}],
            "completedDayTasks":["p5r|4/12","p5|4/12"],"dungeonSteps":["p5r|a|b","p5|a|b"],"currentDays":{"p5r":"6/1","p5":"4/12"},
            "socialLinkRanks":{"p5r_Sun":2,"p5_Sun":3},"favoritePersonas":["p5_p5r_Alice"]}"""
        ).asJsonObject
        Playthroughs.stripGame(root, "p5r")
        assertEquals(
            JsonParser.parseString(
                """{"ownedPersonas":["p5_p5_Alice"],"completedRequests":[{"gameId":"p5","name":"a"}],
                "completedDayTasks":["p5|4/12"],"dungeonSteps":["p5|a|b"],"currentDays":{"p5":"4/12"},
                "socialLinkRanks":{"p5_Sun":3},"favoritePersonas":["p5_p5r_Alice"]}"""
            ),
            root
        )
    }

    @Test
    fun webBackupFieldsAreRead() {
        val web = """{"active":"main","slots":[{"id":"main","name":"Playthrough 1","progress":{"ownedPersonas":["p3_p3r_Orpheus"],
            "completedRequests":[{"gameId":"p3r","name":"Aigis task","isCompleted":true,"episodeAigis":true}],"completedQuests":[],
            "pinnedSocialLinks":[],"maxedSocialLinks":[],"socialLinkRanks":{},"completedDayTasks":[],"currentDay":null}}]}"""
        val progress = Playthroughs.readRecord(JsonParser.parseString(web), "p3r")!!.slots[0].progress
        assertNotNull(progress)
        assertEquals(setOf(PlaythroughRequest("p3r", "Aigis task", true, true)), progress!!.completedRequests)
        assertEquals(progress, Playthroughs.readProgress(JsonParser.parseString(gson.toJson(progress)).asJsonObject, "p3r"))
    }
}
