package com.persona.companion.data.backup

import android.content.Context
import android.net.Uri
import com.google.gson.Gson
import com.google.gson.GsonBuilder
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.annotations.SerializedName
import com.persona.companion.BuildConfig
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.PlaythroughStore
import com.persona.companion.fusion.BuildPlanner
import com.persona.companion.data.Playthroughs
import com.persona.companion.data.UserPreferences
import com.persona.companion.data.database.AppDatabase
import com.persona.companion.data.repositories.RequestRepository
import com.persona.companion.models.PlaythroughRecord
import com.persona.companion.utils.TodayPlan
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.InputStreamReader
import java.io.OutputStreamWriter

data class BackupPayload(
    @SerializedName("schemaVersion") val schemaVersion: Int = 1,
    @SerializedName("appVersion") val appVersion: String = BuildConfig.VERSION_NAME,
    @SerializedName("versionCode") val versionCode: Int = BuildConfig.VERSION_CODE,
    @SerializedName("exportTimestamp") val exportTimestamp: Long = System.currentTimeMillis(),
    @SerializedName("favoritePersonas") val favoritePersonas: Set<String> = emptySet(),
    @SerializedName("favoriteEnemies") val favoriteEnemies: Set<String> = emptySet(),
    @SerializedName("recentPersonas") val recentPersonas: List<UserPreferences.RecentItem> = emptyList(),
    @SerializedName("recentEnemies") val recentEnemies: List<UserPreferences.RecentItem> = emptyList(),
    @SerializedName("completedRequests") val completedRequests: List<CompletedRequestEntry> = emptyList(),
    @SerializedName("pinnedSocialLinks") val pinnedSocialLinks: Set<String> = emptySet(),
    @SerializedName("maxedSocialLinks") val maxedSocialLinks: Set<String> = emptySet(),
    @SerializedName("ownedPersonas") val ownedPersonas: Set<String> = emptySet(),
    @SerializedName("completedDayTasks") val completedDayTasks: Set<String> = emptySet(),
    @SerializedName("dungeonSteps") val dungeonSteps: Set<String> = emptySet(),
    @SerializedName("currentDays") val currentDays: Map<String, String> = emptyMap(),
    @SerializedName("socialLinkRanks") val socialLinkRanks: Map<String, Int> = emptyMap(),
    @SerializedName("socialStats") val socialStats: Map<String, Int> = emptyMap(),
    @SerializedName("todayPrefs") val todayPrefs: Map<String, com.persona.companion.models.TodayPrefs> = emptyMap(),
    @SerializedName("playthroughs") val playthroughs: Map<String, PlaythroughRecord> = emptyMap(),
    @SerializedName("personaBuilds") val personaBuilds: Map<String, UserPreferences.SavedBuild> = emptyMap(),
    @SerializedName("plannerLevels") val plannerLevels: Map<String, Int> = emptyMap(),
    @SerializedName("preferences") val preferences: Map<String, String> = emptyMap()
)

/** [skippedPlaythroughs] names the playthroughs that did not fit on this device. */
data class RestoreSummary(val count: Int, val skippedPlaythroughs: List<String>) {
    val message: String
        get() = "Restored $count records successfully" + if (skippedPlaythroughs.isEmpty()) "" else
            ". Not restored because the limit of ${Playthroughs.MAX_SLOTS} playthroughs is reached: ${skippedPlaythroughs.joinToString(", ")}"
}

data class CompletedRequestEntry(
    @SerializedName("gameId") val gameId: String,
    @SerializedName("name") val name: String,
    @SerializedName("isCompleted") val isCompleted: Boolean,
    @SerializedName("episodeAigis") val episodeAigis: Boolean = false
)

object UserDataBackupManager {
    private val gson: Gson = GsonBuilder().setPrettyPrinting().create()

    suspend fun createBackupPayload(context: Context): BackupPayload = withContext(Dispatchers.IO) {
        val userPrefs = UserPreferences(context)
        val appPrefs = AppPreferences(context)
        val appSettings = appPrefs.getSettings()
        val db = AppDatabase.getDatabase(context)

        val dbCompleted = db.requestDao().getAllCompletedRequests().map {
            CompletedRequestEntry(it.gameId, it.name, it.isCompleted, it.episodeAigis == true)
        }
        val known = dbCompleted.toSet()
        val syncPrefs = context.getSharedPreferences("data_sync", Context.MODE_PRIVATE)
        val pendingCompleted = mutableListOf<CompletedRequestEntry>()
        syncPrefs.all.forEach { (key, value) ->
            val aigis = key.startsWith(RequestRepository.PENDING_AIGIS_PREFIX)
            if ((aigis || key.startsWith(RequestRepository.PENDING_PREFIX)) && value is Set<*>) {
                val gameId = key.removePrefix(RequestRepository.PENDING_AIGIS_PREFIX).removePrefix(RequestRepository.PENDING_PREFIX)
                value.filterIsInstance<String>().forEach { reqName ->
                    val entry = CompletedRequestEntry(gameId, reqName, true, aigis)
                    if (entry !in known) pendingCompleted += entry
                }
            }
        }

        val prefsMap = mapOf(
            "p3p_protagonist" to userPrefs.getP3PProtagonist().name,
            "no_spoilers_mode" to userPrefs.isNoSpoilersMode().toString(),
            "default_game_p3" to userPrefs.getDefaultGame("p3"),
            "default_game_p4" to userPrefs.getDefaultGame("p4"),
            "default_game_p5" to userPrefs.getDefaultGame("p5"),
            "show_dlc" to appSettings.showDlc.toString(),
            "show_episode_aigis" to appSettings.showEpisodeAigis.toString()
        )

        BackupPayload(
            favoritePersonas = userPrefs.getFavoritePersonas(),
            favoriteEnemies = userPrefs.getFavoriteEnemies(),
            recentPersonas = userPrefs.getRecentPersonas(),
            recentEnemies = userPrefs.getRecentEnemies(),
            completedRequests = dbCompleted + pendingCompleted,
            pinnedSocialLinks = userPrefs.getPinnedSocialLinks(),
            maxedSocialLinks = userPrefs.getMaxedSocialLinks(),
            ownedPersonas = userPrefs.getOwnedPersonas(),
            completedDayTasks = userPrefs.getCompletedDayTasks(),
            dungeonSteps = userPrefs.getDungeonSteps(),
            currentDays = userPrefs.getCurrentDays(),
            socialLinkRanks = userPrefs.getSocialLinkRanks(),
            socialStats = userPrefs.getSocialStats(),
            todayPrefs = userPrefs.getAllTodayPrefs(),
            playthroughs = PlaythroughStore(context).backup(),
            personaBuilds = userPrefs.getPersonaBuilds(),
            plannerLevels = userPrefs.getSkillPlannerLevels(),
            preferences = prefsMap
        )
    }

    suspend fun exportToFile(context: Context, uri: Uri): Result<Int> = withContext(Dispatchers.IO) {
        try {
            val payload = createBackupPayload(context)
            val jsonString = gson.toJson(payload)
            context.contentResolver.openOutputStream(uri)?.use { outputStream ->
                OutputStreamWriter(outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(jsonString)
                }
            } ?: return@withContext Result.failure(Exception("Could not open destination file"))
            Result.success(
                payload.favoritePersonas.size +
                    payload.favoriteEnemies.size +
                    payload.completedRequests.size +
                    payload.pinnedSocialLinks.size +
                    payload.maxedSocialLinks.size +
                    payload.ownedPersonas.size +
                    payload.completedDayTasks.size +
                    payload.dungeonSteps.size +
                    payload.currentDays.size +
                    payload.socialLinkRanks.size +
                    payload.socialStats.size
            )
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /** The backup as compact JSON, in the format the web app and the cloud vault use. */
    suspend fun exportToJson(context: Context): String = Gson().toJson(createBackupPayload(context))

    suspend fun importFromFile(context: Context, uri: Uri): Result<RestoreSummary> = withContext(Dispatchers.IO) {
        try {
            val rootObj: JsonObject = context.contentResolver.openInputStream(uri)?.use { inputStream ->
                InputStreamReader(inputStream, Charsets.UTF_8).use { reader ->
                    val parsed = JsonParser.parseReader(reader)
                    if (parsed.isJsonObject) parsed.asJsonObject else null
                }
            } ?: return@withContext Result.failure(Exception("Could not read backup JSON"))
            importFromJson(context, rootObj)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    /** Merges a backup into this device. Restores only add progress, so running it twice is safe. */
    suspend fun importFromJson(context: Context, rootObj: JsonObject): Result<RestoreSummary> = withContext(Dispatchers.IO) {
        try {
            val userPrefs = UserPreferences(context)
            val appPrefs = AppPreferences(context)
            val db = AppDatabase.getDatabase(context)
            var restoredCount = 0
            val playthroughs = PlaythroughStore(context)
            val playthroughRestore = playthroughs.prepareRestore(rootObj)

            rootObj.arrayOrNull("favoritePersonas")?.forEach { elem ->
                normalizeFavoriteId(elem)?.let {
                    userPrefs.addFavoritePersona(it)
                    restoredCount++
                }
            }

            rootObj.arrayOrNull("favoriteEnemies")?.forEach { elem ->
                normalizeFavoriteId(elem)?.let {
                    userPrefs.addFavoriteEnemy(it)
                    restoredCount++
                }
            }

            parseRecentItems(rootObj.arrayOrNull("recentPersonas")).asReversed().forEach { item ->
                userPrefs.addRecentPersona(item.seriesId, item.gameId, item.name)
            }

            parseRecentItems(rootObj.arrayOrNull("recentEnemies")).asReversed().forEach { item ->
                userPrefs.addRecentEnemy(item.seriesId, item.gameId, item.name)
            }

            rootObj.arrayOrNull("pinnedSocialLinks")?.forEach { elem ->
                if (elem.isJsonPrimitive && elem.asString.isNotBlank()) {
                    userPrefs.addPinnedSocialLink(elem.asString)
                    restoredCount++
                }
            }

            rootObj.arrayOrNull("maxedSocialLinks")?.forEach { elem ->
                if (elem.isJsonPrimitive && elem.asString.isNotBlank()) {
                    userPrefs.addMaxedSocialLink(elem.asString)
                    restoredCount++
                }
            }

            rootObj.arrayOrNull("ownedPersonas")?.forEach { elem ->
                normalizeFavoriteId(elem)?.let {
                    userPrefs.addOwnedPersona(it)
                    restoredCount++
                }
            }

            rootObj.arrayOrNull("completedDayTasks")?.forEach { elem ->
                if (elem.isJsonPrimitive && elem.asString.isNotBlank()) {
                    userPrefs.addCompletedDayTask(elem.asString)
                    restoredCount++
                }
            }

            val dungeonSteps = rootObj.get("dungeonSteps")?.takeIf { it.isJsonArray }?.asJsonArray?.toList().orEmpty()
                .mapNotNull { elem -> elem.takeIf { it.isJsonPrimitive }?.asString }
                .filter { Playthroughs.gameOfKey(it) != null }
            userPrefs.setDungeonSteps(dungeonSteps, done = true)
            restoredCount += dungeonSteps.size

            rootObj.objectOrNull("currentDays")?.entrySet()?.forEach { (gameId, value) ->
                if (gameId.isNotBlank() && value.isJsonPrimitive && value.asString.isNotBlank()) {
                    userPrefs.restoreCurrentDay(gameId, value.asString)
                    restoredCount++
                }
            }

            rootObj.objectOrNull("socialLinkRanks")?.entrySet()?.forEach { (key, value) ->
                if (key.isNotBlank() && value.isJsonPrimitive) {
                    val rank = runCatching { value.asInt }.getOrNull()
                    if (rank != null && rank in 1..10) {
                        userPrefs.restoreSocialLinkRank(key, rank)
                        restoredCount++
                    }
                }
            }

            val stats = Playthroughs.readSocialStats(rootObj)
            userPrefs.restoreSocialStats(stats)
            restoredCount += stats.size

            val todayPrefs = rootObj.get("todayPrefs")?.takeIf { it.isJsonObject }?.asJsonObject?.entrySet().orEmpty().mapNotNull { (key, value) ->
                if (!TodayPlan.isSavedKey(key) || !value.isJsonObject) return@mapNotNull null
                runCatching { gson.fromJson(value, com.persona.companion.models.TodayPrefs::class.java) }.getOrNull()?.let { key to it }
            }.toMap()
            userPrefs.restoreTodayPrefs(todayPrefs)
            restoredCount += todayPrefs.size

            val builds = readPersonaBuilds(rootObj.get("personaBuilds"))
            userPrefs.restorePersonaBuilds(builds)
            restoredCount += builds.size
            rootObj.get("plannerLevels")?.takeIf { it.isJsonObject }?.asJsonObject?.entrySet()?.forEach { (key, value) ->
                val level = value.takeIf { it.isJsonPrimitive }?.let { runCatching { it.asInt }.getOrNull() }
                if ((key in Playthroughs.GAMES || key == "p3r_aigis") && level != null && level in 1..99) {
                    userPrefs.setSkillPlannerLevel(key, level)
                }
            }

            rootObj.objectOrNull("preferences")?.let { prefsObj ->
                readStringPref(prefsObj, "p3p_protagonist", "p3pProtagonist")?.let { value ->
                    try {
                        userPrefs.setP3PProtagonist(UserPreferences.P3PProtagonist.valueOf(value.uppercase()))
                    } catch (_: Exception) {}
                }
                readBoolPref(prefsObj, "no_spoilers_mode", "noSpoilersMode")?.let { enabled ->
                    userPrefs.setNoSpoilersMode(enabled)
                }
                readStringPref(prefsObj, "default_game_p3", "defaultGame_p3")?.let { userPrefs.setDefaultGame("p3", it) }
                readStringPref(prefsObj, "default_game_p4", "defaultGame_p4")?.let { userPrefs.setDefaultGame("p4", it) }
                readStringPref(prefsObj, "default_game_p5", "defaultGame_p5")?.let { userPrefs.setDefaultGame("p5", it) }
                readBoolPref(prefsObj, "show_dlc", "showDlc")?.let { appPrefs.setShowDlc(it) }
                readBoolPref(prefsObj, "show_episode_aigis", "showEpisodeAigis")?.let { appPrefs.setShowEpisodeAigis(it) }
            }

            val syncPrefs = context.getSharedPreferences("data_sync", Context.MODE_PRIVATE)
            val pendingByKey = mutableMapOf<String, MutableSet<String>>()
            rootObj.arrayOrNull("completedRequests")?.forEach { elem ->
                if (elem.isJsonObject) {
                    val obj = elem.asJsonObject
                    val gameId = obj.get("gameId")?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return@forEach
                    val name = obj.get("name")?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return@forEach
                    if (name.isEmpty()) return@forEach
                    val completed = obj.get("isCompleted")?.takeIf { it.isJsonPrimitive }?.asBoolean ?: true

                    // Older backups do not say which set a request belongs to
                    val aigis = obj.get("episodeAigis")?.takeIf { it.isJsonPrimitive }?.asBoolean

                    if (db.requestDao().getRequestCount(gameId) > 0) {
                        val current = db.requestDao().currentName(gameId, name)
                        val updated = db.requestDao().updateCompletion(current, gameId, aigis == true, completed)
                        if (updated == 0 && aigis == null) {
                            db.requestDao().updateCompletion(current, gameId, true, completed)
                        }
                    } else {
                        val key = (if (aigis == true) RequestRepository.PENDING_AIGIS_PREFIX else RequestRepository.PENDING_PREFIX) + gameId
                        val set = pendingByKey.getOrPut(key) {
                            syncPrefs.getStringSet(key, emptySet()).orEmpty().toMutableSet()
                        }
                        if (completed) set.add(name) else set.remove(name)
                    }
                    restoredCount++
                }
            }
            if (pendingByKey.isNotEmpty()) {
                val editor = syncPrefs.edit()
                pendingByKey.forEach { (key, names) ->
                    editor.putStringSet(key, names)
                }
                editor.apply()
            }

            // The restored settings may have turned Episode Aigis off, so the open app must follow at once
            com.persona.companion.data.EpisodeMode.load(context)

            Result.success(RestoreSummary(restoredCount, playthroughs.finishRestore(playthroughRestore)))
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    private fun readPersonaBuilds(elem: JsonElement?): Map<String, UserPreferences.SavedBuild> {
        val all = elem?.takeIf { it.isJsonObject }?.asJsonObject ?: return emptyMap()
        return all.entrySet().mapNotNull { (key, value) ->
            val build = value.takeIf { it.isJsonObject }?.asJsonObject ?: return@mapNotNull null
            val role = readStringPref(build, "role")?.takeIf { it in BuildPlanner.ROLES } ?: return@mapNotNull null
            if (key.substringBefore('/') !in Playthroughs.GAMES || key.substringAfter('/', "").isBlank()) return@mapNotNull null
            val skills = build.get("skills")?.takeIf { it.isJsonArray }?.asJsonArray
                ?.mapNotNull { s -> s.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() } }
                ?.take(BuildPlanner.SLOTS)
            key to UserPreferences.SavedBuild(role, skills)
        }.toMap()
    }

    private fun inferSeriesId(gameId: String): String = when {
        gameId.startsWith("p3") -> "p3"
        gameId.startsWith("p4") -> "p4"
        gameId.startsWith("p5") -> "p5"
        else -> "p5"
    }

    private fun normalizeFavoriteId(elem: JsonElement): String? {
        if (elem.isJsonPrimitive) {
            val raw = elem.asString.trim()
            if (raw.isEmpty()) return null
            val parts = raw.split("_", limit = 3)
            if (parts.size >= 3 && parts[0] in setOf("p3", "p4", "p5")) return raw
            if (parts.size >= 2) {
                val gameId = parts[0]
                return "${inferSeriesId(gameId)}_$raw"
            }
            return raw
        }
        if (elem.isJsonObject) {
            val obj = elem.asJsonObject
            val gameId = obj.get("gameId")?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return null
            val itemName = (obj.get("personaName") ?: obj.get("enemyName") ?: obj.get("name"))
                ?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return null
            if (gameId.isEmpty() || itemName.isEmpty()) return null
            return "${inferSeriesId(gameId)}_${gameId}_$itemName"
        }
        return null
    }

    // A backup field as a list or an object. Null when it is missing or has another shape,
    // so one odd field is skipped instead of stopping the restore half-way.
    private fun JsonObject.arrayOrNull(name: String) = get(name)?.takeIf { it.isJsonArray }?.asJsonArray
    private fun JsonObject.objectOrNull(name: String) = get(name)?.takeIf { it.isJsonObject }?.asJsonObject

    private fun parseRecentItems(array: com.google.gson.JsonArray?): List<UserPreferences.RecentItem> {
        if (array == null) return emptyList()
        return array.mapNotNull { elem ->
            if (!elem.isJsonObject) return@mapNotNull null
            val obj = elem.asJsonObject
            val gameId = obj.get("gameId")?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return@mapNotNull null
            val name = obj.get("name")?.takeIf { it.isJsonPrimitive }?.asString?.trim() ?: return@mapNotNull null
            val seriesId = obj.get("seriesId")?.takeIf { it.isJsonPrimitive }?.asString?.trim()
                ?.takeIf { it.isNotEmpty() } ?: inferSeriesId(gameId)
            val timestamp = obj.get("timestamp")?.takeIf { it.isJsonPrimitive }?.let { runCatching { it.asLong }.getOrNull() }
                ?: System.currentTimeMillis()
            if (gameId.isEmpty() || name.isEmpty()) return@mapNotNull null
            UserPreferences.RecentItem(seriesId, gameId, name, timestamp)
        }.take(50)
    }

    private fun readStringPref(prefsObj: JsonObject, vararg keys: String): String? {
        for (k in keys) {
            val elem = prefsObj.get(k) ?: continue
            if (elem.isJsonPrimitive) return elem.asString
        }
        return null
    }

    private fun readBoolPref(prefsObj: JsonObject, vararg keys: String): Boolean? {
        for (k in keys) {
            val elem = prefsObj.get(k) ?: continue
            if (elem.isJsonPrimitive) {
                val prim = elem.asJsonPrimitive
                if (prim.isBoolean) return prim.asBoolean
                if (prim.isString) return prim.asString.equals("true", ignoreCase = true)
            }
        }
        return null
    }
}
