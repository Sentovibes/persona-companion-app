package com.persona.companion.data.repositories

import android.content.Context
import android.util.Log
import com.persona.companion.data.database.RequestDao
import com.persona.companion.models.RequestEntity
import com.persona.companion.utils.JsonLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext

class RequestRepository(
    private val context: Context,
    private val requestDao: RequestDao
) {
    fun getRequests(gameId: String): Flow<List<RequestEntity>> {
        return requestDao.getRequestsForGame(gameId)
    }

    fun getCompletedCount(gameId: String, aigis: Boolean): Flow<Int> {
        return requestDao.getCompletedRequestCount(gameId, aigis)
    }

    fun getTotalCount(gameId: String, aigis: Boolean): Flow<Int> {
        return requestDao.getTotalRequestCount(gameId, aigis)
    }

    suspend fun syncRequestsIfNeeded(gameId: String, requestPath: String, aigisRequestPath: String? = null) = withContext(Dispatchers.IO) {
        try {
            // Re-sync from JSON when the table is empty or the app was updated,
            // so data fixes shipped in an update reach installs that already synced.
            val syncPrefs = context.getSharedPreferences("data_sync", Context.MODE_PRIVATE)
            val syncKey = "requests_synced_version_$gameId"
            val needsSync = requestDao.getRequestCount(gameId) == 0 ||
                syncPrefs.getInt(syncKey, -1) != com.persona.companion.BuildConfig.VERSION_CODE

            if (needsSync && requestPath.isNotEmpty()) {
                Log.d("RequestRepository", "Syncing requests for $gameId from $requestPath")
                val baseJson = JsonLoader.loadRequests(context, requestPath)
                    .filter { gameId != "p5" || it.royalOnly != true }
                val aigisJson = if (!aigisRequestPath.isNullOrEmpty()) {
                    JsonLoader.loadRequests(context, aigisRequestPath)
                } else emptyList()

                // Replacing with half the data would drop the other half's ticks
                val complete = baseJson.isNotEmpty() && (aigisRequestPath.isNullOrEmpty() || aigisJson.isNotEmpty())
                if (complete) {
                    val pendingKey = PENDING_PREFIX + gameId
                    val pendingAigisKey = PENDING_AIGIS_PREFIX + gameId

                    fun toEntity(req: com.persona.companion.models.Request, sortOrder: Int, aigis: Boolean): RequestEntity {
                        val name = req.name ?: "Unknown Request"
                        val remarksText = when {
                            !req.remarks.isNullOrBlank() -> req.remarks
                            !req.details.isNullOrBlank() && !req.notes.isNullOrBlank() && req.notes != "-" -> "${req.details}\n\nTip: ${req.notes}"
                            !req.details.isNullOrBlank() -> req.details
                            !req.notes.isNullOrBlank() && req.notes != "-" -> req.notes
                            else -> null
                        }
                        val targetPerson = req.target_name ?: req.target
                        return RequestEntity(
                            id = req.id,
                            name = name,
                            reward = req.reward ?: "-",
                            giver = req.giver,
                            quest_giver = req.quest_giver,
                            deadline = req.deadline,
                            location = req.location,
                            category = req.category,
                            available = req.available ?: "-",
                            intel_required = req.intel_required,
                            target_name = targetPerson,
                            target_enemy = req.target_enemy,
                            remarks = remarksText,
                            difficulty = req.difficulty,
                            gameId = gameId,
                            sortOrder = sortOrder,
                            episodeAigis = aigis
                        )
                    }

                    val entities =
                        baseJson.mapIndexed { index, req -> toEntity(req, req.sortOrder ?: index, aigis = false) } +
                        aigisJson.mapIndexed { index, req -> toEntity(req, req.sortOrder ?: (1000 + index), aigis = true) }

                    requestDao.replaceForGame(
                        gameId = gameId,
                        fresh = entities,
                        pending = syncPrefs.getStringSet(pendingKey, emptySet()).orEmpty(),
                        pendingAigis = syncPrefs.getStringSet(pendingAigisKey, emptySet()).orEmpty()
                    )
                    syncPrefs.edit()
                        .putInt(syncKey, com.persona.companion.BuildConfig.VERSION_CODE)
                        .remove(pendingKey)
                        .remove(pendingAigisKey)
                        .apply()
                    Log.d("RequestRepository", "Synced ${entities.size} requests to DB (${aigisJson.size} Aigis)")
                }
            }
        } catch (e: Exception) {
            Log.e("RequestRepository", "Error syncing requests for $gameId", e)
        }
        Unit
    }

    suspend fun toggleCompletion(dbId: Int, completed: Boolean) = withContext(Dispatchers.IO) {
        requestDao.updateCompletionById(dbId, completed)
    }

    companion object {
        // Restored ticks waiting for a game whose requests have not been loaded yet
        const val PENDING_PREFIX = "pending_completed_requests_"
        const val PENDING_AIGIS_PREFIX = "pending_completed_aigis_requests_"
    }
}
