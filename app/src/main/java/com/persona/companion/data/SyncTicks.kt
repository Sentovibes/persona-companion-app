package com.persona.companion.data

import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.JsonPrimitive
import com.persona.companion.data.database.legacyRequestName
import com.persona.companion.utils.DayPlanner

/** Entries by group: { "p5r/main/0/ownedPersonas": { "p5r_Arsene": "1" } }, so game, slot, run and field. */
typealias Ticks = Map<String, Map<String, String>>

/**
 * Cloud Sync: what changed since last time. A plain merge can only add, so a device that still has a tick would bring
 * it back after it was removed on another one. Each device therefore remembers what it and the cloud agreed on, and
 * sends only its changes since then, with the ones it took back in `removed`. All of these work on backups.
 * Mirrors SyncTicks in docs/playthroughs.js, and tests/sync-ticks-cases.json checks both.
 */
object SyncTicks {
    private val SERIES_PREFIX = Regex("""^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)""")
    private val FAVORITES = listOf("favoritePersonas", "favoriteEnemies")
    private val LISTS = listOf(
        "ownedPersonas", "completedRequests", "completedQuests", "pinnedSocialLinks", "maxedSocialLinks",
        "completedDayTasks", "dungeonSteps"
    )

    private val LEVELS = listOf("socialLinkRanks", "socialStats")

    /** A list this long that is suddenly empty was lost (a cleared or damaged storage), not un-ticked one by one. */
    private const val LOST = 10

    fun shortName(key: String): String = key.replace(SERIES_PREFIX, "")

    fun requestName(name: String, aigis: Boolean): String = (if (aigis) "aigis:" else "") + legacyRequestName(name)

    private fun JsonElement.text(): String? = takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString
    private fun JsonObject.text(name: String): String? = get(name)?.text()
    private fun JsonObject.child(name: String): JsonObject? = get(name)?.takeIf { it.isJsonObject }?.asJsonObject
    private fun JsonObject.list(name: String): JsonArray? = get(name)?.takeIf { it.isJsonArray }?.asJsonArray
    private fun Ticks.holds(group: String, name: String, value: String) = this[group]?.get(name) == value

    private fun name(field: String, entry: JsonElement): String? {
        if (field == "completedRequests") {
            val request = entry.takeIf { it.isJsonObject }?.asJsonObject ?: return null
            val aigis = request.get("episodeAigis")?.takeIf { it.isJsonPrimitive }?.asBoolean ?: false
            return request.text("name")?.let { requestName(it, aigis) }
        }
        val key = entry.text() ?: return null
        return when (field) {
            "ownedPersonas" -> shortName(key)
            "completedDayTasks" -> DayPlanner.migrateDayKey(key)
            else -> key
        }
    }

    private fun game(entry: JsonElement): String? =
        if (entry.isJsonObject) entry.asJsonObject.text("gameId")?.takeIf { it in Playthroughs.GAMES }
        else entry.text()?.let { Playthroughs.gameOfPersona(it) }

    private fun eachSlot(backup: JsonObject, visit: (game: String, slot: JsonObject, scope: String, active: Boolean) -> Unit) {
        backup.child("playthroughs")?.entrySet()?.forEach { (game, value) ->
            val record = value.takeIf { it.isJsonObject }?.asJsonObject ?: return@forEach
            record.list("slots")?.forEach { element ->
                val slot = element.takeIf { it.isJsonObject }?.asJsonObject ?: return@forEach
                val id = slot.text("id") ?: return@forEach
                val run = slot.get("run")?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asInt ?: 0
                visit(game, slot, "$game/$id/$run", id == record.text("active"))
            }
        }
    }

    /** The backup with only the entries [keep] (group, name, value) says yes to. */
    private fun filter(backup: JsonObject, keep: (String, String, String) -> Boolean): JsonObject {
        val out = backup.deepCopy()
        fun part(progress: JsonObject, scopeOf: (JsonElement) -> String?) {
            LISTS.forEach { field ->
                val kept = JsonArray()
                val all = progress.list(field) ?: return@forEach
                all.forEach { entry ->
                    val scope = scopeOf(entry)
                    val name = name(field, entry)
                    if (scope == null || name == null || keep("$scope/$field", name, "1")) kept.add(entry)
                }
                progress.add(field, kept)
            }
            LEVELS.forEach { field ->
                val levels = progress.child(field) ?: return@forEach
                levels.keySet().toList().forEach { key ->
                    val scope = scopeOf(JsonPrimitive(key)) ?: return@forEach
                    val level = levels.get(key).takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asInt ?: return@forEach
                    if (!keep("$scope/$field", key, level.toString())) levels.remove(key)
                }
            }
        }
        val active = mutableMapOf<String, String>()
        eachSlot(out) { game, slot, scope, isActive ->
            if (isActive) active[game] = scope
            val progress = slot.child("progress") ?: return@eachSlot
            part(progress) { scope }
            val day = progress.text("currentDay")
            if (day != null && !keep("$scope/currentDay", "", day)) progress.remove("currentDay")
        }
        // The top-level fields repeat each game's active slot
        part(out) { entry -> game(entry)?.let { active[it] } }
        out.child("currentDays")?.let { days ->
            days.keySet().toList().forEach { game ->
                val scope = active[game] ?: return@forEach
                val day = days.get(game).text() ?: return@forEach
                if (!keep("$scope/currentDay", "", day)) days.remove(game)
            }
        }
        FAVORITES.forEach { field ->
            val all = out.list(field) ?: return@forEach
            val kept = JsonArray()
            all.forEach { entry -> if (entry.text()?.let { keep(field, shortName(it), "1") } != false) kept.add(entry) }
            out.add(field, kept)
        }
        return out
    }

    fun entries(backup: JsonObject): Ticks {
        val out = mutableMapOf<String, MutableMap<String, String>>()
        filter(backup) { group, name, value -> out.getOrPut(group) { mutableMapOf() }[name] = value; true }
        return out
    }

    /** What [held] has and the backup does not have any more, or has with another value. */
    private fun gone(held: Ticks?, backup: JsonObject): Ticks {
        val now = entries(backup)
        val known = mutableSetOf<String>()
        eachSlot(backup) { _, _, scope, _ -> known += scope }
        // A game without any progress is left out of a backup
        Playthroughs.GAMES.filter { backup.child("playthroughs")?.has(it) != true }.forEach { known += "$it/${Playthroughs.MAIN}/0" }
        return held.orEmpty().mapNotNull { (group, names) ->
            when {
                group !in FAVORITES && group.substringBeforeLast('/') !in known -> null
                names.size >= LOST && group !in now -> null
                else -> group to names.filter { (name, value) -> !now.holds(group, name, value) }
            }
        }.filter { it.second.isNotEmpty() }.toMap()
    }

    private fun Ticks.pick(test: (String, String, String) -> Boolean): Ticks =
        mapValues { (group, names) -> names.filter { (name, value) -> test(group, name, value) } }.filterValues { it.isNotEmpty() }

    private fun join(a: Ticks, b: Ticks): Ticks =
        (a.keys + b.keys).associateWith { a[it].orEmpty() + b[it].orEmpty() }

    /** What to send: this device's changes since [agreed]. Everything when nothing was agreed yet. */
    fun outgoing(mine: JsonObject, agreed: Ticks?): JsonObject {
        if (agreed == null) return mine
        val removed = gone(agreed, mine)
        return filter(mine) { group, name, value -> !agreed.holds(group, name, value) }
            .apply { if (removed.isNotEmpty()) add("removed", toJson(removed)) }
    }

    /** What to take out here, because another device took it out of the cloud. */
    fun dropped(agreed: Ticks?, vault: JsonObject, now: JsonObject): Ticks {
        val here = entries(now)
        return gone(agreed, vault).pick { group, name, value -> here.holds(group, name, value) }
    }

    /**
     * The cloud's backup without what was taken back here and has not reached the cloud yet. [mine] is what was sent
     * a moment ago, so a tick removed during the sync stays removed.
     */
    fun incoming(vault: JsonObject, agreed: Ticks?, mine: JsonObject?, now: JsonObject): JsonObject {
        val back = listOf(gone(agreed, now), gone(mine?.let { entries(it) }, now))
        return filter(vault) { group, name, value -> back.none { it.holds(group, name, value) } }
    }

    /** What to remember for next time: what the cloud has and this device had too, and what still has to go here. */
    fun agree(vault: JsonObject, agreed: Ticks?, mine: JsonObject?, after: JsonObject): Ticks {
        val here = entries(after)
        val sent = mine?.let { entries(it) }.orEmpty()
        return join(
            entries(vault).pick { group, name, value ->
                here.holds(group, name, value) || sent.holds(group, name, value) || agreed.orEmpty().holds(group, name, value)
            },
            gone(agreed, vault).pick { group, name, value -> here.holds(group, name, value) }
        )
    }

    fun toJson(ticks: Ticks): JsonObject = JsonObject().apply {
        ticks.forEach { (group, names) -> add(group, JsonObject().apply { names.forEach { (name, value) -> addProperty(name, value) } }) }
    }

    fun fromJson(text: String?): Ticks? = try {
        text?.let { JsonParser.parseString(it).asJsonObject }?.entrySet()
            ?.associate { (group, names) -> group to names.asJsonObject.entrySet().associate { (name, value) -> name to value.asString } }
    } catch (_: Exception) {
        null
    }
}
