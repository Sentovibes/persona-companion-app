package com.persona.companion.data.cloud

import android.content.Context
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.persona.companion.data.PlaythroughStore
import com.persona.companion.data.SyncTicks
import com.persona.companion.data.Ticks
import com.persona.companion.data.UserPreferences
import com.persona.companion.data.backup.UserDataBackupManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/**
 * Two-way sync with the Persona Companion Cloud Vault (the Cloudflare Worker in platform/worker).
 *
 * The vault is keyed by a `pc_...` Sync Key. The same key works in the web app, the MCP server
 * and the Discord/Telegram bots, so progress logged anywhere shows up here.
 * A sync sends what changed on this device since the last one, un-ticks included, then pulls the vault and applies
 * what changed on the others. Without a last sync to compare with, both sides only add. See [SyncTicks].
 */
class CloudSyncManager internal constructor(context: Context, private val server: Server) {
    constructor(context: Context) : this(context, HttpServer)

    internal fun interface Server {
        fun request(method: String, path: String, key: String?, body: String?): JsonObject
    }

    private val appContext = context.applicationContext
    private val prefs = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    data class Status(
        val linked: Boolean,
        val syncKey: String?,
        val lastSyncedAt: Long,
        val vaultVersion: Int,
        val autoSync: Boolean
    )

    sealed class Outcome {
        data class Success(val message: String) : Outcome()
        data class Failure(val message: String) : Outcome()
    }

    fun status(): Status = Status(
        linked = syncKey() != null,
        syncKey = syncKey(),
        lastSyncedAt = prefs.getLong(KEY_LAST_SYNC, 0L),
        vaultVersion = prefs.getInt(KEY_VERSION, 0),
        autoSync = prefs.getBoolean(KEY_AUTO, true)
    )

    fun setAutoSync(enabled: Boolean) = prefs.edit().putBoolean(KEY_AUTO, enabled).apply()

    /** Creates a new vault seeded with this device's progress and remembers its key. */
    suspend fun createVault(): Outcome = guarded {
        val backup = backupJson()
        val res = request("POST", "/api/v1/vault", body = """{"backup":$backup}""")
        val key = res.str("syncKey") ?: throw IOException("The server did not return a Sync Key.")
        val mine = JsonParser.parseString(backup).asJsonObject
        prefs.edit().remove(KEY_TICKS).apply()
        saveLink(key, res.int("version"))
        rememberSettings(mine)
        // The vault exists even if this fails. The next sync then only adds.
        runCatching { request("GET", "/api/v1/vault/backup", key = key).getAsJsonObject("backup") }.getOrNull()
            ?.let { rememberTicks(SyncTicks.agree(it, null, mine, mine)) }
        Outcome.Success("Cloud vault created. Your Sync Key works in the web app and AI assistants too.")
    }

    /** Links an existing vault (from the web app or another device) and merges it into this device. */
    suspend fun link(rawKey: String): Outcome = guarded {
        val key = rawKey.trim()
        if (!SYNC_KEY.matches(key)) return@guarded Outcome.Failure("A Sync Key starts with pc_ followed by 36 letters and digits.")
        // Read first, so a mistyped key is never saved
        val existing = request("GET", "/api/v1/vault/backup", key = key)
        prefs.edit().putString(KEY_SYNC, key).remove(KEY_SETTINGS).remove(KEY_TICKS).apply()
        // Take the vault's settings before sending this device's, which may still be the defaults
        existing.get("backup")?.takeIf { it.isJsonObject }?.let { UserDataBackupManager.importFromJson(appContext, it.asJsonObject).getOrThrow() }
        syncLocked()
    }

    suspend fun syncNow(): Outcome = guarded { syncLocked() }

    /** Runs a quiet sync when auto sync is on and the last one is older than [minIntervalMs]. */
    suspend fun syncIfDue(minIntervalMs: Long = AUTO_INTERVAL_MS): Outcome? {
        val s = status()
        if (!s.linked || !s.autoSync) return null
        if (System.currentTimeMillis() - s.lastSyncedAt < minIntervalMs) return null
        return syncNow()
    }

    /** Issues a new key and revokes the old one everywhere; the vault data stays. */
    suspend fun rotateKey(): Outcome = guarded {
        val key = syncKey() ?: return@guarded Outcome.Failure("Link a cloud vault first.")
        val res = request("POST", "/api/v1/vault/rotate-key", key = key, body = "{}")
        val newKey = res.str("syncKey") ?: throw IOException("The server did not return a new key.")
        saveLink(newKey, res.int("version"))
        Outcome.Success("New Sync Key issued. Update it in the web app and any AI assistant you use.")
    }

    /** Permanently erases the cloud vault (for every device and app using the key). This device keeps its own progress. */
    suspend fun deleteVault(): Outcome = guarded {
        val key = syncKey() ?: return@guarded Outcome.Failure("Link a cloud vault first.")
        request("DELETE", "/api/v1/vault", key = key)
        disconnect()
        Outcome.Success("Cloud vault deleted. Your progress on this device is unchanged.")
    }

    /** Forgets the key on this device. The vault and this device's progress are both kept. */
    fun disconnect() {
        prefs.edit().remove(KEY_SYNC).remove(KEY_LAST_SYNC).remove(KEY_VERSION).remove(KEY_SETTINGS).remove(KEY_TICKS).apply()
    }

    private fun syncKey(): String? = prefs.getString(KEY_SYNC, null)

    private suspend fun syncLocked(): Outcome {
        val key = syncKey() ?: return Outcome.Failure("Link a cloud vault first.")
        val mine = JsonParser.parseString(backupJson()).asJsonObject
        val last = prefs.getString(KEY_SETTINGS, null)?.let { runCatching { JsonParser.parseString(it).asJsonObject }.getOrNull() }
        val agreed = SyncTicks.fromJson(prefs.getString(KEY_TICKS, null))
        val pushed = request("POST", "/api/v1/vault/backup", key = key, body = """{"backup":${withoutUnchangedSettings(SyncTicks.outgoing(mine, agreed), last)}}""")
        val pulled = request("GET", "/api/v1/vault/backup", key = key)
        val backup = pulled.getAsJsonObject("backup") ?: throw IOException("The vault returned no backup.")
        val now = JsonParser.parseString(backupJson()).asJsonObject
        val dropped = SyncTicks.dropped(agreed, backup, now)
        val incoming = SyncTicks.incoming(backup, agreed, mine, now)
        PlaythroughStore(appContext).settle(incoming, dropped)
        UserPreferences(appContext).removeFavorites(dropped["favoritePersonas"]?.keys.orEmpty(), dropped["favoriteEnemies"]?.keys.orEmpty())
        val summary = UserDataBackupManager.importFromJson(appContext, incoming).getOrThrow()
        saveLink(key, pulled.int("version"))
        val after = JsonParser.parseString(backupJson()).asJsonObject
        rememberSettings(after)
        rememberTicks(SyncTicks.agree(backup, agreed, mine, after))
        val skipped = if (summary.skippedPlaythroughs.isEmpty()) "" else
            " Some playthroughs did not fit on this device: ${summary.skippedPlaythroughs.joinToString(", ")}."
        val leftOut = pushed.get("skippedPlaythroughs")?.takeIf { it.isJsonArray }?.asJsonArray?.toList().orEmpty()
            .mapNotNull { slot -> slot.takeIf { it.isJsonObject }?.asJsonObject?.str("name") }
        val notStored = if (leftOut.isEmpty()) "" else " The cloud is full for some games, so these playthroughs were not stored: ${leftOut.joinToString(", ")}."
        return Outcome.Success("Synced with your cloud vault.$skipped$notStored")
    }

    private fun rememberSettings(backup: JsonObject) =
        prefs.edit().putString(KEY_SETTINGS, settingsOf(backup).toString()).apply()

    private fun rememberTicks(agreed: Ticks) =
        prefs.edit().putString(KEY_TICKS, SyncTicks.toJson(agreed).toString()).apply()

    private suspend fun backupJson(): String = UserDataBackupManager.exportToJson(appContext)

    private fun saveLink(key: String, version: Int?) {
        prefs.edit()
            .putString(KEY_SYNC, key)
            .putLong(KEY_LAST_SYNC, System.currentTimeMillis())
            .apply { if (version != null) putInt(KEY_VERSION, version) }
            .apply()
    }

    private suspend fun guarded(block: suspend () -> Outcome): Outcome = withContext(Dispatchers.IO) {
        lock.withLock {
            try {
                block()
            } catch (e: CloudError) {
                Outcome.Failure(e.message ?: "Cloud sync failed.")
            } catch (e: IOException) {
                Outcome.Failure("Could not reach the cloud vault. Check your connection and try again.")
            } catch (e: Exception) {
                Outcome.Failure("Cloud sync failed: ${e.message}")
            }
        }
    }

    private fun request(method: String, path: String, key: String? = null, body: String? = null) = server.request(method, path, key, body)

    companion object {
        const val BASE_URL = "https://persona-companion-api.sentovibes.workers.dev"
        private const val PREFS = "cloud_sync"
        private const val KEY_SYNC = "sync_key"
        private const val KEY_LAST_SYNC = "last_synced_at"
        private const val KEY_VERSION = "vault_version"
        private const val KEY_AUTO = "auto_sync"
        private const val KEY_SETTINGS = "synced_settings"
        private const val KEY_TICKS = "synced_ticks"
        private val SETTINGS = listOf("preferences", "personaBuilds", "plannerLevels")

        private fun settingsOf(backup: JsonObject) = JsonObject().apply {
            SETTINGS.forEach { group -> backup.get(group)?.takeIf { it.isJsonObject }?.let { add(group, it) } }
        }

        /**
         * The backup without settings that are the same as at the [last] sync, so a device that was away for a while
         * does not undo what was changed on another one. The vault keeps its own value for anything left out. The P3P
         * protagonist always goes along, because it tells the vault whose Social Links these are.
         */
        internal fun withoutUnchangedSettings(backup: JsonObject, last: JsonObject?): JsonObject {
            val out = backup.deepCopy()
            SETTINGS.forEach { group ->
                val now = out.get(group)?.takeIf { it.isJsonObject }?.asJsonObject ?: return@forEach
                val before = last?.get(group)?.takeIf { it.isJsonObject }?.asJsonObject ?: return@forEach
                now.keySet().toList().forEach { if (it != "p3p_protagonist" && now.get(it) == before.get(it)) now.remove(it) }
            }
            return out
        }
        private const val AUTO_INTERVAL_MS = 6 * 60 * 60 * 1000L
        private val SYNC_KEY = Regex("^pc_[a-f0-9]{36}$")

        // One sync at a time across screens and the launch-time auto sync
        private val lock = Mutex()
    }
}

private class CloudError(message: String) : Exception(message)

private fun JsonObject.str(name: String): String? =
    get(name)?.takeIf { it.isJsonPrimitive }?.asString

private fun JsonObject.int(name: String): Int? =
    get(name)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asInt

private object HttpServer : CloudSyncManager.Server {
    override fun request(method: String, path: String, key: String?, body: String?): JsonObject {
        val conn = (URL(CloudSyncManager.BASE_URL + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 15_000
            readTimeout = 20_000
            setRequestProperty("accept", "application/json")
            if (key != null) setRequestProperty("x-vault-key", key)
            if (body != null) {
                doOutput = true
                setRequestProperty("content-type", "application/json; charset=utf-8")
            }
        }
        try {
            if (body != null) conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val text = (if (code in 200..299) conn.inputStream else conn.errorStream)
                ?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            val json = runCatching { JsonParser.parseString(text).asJsonObject }.getOrNull() ?: JsonObject()
            val serverError = json.str("error")
            if (code !in 200..299 || serverError != null) {
                throw CloudError(
                    when {
                        code == 401 || serverError?.contains("sync key", ignoreCase = true) == true ->
                            "That Sync Key was not recognised. It may have been rotated."
                        code == 413 -> serverError ?: "Your backup is larger than the cloud vault allows."
                        code == 429 -> "Too many new vaults from this network. Try again in a minute."
                        else -> serverError ?: "The cloud vault answered with HTTP $code."
                    }
                )
            }
            return json
        } finally {
            conn.disconnect()
        }
    }
}
