package com.persona.companion.data.database

import androidx.room.*
import com.persona.companion.models.RequestEntity
import kotlinx.coroutines.flow.Flow

/**
 * Request names once carried wiki leftovers ("04.0Emperor", "Name*", "sic"). Saved progress,
 * backups and playthroughs can still hold those names, so compare names without them.
 */
fun legacyRequestName(name: String): String = name
    .replace(Regex("\\b\\d{2}\\.0(?=[A-Z])"), "")
    .replace(Regex("(?:^|[\\s\u00a0]+)\\[?sic\\]?(?=\\s|$|[.,;)])", RegexOption.IGNORE_CASE), "")
    .replace('\u00a0', ' ')
    .replace(Regex("\\s*\\*+$"), "")
    .trim()

@Dao
interface RequestDao {
    @Query("SELECT * FROM requests WHERE gameId = :gameId ORDER BY sortOrder ASC")
    fun getRequestsForGame(gameId: String): Flow<List<RequestEntity>>

    @Query("SELECT COUNT(*) FROM requests WHERE gameId = :gameId AND isCompleted = 1 AND (:aigis OR COALESCE(episodeAigis, 0) = 0)")
    fun getCompletedRequestCount(gameId: String, aigis: Boolean): Flow<Int>

    @Query("SELECT COUNT(*) FROM requests WHERE gameId = :gameId AND (:aigis OR COALESCE(episodeAigis, 0) = 0)")
    fun getTotalRequestCount(gameId: String, aigis: Boolean): Flow<Int>

    @Query("SELECT * FROM requests WHERE gameId = :gameId ORDER BY sortOrder ASC")
    suspend fun getRequestsForGameSync(gameId: String): List<RequestEntity>

    @Query("SELECT COUNT(*) FROM requests WHERE gameId = :gameId")
    suspend fun getRequestCount(gameId: String): Int

    @Query("SELECT * FROM requests WHERE isCompleted = 1")
    suspend fun getAllCompletedRequests(): List<RequestEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAll(requests: List<RequestEntity>)

    @Query("UPDATE requests SET isCompleted = :completed WHERE dbId = :dbId")
    suspend fun updateCompletionById(dbId: Int, completed: Boolean)

    // P3R and Episode Aigis share request names, so a name alone is not enough
    @Query("UPDATE requests SET isCompleted = :completed WHERE name = :name AND gameId = :gameId AND COALESCE(episodeAigis, 0) = :aigis")
    suspend fun updateCompletion(name: String, gameId: String, aigis: Boolean, completed: Boolean): Int

    /**
     * Swaps in fresh request data and carries completion across. One transaction, so the
     * old rows and their ticks survive if the app is killed part way.
     */
    @Transaction
    suspend fun replaceForGame(
        gameId: String,
        fresh: List<RequestEntity>,
        pending: Set<String>,
        pendingAigis: Set<String>
    ) {
        val done = getRequestsForGameSync(gameId).filter { it.isCompleted }
        val doneBase = (done.filter { it.episodeAigis != true }.map { it.name } + pending).map(::legacyRequestName).toSet()
        val doneAigis = (done.filter { it.episodeAigis == true }.map { it.name } + pendingAigis).map(::legacyRequestName).toSet()
        deleteForGame(gameId)
        insertAll(fresh.map {
            it.copy(isCompleted = legacyRequestName(it.name) in (if (it.episodeAigis == true) doneAigis else doneBase))
        })
    }

    /** Today's name for a saved request name, which may predate the data cleanup. */
    suspend fun currentName(gameId: String, name: String): String {
        val key = legacyRequestName(name)
        return getRequestsForGameSync(gameId).firstOrNull { it.name == name }?.name
            ?: getRequestsForGameSync(gameId).firstOrNull { legacyRequestName(it.name) == key }?.name
            ?: name
    }

    @Query("UPDATE requests SET isCompleted = 0 WHERE gameId = :gameId")
    suspend fun clearCompletion(gameId: String)

    /** Makes exactly these requests the completed ones, all or nothing. */
    @Transaction
    suspend fun replaceCompletion(gameId: String, done: Set<String>, doneAigis: Set<String>) {
        // Saved names may predate the data cleanup, so map them onto today's names first.
        val current = getRequestsForGameSync(gameId)
        fun resolve(names: Set<String>, aigis: Boolean): List<String> {
            val byKey = current.filter { (it.episodeAigis == true) == aigis }.associateBy({ legacyRequestName(it.name) }, { it.name })
            return names.map { byKey[legacyRequestName(it)] ?: it }
        }
        clearCompletion(gameId)
        resolve(done, false).forEach { updateCompletion(it, gameId, false, true) }
        resolve(doneAigis, true).forEach { updateCompletion(it, gameId, true, true) }
    }

    @Query("DELETE FROM requests WHERE gameId = :gameId")
    suspend fun deleteForGame(gameId: String)
}
