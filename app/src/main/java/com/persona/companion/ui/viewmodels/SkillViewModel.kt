package com.persona.companion.ui.viewmodels

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.gson.JsonParser
import com.persona.companion.data.PersonaRepository
import com.persona.companion.data.repositories.SkillRepository
import com.persona.companion.models.Persona
import com.persona.companion.models.Skill
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class SkillViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = SkillRepository(application)
    private val personaRepository = PersonaRepository(application)

    private val _skills = MutableStateFlow<List<Skill>>(emptyList())
    val skills: StateFlow<List<Skill>> = _skills

    /** Where each skill card comes from, by skill name. Empty in games without skill cards. */
    private val _cardSources = MutableStateFlow<Map<String, List<String>>>(emptyMap())
    val cardSources: StateFlow<Map<String, List<String>>> = _cardSources

    // Loading from the start, so no screen says "nothing found" before it has looked
    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading

    fun loadSkills(skillPath: String?, itemPath: String? = null) {
        if (skillPath == null) {
            _skills.value = emptyList()
            _isLoading.value = false
            return
        }

        viewModelScope.launch {
            _isLoading.value = true
            try {
                _skills.value = repository.getSkills(skillPath)
                _cardSources.value = itemPath?.let { loadCardSources(it) }.orEmpty()
            } finally {
                _isLoading.value = false
            }
        }
    }

    /** Reads the Skill Card entries of the game's item list, which carry their sources. */
    private suspend fun loadCardSources(itemPath: String): Map<String, List<String>> = withContext(Dispatchers.IO) {
        try {
            val json = getApplication<Application>().assets.open(itemPath).bufferedReader().use { it.readText() }
            val items = JsonParser.parseString(json.removePrefix("\uFEFF")).asJsonObject.getAsJsonArray("items")
                ?: return@withContext emptyMap()
            val sources = LinkedHashMap<String, List<String>>()
            for (element in items) {
                val item = element.asJsonObject
                if (item.get("category")?.asString != "Skill Card") continue
                val name = item.get("name")?.asString ?: continue
                val lines = item.get("location")?.takeIf { !it.isJsonNull }?.asString.orEmpty()
                    .split('\n').map { it.trim() }.filter { it.isNotEmpty() && it != "-" }
                sources[name] = (sources[name].orEmpty() + lines).distinct()
            }
            sources
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun getLearners(personaPath: String?, skillName: String): List<Persona> {
        if (personaPath == null) return emptyList()
        return personaRepository.getPersonasBySkill(personaPath, skillName)
    }
}
