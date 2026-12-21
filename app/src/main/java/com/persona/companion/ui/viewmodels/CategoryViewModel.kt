package com.persona.companion.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.database.AppDatabase
import com.persona.companion.data.repositories.RequestRepository
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch

class CategoryViewModel(application: Application) : AndroidViewModel(application) {
    private val database = AppDatabase.getDatabase(application)
    private val repository = RequestRepository(application, database.requestDao())

    private val showAigis = com.persona.companion.data.AppPreferences(application).getSettingsFlow().map { it.showEpisodeAigis }

    private val _currentGameId = MutableStateFlow<String?>(null)

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    val completedCount: StateFlow<Int> = combine(_currentGameId, showAigis, ::Pair).flatMapLatest { (gameId, aigis) ->
        if (gameId == null) flowOf(0)
        else repository.getCompletedCount(gameId, aigis)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    val totalCount: StateFlow<Int> = combine(_currentGameId, showAigis, ::Pair).flatMapLatest { (gameId, aigis) ->
        if (gameId == null) flowOf(0)
        else repository.getTotalCount(gameId, aigis)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    fun loadGame(gameId: String) {
        _currentGameId.value = gameId
        // Fills the table on a new install, so progress shows before Requests is first opened
        val game = com.persona.companion.data.SeriesData.findGame(gameId.take(2), gameId) ?: return
        val path = game.requestPath ?: return
        viewModelScope.launch { repository.syncRequestsIfNeeded(gameId, path, game.aigisRequestPath) }
    }
}
