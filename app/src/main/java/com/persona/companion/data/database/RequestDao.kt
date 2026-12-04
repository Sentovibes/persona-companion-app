package com.persona.companion.data.database

import androidx.room.*
import com.persona.companion.models.RequestEntity
import kotlinx.coroutines.flow.Flow

@Dao
interface RequestDao {
    @Query("SELECT * FROM requests WHERE gameId = :gameId ORDER BY sortOrder ASC")
    fun getRequestsForGame(gameId: String): Flow<List<RequestEntity>>

    @Query("SELECT COUNT(*) FROM requests WHERE gameId = :gameId AND isCompleted = 1")
    fun getCompletedRequestCount(gameId: String): Flow<Int>

    @Query("SELECT COUNT(*) FROM requests WHERE gameId = :gameId")
    fun getTotalRequestCount(gameId: String): Flow<Int>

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
        val doneBase = done.filter { it.episodeAigis != true }.map { it.name }.toSet() + pending
        val doneAigis = done.filter { it.episodeAigis == true }.map { it.name }.toSet() + pendingAigis
        deleteForGame(gameId)
        insertAll(fresh.map {
            it.copy(isCompleted = it.name in (if (it.episodeAigis == true) doneAigis else doneBase))
        })
    }

    @Query("UPDATE requests SET isCompleted = 0 WHERE gameId = :gameId")
    suspend fun clearCompletion(gameId: String)

    /** Makes exactly these requests the completed ones, all or nothing. */
    @Transaction
    suspend fun replaceCompletion(gameId: String, done: Set<String>, doneAigis: Set<String>) {
        clearCompletion(gameId)
        done.forEach { updateCompletion(it, gameId, false, true) }
        doneAigis.forEach { updateCompletion(it, gameId, true, true) }
    }

    @Query("DELETE FROM requests WHERE gameId = :gameId")
    suspend fun deleteForGame(gameId: String)
}
