package com.persona.companion.data

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The link files hold more than links and ranks. Only real ones may reach the screens. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class SocialLinkLoaderTest {
    private lateinit var context: Context

    @Before
    fun setUp() {
        val dir = System.getProperty("robolectric.dependency.dir")
        assumeTrue(dir != null && java.io.File(dir).listFiles().orEmpty().any { it.name.endsWith(".jar") && it.length() > 1_000_000 })
        context = ApplicationProvider.getApplicationContext()
    }

    private fun links(game: String) = SocialLinkLoader.loadSocialLinks(context, game)!!.socialLinks

    @Test
    fun reloadsExtraBlocksAreNotLinks() {
        val reload = links("p3r")
        assertEquals(22, reload.size)
        assertTrue(reload.none { it.arcana.startsWith("EXTRA:") })
    }

    @Test
    fun onlyRanksBecomeRankCards() {
        for (game in listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")) {
            for (link in links(game)) {
                val odd = link.ranks.filterNot { it.rankName.startsWith("Rank ") }
                assertTrue("$game ${link.arcana}: ${odd.map { it.rankName }}", odd.isEmpty())
            }
        }
    }

    @Test
    fun everyLinkHasAPicture() {
        listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r").forEach { game ->
            links(game).forEach { link ->
                val path = com.persona.companion.utils.LinkPictures.path(game, link.characterName!!)
                assertTrue("$game ${link.arcana}: $path", runCatching { context.assets.open(path).close() }.isSuccess)
            }
        }
        val female = com.persona.companion.utils.LinkPictures.path("p3p", "SEES", femaleLead = true)
        assertEquals("images/links/p3/protagonist_female.webp", female)
        context.assets.open(female).close()
    }

    @Test
    fun theOriginalPersona5HasItsOwnRequirements() {
        fun needs(game: String, link: String) = links(game).first { it.arcana == link }.ranks.associate { it.rankName to it.requirements }
        assertTrue(needs("p5", "Empress")["Rank 2"]!!.contains("Proficiency Lv 5"))
        assertNull(needs("p5", "Empress")["Rank 4"])
        assertNull(needs("p5r", "Empress")["Rank 2"])
        assertTrue(needs("p5r", "Empress")["Rank 4"]!!.contains("Proficiency Lv 5"))
        val akechi = links("p5").first { it.arcana == "Justice" }
        assertNull("no hangouts in Kichijoji", akechi.details)
        assertEquals(listOf("Rank 1 to 10: Auto"), akechi.ranks.map { it.rankName })
        assertNotNull(links("p5r").first { it.arcana == "Justice" }.details)
    }

    @Test
    fun thirdAwakeningIsItsOwnCardInGoldenAndRoyalOnly() {
        assertNotNull(links("p4g").first { it.arcana == "Magician" }.thirdAwakening)
        assertNotNull(links("p5r").first { it.arcana == "Priestess" }.thirdAwakening)
        assertNull(links("p4").first { it.arcana == "Magician" }.thirdAwakening)
        assertNull(links("p5").first { it.arcana == "Priestess" }.thirdAwakening)
    }

    @Test
    fun whoMayaIsStaysASecret() {
        for (game in listOf("p3fes", "p3p", "p3r")) {
            assertEquals("Maya", com.persona.companion.utils.ConfidantHelper.getCharacterName(game, "Hermit"))
        }
    }
}
