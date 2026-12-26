package com.persona.companion.data

import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.persona.companion.models.PlaythroughPending
import com.persona.companion.models.PlaythroughProgress
import com.persona.companion.models.PlaythroughRecord
import com.persona.companion.models.PlaythroughRequest
import com.persona.companion.models.PlaythroughSlot
import com.persona.companion.utils.DayPlanner

/** The preference values that belong to playthroughs, for all games at once. */
data class LiveProgress(
    val ownedPersonas: Set<String> = emptySet(),
    val completedQuests: Set<String> = emptySet(),
    val pinnedSocialLinks: Set<String> = emptySet(),
    val maxedSocialLinks: Set<String> = emptySet(),
    val socialLinkRanks: Map<String, Int> = emptyMap(),
    val socialStats: Map<String, Int> = emptyMap(),
    val completedDayTasks: Set<String> = emptySet(),
    val dungeonSteps: Set<String> = emptySet(),
    val currentDays: Map<String, String> = emptyMap()
)

data class PlaythroughCounts(
    val personas: Int,
    val requests: Int,
    val quests: Int,
    val links: Int,
    val pinned: Int,
    val days: Int,
    val dungeonAreas: Int,
    val stats: Int
)

/**
 * [sameActive] is false when the backup's current progress belongs in a slot, or a run, that is not active here.
 * [replaced] is true when the active slot moved to a later run from the backup.
 */
data class PlaythroughMerge(
    val record: PlaythroughRecord,
    val sameActive: Boolean,
    val skipped: List<String>,
    val replaced: Boolean = false
)

/** Playthrough slots and New Game+ reset. Mirrors Playthroughs in docs/playthroughs.js. */
object Playthroughs {
    const val MAX_SLOTS = 5
    const val MAX_NAME = 30
    private const val MAX_RUN = 9999

    /** The slot every existing user already has, with the same id on every device. */
    const val MAIN = "main"
    private const val MAIN_NAME = "Playthrough 1"

    val GAMES = listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")

    /** Each series' social stats, in the order its status screen shows them. */
    val STATS = mapOf(
        "p3" to listOf("Academics", "Charm", "Courage"),
        "p4" to listOf("Knowledge", "Courage", "Diligence", "Understanding", "Expression"),
        "p5" to listOf("Knowledge", "Guts", "Proficiency", "Kindness", "Charm")
    )

    fun topLevel(gameId: String) = if (gameId.startsWith("p3")) 6 else 5

    /** True for a stat of [gameId] above the level everyone starts at. */
    fun isSocialStat(key: String, level: Int, gameId: String) = level in 2..topLevel(gameId) &&
        gameOfKey(key) == gameId && key.drop(gameId.length + 1) in STATS[gameId.take(2)].orEmpty()

    private val KEY_GAME = Regex("""^(p3fes|p3p|p3r|p4g|p4|p5r|p5)[_|]""")
    private val SERIES_PREFIX = Regex("""^p[345]_(?=(?:p3fes|p3p|p3r|p4g|p4|p5r|p5)_)""")
    private val SLOT_ID = Regex("""[a-z0-9]{1,24}""")
    private val UNSAFE_TEXT = Regex("""[<>"`\\\u0000-\u001f]""")
    private val SPACES = Regex("""\s+""")

    fun gameOfKey(key: String): String? = KEY_GAME.find(key)?.groupValues?.get(1)

    /** Registered Personas are stored as p5_p5r_Name. */
    fun gameOfPersona(key: String): String? = gameOfKey(key.replace(SERIES_PREFIX, ""))

    private fun isPlainText(value: String, max: Int = 160) =
        value.isNotBlank() && value.length <= max && !UNSAFE_TEXT.containsMatchIn(value)

    // ── Progress ─────────────────────────────────────────────────────────────

    fun capture(live: LiveProgress, requests: Set<PlaythroughRequest>, gameId: String) = PlaythroughProgress(
        ownedPersonas = live.ownedPersonas.filter { gameOfPersona(it) == gameId }.toSet(),
        completedRequests = requests,
        completedQuests = live.completedQuests.filter { gameOfKey(it) == gameId }.toSet(),
        pinnedSocialLinks = live.pinnedSocialLinks.filter { gameOfKey(it) == gameId }.toSet(),
        maxedSocialLinks = live.maxedSocialLinks.filter { gameOfKey(it) == gameId }.toSet(),
        socialLinkRanks = live.socialLinkRanks.filterKeys { gameOfKey(it) == gameId },
        socialStats = live.socialStats.filterKeys { gameOfKey(it) == gameId },
        completedDayTasks = live.completedDayTasks.filter { gameOfKey(it) == gameId }.toSet(),
        dungeonSteps = live.dungeonSteps.filter { gameOfKey(it) == gameId }.toSet(),
        currentDay = live.currentDays[gameId]?.let { DayPlanner.normalizeDate(it) }
    )

    /** Swaps one game's values for [progress] and leaves every other game alone. Requests are stored elsewhere. */
    fun replace(live: LiveProgress, gameId: String, progress: PlaythroughProgress): LiveProgress {
        val day = progress.currentDay
        return LiveProgress(
            ownedPersonas = live.ownedPersonas.filter { gameOfPersona(it) != gameId }.toSet() + progress.ownedPersonas,
            completedQuests = live.completedQuests.filter { gameOfKey(it) != gameId }.toSet() + progress.completedQuests,
            pinnedSocialLinks = live.pinnedSocialLinks.filter { gameOfKey(it) != gameId }.toSet() + progress.pinnedSocialLinks,
            maxedSocialLinks = live.maxedSocialLinks.filter { gameOfKey(it) != gameId }.toSet() + progress.maxedSocialLinks,
            socialLinkRanks = live.socialLinkRanks.filterKeys { gameOfKey(it) != gameId } + progress.socialLinkRanks,
            socialStats = live.socialStats.filterKeys { gameOfKey(it) != gameId } + progress.socialStats,
            completedDayTasks = live.completedDayTasks.filter { gameOfKey(it) != gameId }.toSet() + progress.completedDayTasks,
            dungeonSteps = live.dungeonSteps.filter { gameOfKey(it) != gameId }.toSet() + progress.dungeonSteps,
            currentDays = if (day == null) live.currentDays - gameId else live.currentDays + (gameId to day)
        )
    }

    /** What a new run takes over from an earlier one. */
    fun carry(progress: PlaythroughProgress, stats: Boolean, personas: Boolean) = PlaythroughProgress(
        ownedPersonas = if (personas) progress.ownedPersonas else emptySet(),
        socialStats = if (stats) progress.socialStats else emptyMap()
    )

    fun canCarry(progress: PlaythroughProgress): Boolean = progress.ownedPersonas.isNotEmpty() || progress.socialStats.isNotEmpty()

    /** "Knowledge 3, Guts 4". Stats still at level 1 are left out. */
    fun statsText(progress: PlaythroughProgress, gameId: String): String = STATS[gameId.take(2)].orEmpty()
        .mapNotNull { stat -> progress.socialStats["${gameId}_$stat"]?.let { "$stat $it" } }.joinToString(", ")

    fun isEmpty(progress: PlaythroughProgress): Boolean = progress == PlaythroughProgress()

    /** Adds two sets of progress together. Nothing is lowered or removed. */
    fun merge(a: PlaythroughProgress, b: PlaythroughProgress): PlaythroughProgress {
        fun highest(one: Map<String, Int>, two: Map<String, Int>) =
            (one.keys + two.keys).associateWith { maxOf(one[it] ?: 0, two[it] ?: 0) }
        val ranks = highest(a.socialLinkRanks, b.socialLinkRanks)
        val maxed = a.maxedSocialLinks + b.maxedSocialLinks + ranks.filterValues { it == 10 }.keys
        val dayA = a.currentDay?.let { DayPlanner.ordinal(it) } ?: -1
        val dayB = b.currentDay?.let { DayPlanner.ordinal(it) } ?: -1
        return PlaythroughProgress(
            ownedPersonas = a.ownedPersonas + b.ownedPersonas,
            completedRequests = a.completedRequests + b.completedRequests,
            completedQuests = a.completedQuests + b.completedQuests,
            pinnedSocialLinks = a.pinnedSocialLinks + b.pinnedSocialLinks - maxed,
            maxedSocialLinks = maxed,
            socialLinkRanks = ranks,
            socialStats = highest(a.socialStats, b.socialStats),
            completedDayTasks = a.completedDayTasks + b.completedDayTasks,
            dungeonSteps = a.dungeonSteps + b.dungeonSteps,
            currentDay = if (dayB > dayA) b.currentDay else a.currentDay
        )
    }

    /** Takes out what another device un-ticked. A rank or date goes only when it still has that value. See [SyncTicks]. */
    fun without(progress: PlaythroughProgress, gone: (field: String) -> Map<String, String>): PlaythroughProgress {
        fun Set<String>.minusGone(field: String, name: (String) -> String = { it }): Set<String> {
            val names = gone(field)
            return if (names.isEmpty()) this else filter { name(it) !in names }.toSet()
        }
        val requests = gone("completedRequests")
        fun Map<String, Int>.minusGone(field: String): Map<String, Int> {
            val names = gone(field)
            return filter { (key, level) -> names[key] != level.toString() }
        }
        return PlaythroughProgress(
            ownedPersonas = progress.ownedPersonas.minusGone("ownedPersonas") { SyncTicks.shortName(it) },
            completedRequests = progress.completedRequests.filter { SyncTicks.requestName(it.name, it.episodeAigis) !in requests }.toSet(),
            completedQuests = progress.completedQuests.minusGone("completedQuests"),
            pinnedSocialLinks = progress.pinnedSocialLinks.minusGone("pinnedSocialLinks"),
            maxedSocialLinks = progress.maxedSocialLinks.minusGone("maxedSocialLinks"),
            socialLinkRanks = progress.socialLinkRanks.minusGone("socialLinkRanks"),
            socialStats = progress.socialStats.minusGone("socialStats"),
            completedDayTasks = progress.completedDayTasks.minusGone("completedDayTasks") { DayPlanner.migrateDayKey(it) },
            dungeonSteps = progress.dungeonSteps.minusGone("dungeonSteps"),
            currentDay = progress.currentDay?.takeIf { gone("currentDay")[""] != it }
        )
    }

    fun counts(progress: PlaythroughProgress) = PlaythroughCounts(
        personas = progress.ownedPersonas.size,
        requests = progress.completedRequests.size,
        quests = progress.completedQuests.size,
        links = (progress.socialLinkRanks.keys + progress.maxedSocialLinks).size,
        pinned = progress.pinnedSocialLinks.size,
        days = progress.completedDayTasks.size,
        dungeonAreas = progress.dungeonSteps.size,
        stats = progress.socialStats.size
    )

    fun linkWord(gameId: String): String = if (gameId.startsWith("p5")) "confidant" else "link"

    fun summary(progress: PlaythroughProgress, linkWord: String): String {
        val c = counts(progress)
        fun part(n: Int, one: String, many: String) = if (n == 0) null else "$n ${if (n == 1) one else many}"
        return listOfNotNull(
            part(c.personas, "Persona registered", "Personas registered"),
            part(c.requests, "request done", "requests done"),
            part(c.links, "$linkWord started", "${linkWord}s started"),
            part(c.days, "day done", "days done"),
            part(c.dungeonAreas, "dungeon area done", "dungeon areas done"),
            if (c.stats > 0) "social stats set" else null
        ).joinToString(", ").replaceFirstChar(Char::uppercase).ifEmpty { "No progress yet" }
    }

    fun dateLabel(day: String?): String {
        val month = day?.let { DayPlanner.monthName(it) } ?: return "No date set"
        return "$month ${day.substringAfter('/')}"
    }

    // ── Slot records ─────────────────────────────────────────────────────────

    fun newRecord() = PlaythroughRecord(MAIN, listOf(PlaythroughSlot(MAIN, MAIN_NAME)))

    fun cleanName(name: String): String? {
        if (!isPlainText(name, 200)) return null
        return name.trim().replace(SPACES, " ").take(MAX_NAME).trim()
    }

    fun nextName(record: PlaythroughRecord): String {
        val taken = record.slots.map { it.name }.toSet()
        return generateSequence(1) { it + 1 }.map { "Playthrough $it" }.first { it !in taken }
    }

    private fun PlaythroughRecord.withSlot(slot: PlaythroughSlot) =
        copy(slots = slots.map { if (it.id == slot.id) slot else it })

    /** [current] is the live progress, which the active slot does not hold itself. */
    fun progressOf(record: PlaythroughRecord, id: String, current: PlaythroughProgress): PlaythroughProgress =
        if (id == record.active) current else record.slot(id)?.progress ?: PlaythroughProgress()

    fun add(record: PlaythroughRecord, id: String, name: String, progress: PlaythroughProgress = PlaythroughProgress()): PlaythroughRecord? {
        if (record.slots.size >= MAX_SLOTS || record.slot(id) != null) return null
        return record.copy(slots = record.slots + PlaythroughSlot(id, cleanName(name) ?: nextName(record), progress))
    }

    fun rename(record: PlaythroughRecord, id: String, name: String): PlaythroughRecord? {
        val slot = record.slot(id) ?: return null
        return cleanName(name)?.let { record.withSlot(slot.copy(name = it)) }
    }

    fun remove(record: PlaythroughRecord, id: String): PlaythroughRecord? {
        if (id == record.active || record.slot(id) == null) return null
        return record.copy(slots = record.slots.filter { it.id != id })
    }

    // These return a record with a pending change. It is saved first, then its progress is written to the
    // live data, then finish() is saved. Repeating those steps is harmless.

    fun beginSwitch(record: PlaythroughRecord, id: String, current: PlaythroughProgress): PlaythroughRecord? {
        val to = record.slot(id) ?: return null
        if (id == record.active) return null
        return record.withSlot(record.activeSlot.copy(progress = current))
            .copy(pending = PlaythroughPending(id, to.progress ?: PlaythroughProgress()))
    }

    private fun nextRun(slot: PlaythroughSlot) = (slot.run + 1).coerceAtMost(MAX_RUN)

    /** [carried] is what the new run starts with, see [carry]. */
    fun beginReset(record: PlaythroughRecord, current: PlaythroughProgress, carried: PlaythroughProgress): PlaythroughRecord =
        record.withSlot(record.activeSlot.copy(undo = current, run = nextRun(record.activeSlot)))
            .copy(pending = PlaythroughPending(record.active, carried))

    fun beginUndo(record: PlaythroughRecord): PlaythroughRecord? {
        val undo = record.activeSlot.undo ?: return null
        return record.withSlot(record.activeSlot.copy(run = nextRun(record.activeSlot)))
            .copy(pending = PlaythroughPending(record.active, undo, clearUndo = true))
    }

    fun finish(record: PlaythroughRecord): PlaythroughRecord {
        val pending = record.pending ?: return record
        val slot = record.slot(pending.to) ?: return record.copy(pending = null)
        return record.withSlot(slot.copy(progress = null, undo = if (pending.clearUndo) null else slot.undo))
            .copy(active = pending.to, pending = null)
    }

    /** The older copy of a restarted slot is the run that undo goes back to, so nothing it had is lost. */
    private fun olderIntoUndo(newer: PlaythroughSlot, older: PlaythroughSlot, progress: PlaythroughProgress) =
        newer.undo?.let { if (newer.run - older.run == 1) merge(it, progress) else it }

    /**
     * Merges a backup's slots into this device. Existing slots are never removed, and are lowered only when the
     * backup holds a later run of the same slot (New Game+ on another device).
     */
    fun mergeBackup(device: PlaythroughRecord, file: PlaythroughRecord, current: PlaythroughProgress): PlaythroughMerge {
        if (device.slots.size == 1 && device.slots[0] == PlaythroughSlot(MAIN, MAIN_NAME) && isEmpty(current)) {
            val progress = file.activeSlot.progress ?: PlaythroughProgress()
            return PlaythroughMerge(file.copy(pending = PlaythroughPending(file.active, progress)), true, emptyList())
        }
        var record = device
        var live: PlaythroughProgress? = null
        var sameRun = true
        var replaced = false
        val skipped = mutableListOf<String>()
        file.slots.forEach { incoming ->
            val mine = record.slot(incoming.id)
            val progress = incoming.progress ?: PlaythroughProgress()
            if (mine == null) {
                if (record.slots.size >= MAX_SLOTS) {
                    skipped += incoming.name
                } else {
                    val taken = record.slots.map { it.name }.toSet()
                    var name = incoming.name
                    var n = 2
                    while (name in taken) {
                        name = "${incoming.name.take(MAX_NAME - 3).trim()} $n"
                        n++
                    }
                    record = record.copy(slots = record.slots + incoming.copy(name = name, progress = progress))
                }
            } else {
                val active = incoming.id == record.active
                val here = if (active) current else mine.progress ?: PlaythroughProgress()
                val (next, result) = when {
                    incoming.run == mine.run -> mine.copy(undo = mine.undo ?: incoming.undo) to merge(here, progress)
                    incoming.run > mine.run ->
                        mine.copy(undo = olderIntoUndo(incoming, mine, here), run = incoming.run) to progress
                    else -> mine.copy(undo = olderIntoUndo(mine, incoming, progress)) to here
                }
                if (active) {
                    live = result
                    sameRun = incoming.run == mine.run
                    replaced = incoming.run > mine.run
                    record = record.withSlot(next)
                } else {
                    record = record.withSlot(next.copy(progress = result))
                }
            }
        }
        live?.let { record = record.copy(pending = PlaythroughPending(record.active, it)) }
        return PlaythroughMerge(record, file.active == device.active && sameRun, skipped, replaced)
    }

    // ── Reading ──────────────────────────────────────────────────────────────
    // Saved records and backups are read the same way: only plain values that belong to the game are kept.

    private fun JsonObject.text(key: String): String? =
        get(key)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString

    private fun JsonObject.list(key: String): JsonArray =
        get(key)?.takeIf { it.isJsonArray }?.asJsonArray ?: JsonArray()

    private fun JsonObject.child(key: String): JsonObject? =
        get(key)?.takeIf { it.isJsonObject }?.asJsonObject

    private fun JsonObject.flag(key: String, default: Boolean): Boolean =
        get(key)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isBoolean }?.asBoolean ?: default

    private fun JsonObject.keys(key: String, owner: (String) -> Boolean): Set<String> =
        list(key).mapNotNull { e -> e.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString }
            .filter { isPlainText(it) && owner(it) }
            .toSet()

    /** Names with a whole number, for the ones [good] accepts. */
    private fun JsonObject.levels(field: String, good: (String, Int) -> Boolean): Map<String, Int> {
        val out = mutableMapOf<String, Int>()
        child(field)?.entrySet()?.forEach { (key, value) ->
            val level = value.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }
                ?.let { number -> runCatching { number.asDouble }.getOrNull() }
                ?.takeIf { it % 1.0 == 0.0 && it in 1.0..10.0 }
                ?.toInt()
            if (level != null && isPlainText(key) && good(key, level)) out[key] = level
        }
        return out
    }

    /** The social stats in a backup's top-level fields, for every game. */
    fun readSocialStats(root: JsonObject): Map<String, Int> =
        root.levels("socialStats") { key, level -> gameOfKey(key)?.let { isSocialStat(key, level, it) } == true }

    fun readProgress(json: JsonObject, gameId: String): PlaythroughProgress {
        val seriesPrefix = "${gameId.take(2)}_"
        val requests = json.list("completedRequests").mapNotNull { e ->
            val request = e.takeIf { it.isJsonObject }?.asJsonObject ?: return@mapNotNull null
            val name = request.text("name")?.trim()?.takeIf { isPlainText(it) } ?: return@mapNotNull null
            if (!request.flag("isCompleted", true)) return@mapNotNull null
            PlaythroughRequest(gameId, name, true, request.flag("episodeAigis", false))
        }.toSet()
        return PlaythroughProgress(
            ownedPersonas = json.keys("ownedPersonas") { gameOfPersona(it) == gameId }
                .map { seriesPrefix + it.replace(SERIES_PREFIX, "") }.toSet(),
            completedRequests = requests,
            completedQuests = json.keys("completedQuests") { it.startsWith("${gameId}_quest_") },
            pinnedSocialLinks = json.keys("pinnedSocialLinks") { gameOfKey(it) == gameId },
            maxedSocialLinks = json.keys("maxedSocialLinks") { gameOfKey(it) == gameId },
            socialLinkRanks = json.levels("socialLinkRanks") { key, rank -> rank in 1..10 && gameOfKey(key) == gameId },
            socialStats = json.levels("socialStats") { key, level -> isSocialStat(key, level, gameId) },
            completedDayTasks = json.keys("completedDayTasks") { gameOfKey(it) == gameId }
                .map { DayPlanner.migrateDayKey(it) }.toSet(),
            dungeonSteps = json.keys("dungeonSteps") { gameOfKey(it) == gameId },
            currentDay = json.text("currentDay")?.let { DayPlanner.normalizeDate(it) }
        )
    }

    fun readRecord(element: JsonElement?, gameId: String): PlaythroughRecord? {
        val json = element?.takeIf { it.isJsonObject }?.asJsonObject ?: return null
        val slots = mutableListOf<PlaythroughSlot>()
        json.list("slots").forEach { e ->
            val slot = e.takeIf { it.isJsonObject }?.asJsonObject ?: return@forEach
            val id = slot.text("id")?.takeIf { SLOT_ID.matches(it) } ?: return@forEach
            if (slots.size >= MAX_SLOTS || slots.any { it.id == id }) return@forEach
            slots += PlaythroughSlot(
                id = id,
                name = slot.text("name")?.let { cleanName(it) } ?: "Playthrough ${slots.size + 1}",
                progress = slot.child("progress")?.let { readProgress(it, gameId) },
                undo = slot.child("undo")?.let { readProgress(it, gameId) },
                run = slot.get("run")?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }
                    ?.let { runCatching { it.asInt }.getOrNull() }?.coerceIn(0, MAX_RUN) ?: 0
            )
        }
        if (slots.isEmpty()) return null
        val active = json.text("active")?.takeIf { id -> slots.any { it.id == id } } ?: slots[0].id
        val pending = json.child("pending")?.let { p ->
            val to = p.text("to")?.takeIf { id -> slots.any { it.id == id } }
            val progress = p.child("progress")
            if (to == null || progress == null) null
            else PlaythroughPending(to, readProgress(progress, gameId), p.flag("clearUndo", false))
        }
        return PlaythroughRecord(active, slots, pending)
    }

    /** Removes one game's progress from a backup's top-level fields. */
    fun stripGame(root: JsonObject, gameId: String) {
        fun owner(element: JsonElement, ofKey: (String) -> String?): String? = when {
            element.isJsonObject -> element.asJsonObject.text("gameId")
            element.isJsonPrimitive -> ofKey(element.asString.trim())
            else -> null
        }
        fun keepOthers(field: String, ofKey: (String) -> String?) {
            val kept = JsonArray()
            root.list(field).forEach { if (owner(it, ofKey) != gameId) kept.add(it) }
            if (root.get(field)?.isJsonArray == true) root.add(field, kept)
        }
        keepOthers("ownedPersonas") { gameOfPersona(it) }
        listOf("pinnedSocialLinks", "maxedSocialLinks", "completedDayTasks", "dungeonSteps").forEach { keepOthers(it) { key -> gameOfKey(key) } }
        keepOthers("completedRequests") { null }
        root.child("currentDays")?.remove(gameId)
        listOf("socialLinkRanks", "socialStats").mapNotNull { root.child(it) }.forEach { levels ->
            levels.keySet().filter { gameOfKey(it) == gameId }.forEach { levels.remove(it) }
        }
    }
}
