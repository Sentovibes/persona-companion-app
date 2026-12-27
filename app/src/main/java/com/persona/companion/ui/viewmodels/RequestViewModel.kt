package com.persona.companion.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.database.AppDatabase
import com.persona.companion.data.repositories.RequestRepository
import com.persona.companion.models.RequestEntity
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class RequestViewModel(application: Application) : AndroidViewModel(application) {
    private val database = AppDatabase.getDatabase(application)
    private val repository = RequestRepository(application, database.requestDao())
    private val prefs = com.persona.companion.data.AppPreferences(application)

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery

    private val _currentGameId = MutableStateFlow<String?>(null)

    private val _hideDone = MutableStateFlow(false)
    val hideDone: StateFlow<Boolean> = _hideDone

    /** The game's requests that your settings show, before the search. */
    private val shown = combine(
        _currentGameId.flatMapLatest { gameId ->
            if (gameId == null) kotlinx.coroutines.flow.flowOf(emptyList())
            else repository.getRequests(gameId)
        },
        prefs.getSettingsFlow()
    ) { requests, settings ->
        // Both stories number their requests from 1, so without this they come mixed
        requests.filter { settings.showEpisodeAigis || it.episodeAigis != true }.sortedBy { it.episodeAigis == true }
    }

    /** Done and total, whatever the search says. */
    val progress: StateFlow<Pair<Int, Int>> = shown.map { list -> list.count { it.isCompleted } to list.size }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0 to 0)

    val requests: StateFlow<List<RequestEntity>> = combine(shown, _searchQuery, _hideDone) { requests, query, hideDone ->
        val q = com.persona.companion.utils.SearchText.Query(query)
        requests.filter { r ->
            !(hideDone && r.isCompleted) && q.finds(r.name, *searchText(r).toTypedArray())
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Loading from the start, so no screen says "nothing found" before it has looked
    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading

    fun loadRequests(gameId: String, requestPath: String?, aigisRequestPath: String? = null) {
        _currentGameId.value = gameId
        if (requestPath == null) {
            _isLoading.value = false
            return
        }

        viewModelScope.launch {
            _isLoading.value = true
            try {
                repository.syncRequestsIfNeeded(gameId, requestPath, aigisRequestPath)
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun toggleRequestCompletion(request: RequestEntity, completed: Boolean) {
        viewModelScope.launch {
            repository.toggleCompletion(request.dbId, completed)
        }
    }

    fun onSearchQueryChanged(query: String) {
        _searchQuery.value = query
    }

    fun setHideDone(hide: Boolean) {
        _hideDone.value = hide
    }

    companion object {
        /** What the search looks through: the name, the reward, who or what it is about. */
        fun searchText(r: RequestEntity): List<String> =
            listOfNotNull(r.name, r.reward, r.remarks, r.target_name, r.target_enemy?.replace('|', ' '), r.giver, r.quest_giver, r.location)
    }
}
