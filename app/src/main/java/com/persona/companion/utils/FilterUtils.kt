package com.persona.companion.utils

import com.persona.companion.models.*

object FilterUtils {

    /** Persona affinity codes: w weak, s resist, n null, r repel, d drain (uppercase typos mean the same). */
    private fun personaAffinity(code: Char?): String = when (code) {
        'w', 'W' -> "Weak"
        's', 'S' -> "Resist"
        'n', 'N' -> "Null"
        'r', 'R' -> "Repel"
        'd', 'D' -> "Drain"
        else -> ""
    }

    /** Enemy codes use r and s for resist, p for repel (see ResistanceUtils). */
    private fun enemyAffinity(code: Char?): String = when (val label = code?.let { ResistanceUtils.getResistanceLabel(it) }.orEmpty()) {
        "Absorb" -> "Drain"
        else -> label
    }

    private fun matches(label: String, filter: AffinityFilter): Boolean = when (filter) {
        AffinityFilter.WEAK -> label == "Weak"
        AffinityFilter.NOT_WEAK -> label != "Weak"
        AffinityFilter.RESIST -> label == "Resist"
        AffinityFilter.NULL -> label == "Null"
        AffinityFilter.REPEL -> label == "Repel"
        AffinityFilter.DRAIN -> label == "Drain"
    }

    private fun personaResists(persona: Persona): String = when (val r = persona.resists) {
        is String -> r
        is List<*> -> r.joinToString("")
        else -> ""
    }

    private fun inLevel(level: Int, min: Int?, max: Int?) = level >= (min ?: 0) && level <= (max ?: Int.MAX_VALUE)

    /**
     * [skillElements] maps skill name to element for the skill filter. [elements] is the game's element order.
     */
    fun filterAndSortPersonas(
        personas: List<Persona>,
        filters: PersonaFilters,
        favorites: Set<String>,
        seriesId: String = "",
        gameId: String = "",
        elements: List<String> = ResistanceUtils.getElementNames(gameId),
        skillElements: Map<String, String> = emptyMap()
    ): List<Persona> {
        var filtered = personas.filter { inLevel(it.level ?: 0, filters.minLevel, filters.maxLevel) }

        filters.affinityElement?.let { element ->
            val at = elements.indexOf(element)
            if (at >= 0) filtered = filtered.filter { matches(personaAffinity(personaResists(it).getOrNull(at)), filters.affinity) }
        }

        filters.skillElement?.let { element ->
            filtered = filtered.filter { p -> p.skills.orEmpty().keys.any { skillElements[it] == element } }
        }

        filtered = when (filters.dlc) {
            DlcFilter.ALL -> filtered
            DlcFilter.ONLY -> filtered.filter { it.isDlc == true || (it.dlc ?: 0) > 0 }
            DlcFilter.HIDE -> filtered.filter { it.isDlc != true && (it.dlc ?: 0) <= 0 }
        }

        if (filters.showFavoritesOnly) {
            filtered = filtered.filter { favorites.contains(getPersonaId(seriesId, gameId, it)) }
        }

        val stat = { p: Persona, field: Int?, index: Int -> field ?: p.stats?.getOrNull(index) ?: 0 }
        return when (filters.sortOption) {
            PersonaSortOption.ARCANA -> filtered.sortedWith(compareBy({ it.arcana ?: "Unknown" }, { it.level ?: 0 }))
            PersonaSortOption.LEVEL_ASC -> filtered.sortedWith(compareBy({ it.level ?: 0 }, { it.name }))
            PersonaSortOption.NAME_ASC -> filtered.sortedBy { it.name }
            PersonaSortOption.STRENGTH -> filtered.sortedByDescending { stat(it, it.strength, 0) }
            PersonaSortOption.MAGIC -> filtered.sortedByDescending { stat(it, it.magic, 1) }
            PersonaSortOption.ENDURANCE -> filtered.sortedByDescending { stat(it, it.endurance, 2) }
            PersonaSortOption.AGILITY -> filtered.sortedByDescending { stat(it, it.agility, 3) }
            PersonaSortOption.LUCK -> filtered.sortedByDescending { stat(it, it.luck, 4) }
        }
    }

    fun filterAndSortEnemies(
        enemies: List<Enemy>,
        filters: EnemyFilters,
        favorites: Set<String>,
        elements: List<String>,
        seriesId: String = "",
        gameId: String = ""
    ): List<Enemy> {
        var filtered = enemies.filter { inLevel(it.level, filters.minLevel, filters.maxLevel) }

        filters.affinityElement?.let { element ->
            val at = elements.indexOf(element)
            if (at >= 0) filtered = filtered.filter { matches(enemyAffinity(it.resists.getOrNull(at)), filters.affinity) }
        }

        filtered = when (filters.kind) {
            EnemyKind.ALL -> filtered
            EnemyKind.SHADOWS -> filtered.filter { !it.isBoss && !it.isMiniBoss }
            EnemyKind.MINI_BOSSES -> filtered.filter { it.isMiniBoss }
            EnemyKind.BOSSES -> filtered.filter { it.isBoss }
        }

        if (filters.showFavoritesOnly) {
            filtered = filtered.filter { favorites.contains(getEnemyId(seriesId, gameId, it)) }
        }
        if (filters.episodeAigisOnly) {
            filtered = filtered.filter { it.episodeAigis == true }
        }

        return when (filters.sortOption) {
            EnemySortOption.LEVEL_ASC -> filtered.sortedWith(compareBy({ it.level }, { it.name }))
            EnemySortOption.LEVEL_DESC -> filtered.sortedWith(compareByDescending<Enemy> { it.level }.thenBy { it.name })
            EnemySortOption.NAME_ASC -> filtered.sortedBy { it.name }
            EnemySortOption.HP_DESC -> filtered.sortedByDescending { it.hp }
            EnemySortOption.HP_ASC -> filtered.sortedBy { it.hp }
        }
    }

    fun getPersonaId(seriesId: String, gameId: String, persona: Persona): String =
        "${seriesId}_${gameId}_${persona.name}"

    fun getEnemyId(seriesId: String, gameId: String, enemy: Enemy): String =
        "${seriesId}_${gameId}_${enemy.name}"
}
