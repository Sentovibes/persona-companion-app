package com.persona.companion.utils

import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.SpoilerDates
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** The same cases as tests/spoilers.test.mjs. */
class SpoilerUtilsTest {
    private val file = generateSequence(File("").absoluteFile) { it.parentFile }
        .map { File(it, "app/src/main/assets/data/guides/spoiler_dates.json") }
        .first { it.exists() }
    private val dates: Map<String, SpoilerDates> = Gson().fromJson(
        file.readText(),
        TypeToken.getParameterized(Map::class.java, String::class.java, SpoilerDates::class.java).type
    )

    private fun guard(game: String, date: String?, enabled: Boolean = true) =
        SpoilerGuard(enabled, dates, if (date == null) emptyMap() else mapOf(game to date))

    @Test
    fun dateDecidesOnlyWhenBothDatesAreKnown() {
        assertFalse(SpoilerUtils.isSpoilerNow(false, true, "1/31", "4/7"))
        assertTrue(SpoilerUtils.isSpoilerNow(true, true, "11/22", null))
        assertFalse(SpoilerUtils.isSpoilerNow(true, false, "11/22", null))
        assertTrue(SpoilerUtils.isSpoilerNow(true, true, null, "3/20"))
        assertFalse(SpoilerUtils.isSpoilerNow(true, false, null, "4/7"))
        assertTrue(SpoilerUtils.isSpoilerNow(true, true, "11/22", "11/21"))
        assertFalse(SpoilerUtils.isSpoilerNow(true, true, "11/22", "11/22"))
        assertTrue(SpoilerUtils.isSpoilerNow(true, false, "11/22", "11/21"))
        assertFalse(SpoilerUtils.isSpoilerNow(true, true, "12/24", "1/5"))
        assertTrue(SpoilerUtils.isSpoilerNow(true, true, "2/3", "12/24"))
        assertTrue(SpoilerUtils.isSpoilerNow(true, true, "soon", "12/24"))
    }

    @Test
    fun bossesAndLinksFollowTheSavedDayOfTheirGame() {
        val january = guard("p5r", "1/9")
        assertFalse(january.hidesBoss("p5r", "Sumire Yoshizawa"))
        assertTrue(january.hidesBoss("p5r", "Dr. Takuto Maruki"))
        assertTrue(january.hidesBoss("p5r", "Lavenza"))
        assertTrue(january.hidesBoss("p5", "Goro Akechi"))
        assertFalse(january.hidesLink("p5r", "Councillor", "Takuto Maruki"))

        val may = guard("p5r", "5/12")
        assertTrue(may.hidesLink("p5r", "Councillor", "Takuto Maruki"))
        assertFalse(may.hidesLink("p5r", "Chariot", "Ryuji Sakamoto"))

        val none = guard("p5r", null)
        assertFalse(none.hidesBoss("p5r", "Shadow Okumura"))
        assertTrue(none.hidesLink("p5r", "Justice", "Goro Akechi"))

        // Portable: Fortune is Ryoji on the female route and Keisuke on the male one
        val october = guard("p3p", "10/1")
        assertTrue(october.hidesLink("p3p", "Fortune", ConfidantHelper.getCharacterName("p3p_femc", "Fortune")))
        assertFalse(october.hidesLink("p3p", "Fortune", ConfidantHelper.getCharacterName("p3p", "Fortune")))
        assertFalse(guard("p3p", "11/9").hidesLink("p3p", "Fortune", "Ryoji Mochizuki"))
        assertFalse(guard("p5r", null, enabled = false).hidesLink("p5r", "Justice", "Goro Akechi"))
    }

    @Test
    fun lateFightsAgainstYourOwnPartyStayHidden() {
        val fes = guard("p3fes", "1/5")
        listOf("???", "Akihiko Sanada", "Ken Amada", "Koromaru", "Mitsuru Kirijo").forEach { assertTrue(it, fes.hidesBoss("p3fes", it)) }
        assertFalse(fes.hidesBoss("p3fes", "Tenjin Musha"))
        val reload = guard("p3r", "1/5")
        listOf("???", "Akihiko", "Yukari").forEach { assertTrue(it, reload.hidesBoss("p3r", it)) }
        assertFalse(reload.hidesBossGuide("p3r", "Yukari's Archery Trial"))
    }

    @Test
    fun bossGuidesFindTheDateOfTheBossTheyCover() {
        fun at(game: String, title: String) = SpoilerUtils.guideSpoilerDate(title, dates.getValue(game).bosses)
        assertEquals("4/15", at("p4", "Yosuke's Shadow"))
        assertEquals("11/20", at("p4g", "Kunino-Sagiri"))
        assertEquals("2/13", at("p4g", "Kusumi-no-Okami (Marie's Hollow Forest Boss)"))
        assertEquals("3/20", at("p4", "Izanami-no-Okami (True Final Boss)"))
        assertEquals("11/19", at("p5r", "Shadow Sae (Leviathan / Sae Niijima)"))
        assertEquals("11/2", at("p5r", "Goro Akechi (Confidant Duel)"))
        assertEquals("11/24", at("p5r", "Black Mask (Goro Akechi)"))
        assertEquals("11/3", at("p3r", "Takaya & Jin (Moonlight Bridge)"))
        assertEquals("6/25", at("p4g", "Rise's Shadow"))
        assertEquals("12/24", at("p5r", "Yaldabaoth (God of Control)"))
        assertEquals("2/3", at("p5r", "Dr. Takuto Maruki, Azathoth & Adam Kadmon"))
        assertEquals("1/31", at("p3r", "Takaya & Jin (Tartarus 254F / End)"))
        assertNull(at("p3r", "Priestess (Arcana Boss)"))
        assertNull(at("p5r", "Shadow Kamoshida (Asmodeus / Captain Kamoshida)"))
        assertTrue(guard("p4", "12/1").hidesBossGuide("p4", "Tohru Adachi"))
        assertFalse(guard("p4", "12/1").hidesBossGuide("p4", "Shadow Naoto"))
    }

    @Test
    fun revealedSpoilersStayRevealed() {
        val dates = mapOf("p4" to SpoilerDates(mapOf("Tohru Adachi" to "12/24"), mapOf("Jester" to "5/13")))
        val days = mapOf("p4" to "4/20")
        val before = SpoilerGuard(true, dates, days)
        assertTrue(before.hidesBossGuide("p4", "Tohru Adachi"))
        assertTrue(before.hidesBoss("p4", "Tohru Adachi"))
        assertTrue(before.hidesLink("p4", "Jester"))
        val after = SpoilerGuard(
            true, dates, days,
            setOf(
                SpoilerGuard.guideKey("p4", "Tohru Adachi"),
                SpoilerGuard.bossKey("p4", "tohru adachi"),
                SpoilerGuard.linkKey("p4", "Jester")
            )
        )
        assertFalse(after.hidesBossGuide("p4", "Tohru Adachi"))
        assertFalse(after.hidesBoss("p4", "Tohru Adachi"))
        assertFalse(after.hidesLink("p4", "Jester"))
        // A reveal in one game leaves the others hidden.
        assertTrue(after.hidesLink("p4g", "Jester") == SpoilerGuard(true, dates, days).hidesLink("p4g", "Jester"))
        assertTrue(after.hidesFlagged("p4", "Magatsu-Izanagi", true))
        assertFalse(SpoilerGuard(true, dates, days, setOf(SpoilerGuard.itemKey("p4", "Magatsu-Izanagi"))).hidesFlagged("p4", "Magatsu-Izanagi", true))
    }
}
