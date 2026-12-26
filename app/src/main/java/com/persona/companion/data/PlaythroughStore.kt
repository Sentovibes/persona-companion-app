package com.persona.companion.data

import android.content.Context
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.data.database.AppDatabase
import com.persona.companion.data.repositories.RequestRepository
import com.persona.companion.models.PlaythroughPending
import com.persona.companion.models.PlaythroughProgress
import com.persona.companion.models.PlaythroughRecord
import com.persona.companion.models.PlaythroughRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.IOException
import java.util.UUID

data class PlaythroughOverview(val record: PlaythroughRecord, val current: PlaythroughProgress)

/** One game of a backup, and the progress that was here before the restore began. */
class PlaythroughRestore(val gameId: String, val file: PlaythroughRecord, val before: PlaythroughProgress)

/**
 * Saves playthrough slots. The active slot's progress stays in [UserPreferences] and the requests table,
 * and the other slots are snapshots here. A change is saved as pending before the live data is touched,
 * so [recover] can finish it if the process dies part way.
 */
class PlaythroughStore(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences("playthroughs", Context.MODE_PRIVATE)
    private val syncPrefs = app.getSharedPreferences("data_sync", Context.MODE_PRIVATE)
    private val userPrefs = UserPreferences(app)
    private val requestDao by lazy { AppDatabase.getDatabase(app).requestDao() }
    private val gson = Gson()

    /** The slot being played, without waiting for a switch that was cut short. */
    fun activeSlot(gameId: String): String = stored(gameId).active

    /** How many times that slot was restarted or restored. */
    fun activeRun(gameId: String): Int = stored(gameId).activeSlot.run

    suspend fun overview(gameId: String): PlaythroughOverview = change {
        PlaythroughOverview(ready(gameId), liveProgress(gameId))
    }

    /** What to carry over into a new run, from the slot [from]. That slot stays as it is. */
    data class CarryOver(val from: String, val stats: Boolean = true, val personas: Boolean = true)

    private suspend fun carried(gameId: String, record: PlaythroughRecord, what: CarryOver?): PlaythroughProgress =
        if (what == null) PlaythroughProgress()
        else Playthroughs.carry(Playthroughs.progressOf(record, what.from, liveProgress(gameId)), what.stats, what.personas)

    suspend fun add(gameId: String, name: String, what: CarryOver? = null) = change {
        val id = UUID.randomUUID().toString().replace("-", "").take(12)
        val record = ready(gameId)
        Playthroughs.add(record, id, name, carried(gameId, record, what))?.let { save(gameId, it) }
        Unit
    }

    suspend fun rename(gameId: String, id: String, name: String) = change {
        Playthroughs.rename(ready(gameId), id, name)?.let { save(gameId, it) }
        Unit
    }

    suspend fun remove(gameId: String, id: String) = change {
        Playthroughs.remove(ready(gameId), id)?.let { save(gameId, it) }
        Unit
    }

    suspend fun switchTo(gameId: String, id: String) = change {
        val record = ready(gameId)
        Playthroughs.beginSwitch(record, id, liveProgress(gameId))?.let { applyPending(gameId, it) }
        Unit
    }

    /** Null carries nothing over. */
    suspend fun startNewGamePlus(gameId: String, what: CarryOver?) = change {
        val record = ready(gameId)
        applyPending(gameId, Playthroughs.beginReset(record, liveProgress(gameId), carried(gameId, record, what)))
    }

    suspend fun undoNewGamePlus(gameId: String) = change {
        Playthroughs.beginUndo(ready(gameId))?.let { applyPending(gameId, it) }
        Unit
    }

    /** Finishes a change that was cut short. Blocks, so no screen can show or edit half-applied progress. */
    fun recover() {
        val interrupted = Playthroughs.GAMES.filter { stored(it).pending != null }
        if (interrupted.isEmpty()) return
        runBlocking {
            change { interrupted.forEach { ready(it) } }
        }
    }

    // ── Backup ───────────────────────────────────────────────────────────────

    /** Every game with slots or progress. The active slot's progress is included. */
    suspend fun backup(): Map<String, PlaythroughRecord> = change {
        Playthroughs.GAMES.mapNotNull { gameId ->
            val record = ready(gameId)
            val current = liveProgress(gameId)
            if (!prefs.contains(key(gameId)) && Playthroughs.isEmpty(current)) return@mapNotNull null
            val slots = record.slots.map { slot ->
                slot.copy(progress = if (slot.id == record.active) current else slot.progress ?: PlaythroughProgress())
            }
            gameId to record.copy(slots = slots)
        }.toMap()
    }

    /**
     * Reads a backup's slots. Call before the top-level fields are restored: progress that belongs to a slot
     * which is not active here is taken out of [root]. Then call [finishRestore].
     */
    suspend fun prepareRestore(root: JsonObject): List<PlaythroughRestore> = change {
        val source = root.get("playthroughs")?.takeIf { it.isJsonObject }?.asJsonObject ?: JsonObject()
        Playthroughs.GAMES.mapNotNull { gameId ->
            val file = Playthroughs.readRecord(source.get(gameId), gameId)?.copy(pending = null) ?: return@mapNotNull null
            val record = ready(gameId)
            val before = liveProgress(gameId)
            if (!Playthroughs.mergeBackup(record, file, before).sameActive) Playthroughs.stripGame(root, gameId)
            PlaythroughRestore(gameId, file, before)
        }
    }

    /** Returns the names of playthroughs that did not fit. */
    suspend fun finishRestore(restore: List<PlaythroughRestore>): List<String> = change {
        restore.flatMap { plan ->
            val merged = Playthroughs.mergeBackup(ready(plan.gameId), plan.file, plan.before)
            val pending = merged.record.pending
            if (pending == null) {
                save(plan.gameId, merged.record)
            } else {
                val progress = if (merged.replaced) pending.progress
                    else Playthroughs.merge(liveProgress(plan.gameId), pending.progress)
                applyPending(plan.gameId, merged.record.copy(pending = pending.copy(progress = progress)))
            }
            merged.skipped
        }
    }

    /**
     * Cloud Sync: takes out what another device un-ticked. [dropped] comes from [SyncTicks]. The cloud's values go in
     * with the same write, so a rank or date that was moved back never shows as missing.
     */
    suspend fun settle(vault: JsonObject, dropped: Ticks) = change {
        val source = vault.get("playthroughs")?.takeIf { it.isJsonObject }?.asJsonObject ?: JsonObject()
        Playthroughs.GAMES.filter { gameId -> dropped.keys.any { it.startsWith("$gameId/") } }.forEach { gameId ->
            (Playthroughs.readRecord(source.get(gameId), gameId) ?: Playthroughs.newRecord()).slots.forEach { theirs ->
                val record = ready(gameId)
                val mine = record.slot(theirs.id)?.takeIf { it.run == theirs.run } ?: return@forEach
                val active = mine.id == record.active
                val here = if (active) liveProgress(gameId) else mine.progress ?: PlaythroughProgress()
                val kept = Playthroughs.without(here) { field -> dropped["$gameId/${theirs.id}/${theirs.run}/$field"].orEmpty() }
                val progress = Playthroughs.merge(kept, theirs.progress ?: PlaythroughProgress())
                if (active) applyPending(gameId, record.copy(pending = PlaythroughPending(record.active, progress)))
                else save(gameId, record.copy(slots = record.slots.map { if (it.id == mine.id) it.copy(progress = progress) else it }))
            }
        }
    }

    // ── Storage ──────────────────────────────────────────────────────────────

    /** One change at a time, off the main thread, and never stopped half way by a closing screen. */
    private suspend fun <T> change(block: suspend () -> T): T =
        withContext(Dispatchers.IO + NonCancellable) { lock.withLock { block() } }

    private fun key(gameId: String) = "game_$gameId"

    private fun stored(gameId: String): PlaythroughRecord {
        val json = prefs.getString(key(gameId), null) ?: return Playthroughs.newRecord()
        val parsed = try {
            Playthroughs.readRecord(JsonParser.parseString(json), gameId)
        } catch (_: Exception) {
            null
        }
        if (parsed == null) prefs.edit().putString("unreadable_$gameId", json).commit()
        return parsed ?: Playthroughs.newRecord()
    }

    private fun save(gameId: String, record: PlaythroughRecord) {
        if (!prefs.edit().putString(key(gameId), gson.toJson(record)).commit()) throw IOException("Could not save playthroughs")
    }

    /** The game's record, after finishing a change that was cut short. */
    private suspend fun ready(gameId: String): PlaythroughRecord {
        val record = stored(gameId)
        if (record.pending == null) return record
        applyPending(gameId, record)
        return stored(gameId)
    }

    private suspend fun applyPending(gameId: String, record: PlaythroughRecord) {
        val progress = record.pending?.progress ?: return
        save(gameId, record)
        if (!userPrefs.writeProgress(Playthroughs.replace(userPrefs.readProgress(), gameId, progress))) {
            throw IOException("Could not save progress")
        }
        writeRequests(gameId, progress.completedRequests)
        save(gameId, Playthroughs.finish(record))
    }

    private suspend fun liveProgress(gameId: String): PlaythroughProgress =
        Playthroughs.capture(userPrefs.readProgress(), readRequests(gameId), gameId)

    private suspend fun readRequests(gameId: String): Set<PlaythroughRequest> {
        val done = requestDao.getRequestsForGameSync(gameId).filter { it.isCompleted }
            .map { PlaythroughRequest(gameId, it.name, true, it.episodeAigis == true) }
        return done.toSet() + waiting(gameId, false) + waiting(gameId, true)
    }

    private fun waitingKey(gameId: String, aigis: Boolean) =
        (if (aigis) RequestRepository.PENDING_AIGIS_PREFIX else RequestRepository.PENDING_PREFIX) + gameId

    private fun waiting(gameId: String, aigis: Boolean): List<PlaythroughRequest> =
        syncPrefs.getStringSet(waitingKey(gameId, aigis), emptySet()).orEmpty()
            .map { PlaythroughRequest(gameId, it, true, aigis) }

    /** Ticks with no row yet wait in data_sync, where the next request sync picks them up. */
    private suspend fun writeRequests(gameId: String, requests: Set<PlaythroughRequest>) {
        val rows = requestDao.getRequestsForGameSync(gameId)
            .map { it.name to (it.episodeAigis == true) }
            .toSet()
        val base = requests.filter { !it.episodeAigis }.map { it.name }.toSet()
        val aigis = requests.filter { it.episodeAigis }.map { it.name }.toSet()
        requestDao.replaceCompletion(gameId, base, aigis)
        val editor = syncPrefs.edit()
        listOf(false to base, true to aigis).forEach { (isAigis, names) ->
            val missing = names.filter { (it to isAigis) !in rows }.toSet()
            if (missing.isEmpty()) editor.remove(waitingKey(gameId, isAigis))
            else editor.putStringSet(waitingKey(gameId, isAigis), missing)
        }
        if (!editor.commit()) throw IOException("Could not save requests")
    }

    private companion object {
        val lock = Mutex()
    }
}
