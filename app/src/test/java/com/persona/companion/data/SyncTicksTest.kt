package com.persona.companion.data

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Checks SyncTicks against tests/sync-ticks-cases.json, which the web tests also use. */
class SyncTicksTest {
    private val root = generateSequence(File("").absoluteFile) { it.parentFile }.first { File(it, "tests/sync-ticks-cases.json").exists() }

    @Test
    fun sharedCases() {
        val cases = JsonParser.parseString(File(root, "tests/sync-ticks-cases.json").readText()).asJsonObject.getAsJsonArray("cases")
        cases.map { it.asJsonObject }.forEach { case ->
            val name = case.get("name").asString
            val agreed = case.get("agreed").takeIf { it.isJsonObject }?.let { SyncTicks.fromJson(it.toString()) }
            val mine = case.getAsJsonObject("mine")
            assertEquals(name, case.getAsJsonObject("sent"), SyncTicks.outgoing(mine, agreed))
            assertEquals(name, case.getAsJsonObject("dropped"), SyncTicks.toJson(SyncTicks.dropped(agreed, case.getAsJsonObject("vault"), mine)))
        }
    }

    @Test
    fun aDamagedMemoryCountsAsNone() {
        listOf(null, "", "null", "[]", "{", """{"a":1}""").forEach { assertEquals(it, null, SyncTicks.fromJson(it)) }
        assertEquals(emptyMap<String, Any>(), SyncTicks.entries(JsonObject()))
    }
}
