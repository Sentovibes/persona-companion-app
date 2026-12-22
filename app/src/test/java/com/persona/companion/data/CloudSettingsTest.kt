package com.persona.companion.data

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.data.cloud.CloudSyncManager.Companion.withoutUnchangedSettings
import org.junit.Assert.assertEquals
import org.junit.Test

/** What a sync sends, so a phone that was away does not undo settings changed on another device. */
class CloudSettingsTest {
    private fun json(text: String): JsonObject = JsonParser.parseString(text).asJsonObject

    private val last = json("""{"preferences":{"p3p_protagonist":"FEMC","show_dlc":"true","no_spoilers_mode":"true"},
        "plannerLevels":{"p5r":20,"p4g":30},"personaBuilds":{"p5r/Arsene":{"role":"attacker","skills":["Eiha"]}}}""")

    @Test
    fun onlyChangedSettingsAreSent() {
        val now = json("""{"ownedPersonas":["p5_p5r_Arsene"],
            "preferences":{"p3p_protagonist":"FEMC","show_dlc":"false","no_spoilers_mode":"true"},
            "plannerLevels":{"p5r":20,"p4g":31,"p5":5},"personaBuilds":{"p5r/Arsene":{"role":"attacker","skills":["Eiha"]}}}""")
        assertEquals(json("""{"ownedPersonas":["p5_p5r_Arsene"],
            "preferences":{"p3p_protagonist":"FEMC","show_dlc":"false"},"plannerLevels":{"p4g":31,"p5":5},"personaBuilds":{}}"""),
            withoutUnchangedSettings(now, last))
    }

    @Test
    fun theFirstSyncSendsEverything() {
        assertEquals(last, withoutUnchangedSettings(last, null))
        assertEquals(last, withoutUnchangedSettings(last, json("{}")))
    }
}
