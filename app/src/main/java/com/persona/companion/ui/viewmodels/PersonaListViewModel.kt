package com.persona.companion.ui.viewmodels

import android.app.Application
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.PersonaRepository
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Persona
import com.persona.companion.models.PersonaFilters
import com.persona.companion.utils.FilterUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private const val TAG = "PersonaListViewModel"

enum class SortOption {
    ARCANA, LEVEL, NAME
}

data class PersonaListState(
    val personas: List<Persona> = emptyList(),
    val filtered: List<Persona> = emptyList(),
    val query: String = "",
    val isLoading: Boolean = true,
    val errorMessage: String? = null,
    val sortBy: SortOption = SortOption.ARCANA,
    val filters: PersonaFilters = PersonaFilters(),
    val favorites: Set<String> = emptySet(),
    val seriesId: String = "",
    val gameId: String = "",
    /** Skill name to element, for the "Learns a skill" filter. */
    val skillElements: Map<String, String> = emptyMap()
) {
    /** A stat sort chosen in the filter sheet replaces the sort bar. */
    val statSort: Boolean get() = filters.sortOption.ordinal > com.persona.companion.models.PersonaSortOption.NAME_ASC.ordinal
}

class PersonaListViewModel(application: Application) : AndroidViewModel(application) {

    private val repo = PersonaRepository(application)
    private val prefs = AppPreferences(application)
    private val userPrefs = UserPreferences(application)

    private val _state = MutableStateFlow(PersonaListState())
    val state = _state.asStateFlow()

    private var loadedKey: String? = null

    fun load(dataPath: String, aigisDataPath: String? = null, seriesId: String = "", gameId: String = "") {
        Log.d(TAG, "load() called with dataPath: $dataPath, aigisDataPath: $aigisDataPath")
        // Coming back from a Persona's page keeps the search, filters and place in the list
        val key = prefs.getSettings().let { "$dataPath|$aigisDataPath|${it.showDlc}|${it.showEpisodeAigis}" }
        if (key == loadedKey && _state.value.personas.isNotEmpty()) {
            _state.update { s ->
                val favorites = userPrefs.getFavoritePersonas()
                s.copy(favorites = favorites, filtered = applyFiltersAndSort(s.personas, s.filters, favorites, s.query, s.seriesId, s.gameId, s.sortBy))
            }
            return
        }
        loadedKey = key
        _state.update { it.copy(
            isLoading = true, 
            query = "", 
            personas = emptyList(), 
            filtered = emptyList(), 
            errorMessage = null, 
            favorites = userPrefs.getFavoritePersonas(),
            seriesId = seriesId,
            gameId = gameId
        ) }
        viewModelScope.launch(Dispatchers.IO) {
            try {
                Log.d(TAG, "Starting to load personas from: $dataPath")
                val all = repo.getPersonas(dataPath).toMutableList()
                Log.d(TAG, "Loaded ${all.size} personas from base path")
                
                // Load Aigis personas if path provided and setting enabled
                val settings = prefs.getSettings()
                if (aigisDataPath != null && settings.showEpisodeAigis) {
                    try {
                        val aigisPersonas = repo.getPersonas(aigisDataPath)
                        Log.d(TAG, "Loaded ${aigisPersonas.size} Aigis personas")
                        val existingNames = all.mapTo(HashSet()) { it.name }
                        all.addAll(aigisPersonas.filter { existingNames.add(it.name) })
                    } catch (e: Exception) {
                        Log.e(TAG, "Error loading Aigis personas", e)
                    }
                }
                
                // Apply filters based on settings
                val skillElements = com.persona.companion.data.SeriesData.findGame(seriesId, gameId)?.skillPath
                    ?.let { path -> runCatching { com.persona.companion.data.repositories.SkillRepository(getApplication()).getSkills(path) }.getOrNull() }
                    ?.associate { it.name to it.element }.orEmpty()
                _state.update { it.copy(skillElements = skillElements) }
                val filtered = all.filter { persona ->
                    val includeDlc = settings.showDlc || persona.isDlc != true
                    val includeAigis = settings.showEpisodeAigis || persona.episodeAigis != true
                    includeDlc && includeAigis
                }
                
                _state.update { it.copy(
                    personas = filtered, 
                    filtered = applyFiltersAndSort(filtered, it.filters, it.favorites, it.query, it.seriesId, it.gameId, it.sortBy), 
                    isLoading = false
                ) }
            } catch (e: Exception) {
                Log.e(TAG, "Error loading personas", e)
                _state.update { it.copy(isLoading = false, errorMessage = "Could not load Personas. Go back and try again.") }
            }
        }
    }

    fun onQueryChange(query: String) {
        _state.update { current ->
            current.copy(
                query = query, 
                filtered = applyFiltersAndSort(current.personas, current.filters, current.favorites, query, current.seriesId, current.gameId)
            )
        }
    }

    fun setSortOption(sortBy: SortOption) {
        _state.update { current ->
            // Choosing from the sort bar ends a stat sort picked in the filter sheet
            val filters = current.filters.copy(sortOption = com.persona.companion.models.PersonaSortOption.LEVEL_ASC)
            current.copy(sortBy = sortBy, filters = filters, filtered = applyFiltersAndSort(current.personas, filters, current.favorites, current.query, current.seriesId, current.gameId, sortBy))
        }
    }

    /** How many Personas these filters would show, for the filter sheet's button. */
    fun countWith(filters: PersonaFilters): Int = _state.value.let {
        applyFiltersAndSort(it.personas, filters, it.favorites, it.query, it.seriesId, it.gameId).size
    }

    /** Elements of the skills Personas in this game learn, in the game's own order. */
    fun skillElementChoices(): List<String> {
        val present = _state.value.skillElements.values.toSet()
        val order = listOf("Slash", "Strike", "Pierce", "Phys", "Gun", "Fire", "Ice", "Elec", "Wind", "Psy", "Nuclear",
            "Light", "Bless", "Dark", "Curse", "Almighty", "Ailment", "Recovery", "Support", "Passive")
        return order.filter { it in present } + (present - order.toSet()).sorted()
    }
    
    fun setFilters(filters: PersonaFilters) {
        _state.update { current ->
            current.copy(
                filters = filters,
                filtered = applyFiltersAndSort(current.personas, filters, current.favorites, current.query, current.seriesId, current.gameId)
            )
        }
    }
    
    fun toggleFavorite(seriesId: String, gameId: String, persona: Persona) {
        val personaId = FilterUtils.getPersonaId(seriesId, gameId, persona)
        if (userPrefs.isFavoritePersona(personaId)) {
            userPrefs.removeFavoritePersona(personaId)
        } else {
            userPrefs.addFavoritePersona(personaId)
        }
        _state.update { it.copy(favorites = userPrefs.getFavoritePersonas()) }
    }

    private fun applyFiltersAndSort(
        personas: List<Persona>, 
        filters: PersonaFilters,
        favorites: Set<String>,
        query: String,
        seriesId: String,
        gameId: String,
        sortBy: SortOption = _state.value.sortBy
    ): List<Persona> {
        var filtered = if (query.isBlank()) {
            personas
        } else {
            val lower = query.lowercase()
            personas.filter {
                it.name.lowercase().contains(lower) || 
                (it.arcana?.lowercase()?.contains(lower) == true)
            }
        }
        
        // The sort bar decides the order unless the filter sheet picked a stat
        val statSort = filters.sortOption.ordinal > com.persona.companion.models.PersonaSortOption.NAME_ASC.ordinal
        val sortedFilters = if (statSort) filters else filters.copy(
            sortOption = when (sortBy) {
                SortOption.LEVEL  -> com.persona.companion.models.PersonaSortOption.LEVEL_ASC
                SortOption.NAME   -> com.persona.companion.models.PersonaSortOption.NAME_ASC
                SortOption.ARCANA -> com.persona.companion.models.PersonaSortOption.ARCANA
            }
        )

        filtered = FilterUtils.filterAndSortPersonas(filtered, sortedFilters, favorites, seriesId, gameId, skillElements = _state.value.skillElements)
        
        return filtered
    }
}

