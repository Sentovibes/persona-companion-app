package com.persona.companion.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.persona.companion.data.repositories.ItemRepository
import com.persona.companion.data.repositories.SkillRepository
import com.persona.companion.models.Skill
import com.persona.companion.data.PersonaRepository
import com.persona.companion.models.Item
import com.persona.companion.models.Persona
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import com.persona.companion.data.AppPreferences
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn

class ItemViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = ItemRepository(application)
    private val personaRepository = PersonaRepository(application)
    private val prefs = AppPreferences(application)
    private val skillRepository = SkillRepository(application)

    private val _items = MutableStateFlow<List<Item>>(emptyList())
    
    // Combine items with settings to filter on the fly
    val items: StateFlow<List<Item>> = combine(
        _items,
        prefs.getSettingsFlow()
    ) { items, settings ->
        items.filter { settings.showEpisodeAigis || it.episodeAigis != true }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    // Loading from the start, so no screen says "nothing found" before it has looked
    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading

    fun loadItems(gameId: String, itemPath: String?, aigisItemPath: String? = null) {
        if (itemPath == null) {
            _items.value = emptyList()
            _isLoading.value = false
            return
        }

        viewModelScope.launch {
            _isLoading.value = true
            try {
                _items.value = repository.getItems(gameId, itemPath, aigisItemPath)
            } finally {
                _isLoading.value = false
            }
        }
    }

    // The game's skills by lowercase name, for the Skill Card detail. Loaded once per skill file.
    private val _skillsByName = MutableStateFlow<Map<String, Skill>>(emptyMap())
    val skillsByName: StateFlow<Map<String, Skill>> = _skillsByName
    private var loadedSkillPath: String? = null

    fun loadSkills(skillPath: String?) {
        if (skillPath == null) {
            loadedSkillPath = null
            _skillsByName.value = emptyMap()
            return
        }
        if (skillPath == loadedSkillPath) return
        loadedSkillPath = skillPath
        viewModelScope.launch {
            val skills = skillRepository.getSkills(skillPath)
            if (loadedSkillPath == skillPath) {
                _skillsByName.value = skills.associateBy { it.name.lowercase() }
            }
        }
    }

    fun getItemSources(personaPath: String?, itemName: String): List<Persona> {
        if (personaPath == null) return emptyList()
        return personaRepository.getPersonasByItemization(personaPath, itemName)
    }
}
