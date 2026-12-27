package com.persona.companion.data

import android.content.Context
import android.util.Log
import com.persona.companion.models.DialogueChoice
import com.persona.companion.models.SocialLink
import com.persona.companion.models.SocialLinkDetails
import com.persona.companion.models.SocialLinkDialogue
import com.persona.companion.models.SocialLinkRank
import com.persona.companion.models.SocialLinksData
import org.json.JSONArray
import org.json.JSONObject

object SocialLinkLoader {
    private const val TAG = "SocialLinkLoader"

    fun loadSocialLinks(context: Context, gameId: String): SocialLinksData? {
        return try {
            val prefs = UserPreferences(context)
            val effectiveGameId = if (gameId == "p3p") {
                if (prefs.getP3PProtagonist() == UserPreferences.P3PProtagonist.FEMC) "p3p_femc" else "p3p_male"
            } else {
                gameId
            }
            val filename = getSocialLinkFilename(context, gameId) ?: return null
            val jsonString = context.assets.open(filename).bufferedReader().use { it.readText() }
            parseSocialLinksJson(effectiveGameId, jsonString)
        } catch (e: Exception) {
            Log.e(TAG, "Error loading social links for $gameId", e)
            null
        }
    }

    /** The game's link file as text, for checks that read the raw data. */
    fun loadRawJson(context: Context, gameId: String): String? =
        runCatching { getSocialLinkFilename(context, gameId)?.let { name -> context.assets.open(name).bufferedReader().use { it.readText() } } }.getOrNull()

    private fun getSocialLinkFilename(context: Context, gameId: String): String? {
        return when (gameId) {
            "p3fes" -> "data/social-links/p3fes_social_links.json"
            "p3p" -> {
                val prefs = UserPreferences(context)
                when (prefs.getP3PProtagonist()) {
                    UserPreferences.P3PProtagonist.MALE -> "data/social-links/p3p_male_social_links.json"
                    UserPreferences.P3PProtagonist.FEMC -> "data/social-links/p3p_femc_social_links.json"
                }
            }
            "p3r"       -> "data/social-links/p3r_social_links.json"
            "p4", "p4g" -> "data/social-links/p4+p4g_social_links.json"
            "p5", "p5r" -> "data/social-links/p5+p5r_social_links.json"
            else -> null
        }
    }

    /** Akechi can only be met in Royal. In the original his ranks come from the story. */
    private fun storyAkechi(royal: JSONObject) = JSONObject()
        .put("Rank 1 to 10: Auto", JSONObject().put("Requirements", "The story raises these ranks, starting on 6/10. Meeting Akechi yourself is only in Royal."))
        .put("UltimatePersona", royal.opt("UltimatePersona"))

    private fun parseSocialLinksJson(gameId: String, jsonString: String): SocialLinksData {
        val socialLinks = mutableListOf<SocialLink>()
        val root = JSONObject(jsonString)

        val arcanaIter = root.keys()
        while (arcanaIter.hasNext()) {
            val arcana = arcanaIter.next()
            // Reload's file ends with "EXTRA:" blocks (phone invitations, film festival, Koromaru walks). They are not links.
            if (arcana.startsWith("EXTRA:")) continue
            val arcanaData = root.optJSONObject(arcana)?.let {
                if (gameId == "p5" && it.optJSONObject("Details")?.optBoolean("P5R Reworked") == true) storyAkechi(it) else it
            } ?: continue

            val isP4GExclusive = arcanaData.optBoolean("P4G Exclusive", false)
            val isP5RExclusive = arcanaData.optBoolean("P5R Exclusive", false)
            if (isP4GExclusive && gameId == "p4") continue
            if (isP5RExclusive && gameId == "p5") continue

            // Parse Details block
            val details = arcanaData.optJSONObject("Details")?.let { d ->
                SocialLinkDetails(
                    trigger    = d.optString("Trigger").takeIf { it.isNotEmpty() },
                    schedule   = d.optString("Schedule").takeIf { it.isNotEmpty() }
                        ?.let { com.persona.companion.utils.LinkAvailability.editionOf(gameId, it) },
                    timeOfDay  = d.optString("Time of Day").takeIf { it.isNotEmpty() },
                    location   = d.optString("Location").takeIf { it.isNotEmpty() }
                )
            }

            val ranks = mutableListOf<SocialLinkRank>()
            var rankNumber = 1

            // Auto ranks at top level: "Rank N: Auto": { "Requirements": "..." }
            val topKeys = arcanaData.keys()
            while (topKeys.hasNext()) {
                val key = topKeys.next()
                // Only "Rank ..." entries are ranks. Other blocks, such as ThirdAwakening, are read further down.
                if (!key.startsWith("Rank ") || key == "Rank Up Progression") continue
                val rankData = arcanaData.optJSONObject(key) ?: continue
                val benefit = rankData.optJSONObject("Benefit")?.let { b ->
                    com.persona.companion.models.SocialLinkBenefit(
                        name = b.optString("Name", ""),
                        description = b.optString("Description", "")
                    )
                }
                val unlocks = rankData.optJSONArray("Unlocks")?.let { array ->
                    List(array.length()) { i -> array.getString(i) }
                }
                ranks.add(
                    SocialLinkRank(
                        rankNumber    = rankNumber++,
                        rankName      = key,
                        isAuto        = key.contains("Auto", ignoreCase = true),
                        requirements  = rankData.optString("Requirements").takeIf { it.isNotEmpty() },
                        benefit       = benefit,
                        unlocks       = unlocks
                    )
                )
            }

            // Rank Up Progression block
            arcanaData.optJSONObject("Rank Up Progression")?.let { progression ->
                val rankIter = progression.keys()
                while (rankIter.hasNext()) {
                    val rankKey = rankIter.next()
                    val rankData = progression.optJSONObject(rankKey) ?: continue

                    // Vanilla P5 shares the P5R file; its own Twins requests are stored as "P5 Task" / "P5 Guide" / "P5 Requirements".
                    val isVanillaP5  = gameId == "p5"
                    val task         = (if (isVanillaP5) rankData.optString("P5 Task") else "")
                        .ifEmpty { rankData.optString("Task") }.takeIf { it.isNotEmpty() }
                    val guide        = (if (isVanillaP5) rankData.optString("P5 Guide") else "")
                        .ifEmpty { rankData.optString("Guide") }.takeIf { it.isNotEmpty() }
                    val statBonus    = rankData.optString("Stat Bonus").takeIf { it.isNotEmpty() }
                    val nextPts      = rankData.optInt("Next Pts", 0)
                    val requirements = (if (isVanillaP5 && rankData.has("P5 Requirements")) rankData.optString("P5 Requirements")
                        else rankData.optString("Requirements")).takeIf { it.isNotEmpty() }
                    val dialogues    = parseDialogues(rankData.optJSONArray("Dialogues"))
                    val benefit      = rankData.optJSONObject("Benefit")?.let { b ->
                        com.persona.companion.models.SocialLinkBenefit(
                            name = b.optString("Name", ""),
                            description = b.optString("Description", "")
                        )
                    }
                    val unlocks      = rankData.optJSONArray("Unlocks")?.let { array ->
                        List(array.length()) { i -> array.getString(i) }
                    }

                    ranks.add(
                        SocialLinkRank(
                            rankNumber     = rankNumber++,
                            rankName       = rankKey,
                            isAuto         = false,
                            nextRankPoints = nextPts,
                            requirements   = requirements,
                            benefit        = benefit,
                            unlocks        = unlocks,
                            dialogues      = dialogues,
                            task           = task,
                            guide          = guide,
                            statBonus      = statBonus
                        )
                    )
                }
            }

            // Royal and Golden only
            val thirdAwakening = arcanaData.optJSONObject("ThirdAwakening").takeIf { gameId != "p5" && gameId != "p4" }?.let { t ->
                com.persona.companion.models.ThirdAwakening(
                    persona     = t.optString("Persona"),
                    name        = t.optString("Name").takeIf { it.isNotEmpty() },
                    description = t.optString("Description").takeIf { it.isNotEmpty() },
                    requirement = t.optString("Requirement").takeIf { it.isNotEmpty() }
                )
            }

            val characterName = com.persona.companion.utils.ConfidantHelper.getCharacterName(gameId, arcana)

            socialLinks.add(
                SocialLink(
                    arcana          = arcana,
                    characterName   = characterName,
                    ranks           = ranks,
                    details         = details,
                    isP4GExclusive  = isP4GExclusive,
                    isP5RExclusive  = isP5RExclusive,
                    ultimatePersona = arcanaData.optString("UltimatePersona").takeIf { it.isNotEmpty() },
                    thirdAwakening  = thirdAwakening
                )
            )
        }

        return SocialLinksData(gameId = gameId, socialLinks = socialLinks)
    }

    private fun parseDialogues(dialoguesArray: JSONArray?): List<SocialLinkDialogue> {
        if (dialoguesArray == null) return emptyList()
        val result = mutableListOf<SocialLinkDialogue>()
        for (i in 0 until dialoguesArray.length()) {
            val d = dialoguesArray.optJSONObject(i) ?: continue
            val question = d.optString("Question", "")
            val choicesArray = d.optJSONArray("Choices") ?: continue
            val choices = mutableListOf<DialogueChoice>()
            for (j in 0 until choicesArray.length()) {
                val c = choicesArray.optJSONObject(j) ?: continue
                val answer = c.optString("Answer", "")
                val points = c.optInt("Points", 0)
                val flag = c.optString("Flag", "").takeIf { it.isNotEmpty() }
                val isPhone = question.contains("Phone", ignoreCase = true)
                choices.add(DialogueChoice(text = answer, points = points, isPhoneChoice = isPhone, flag = flag))
            }
            if (choices.isNotEmpty()) result.add(SocialLinkDialogue(question = question, choices = choices))
        }
        return result
    }
}
