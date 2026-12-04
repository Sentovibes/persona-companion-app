package com.persona.companion.models

/** Affinity to look for on one element. */
enum class AffinityFilter(val label: String) {
    WEAK("Weak"),
    NOT_WEAK("Not weak"),
    RESIST("Resists"),
    NULL("Nulls"),
    REPEL("Repels"),
    DRAIN("Drains")
}

enum class DlcFilter(val label: String) {
    ALL("All"),
    ONLY("DLC only"),
    HIDE("Hide DLC")
}

enum class EnemyKind(val label: String) {
    ALL("All"),
    SHADOWS("Shadows"),
    MINI_BOSSES("Mini-bosses"),
    BOSSES("Bosses")
}

enum class PersonaSortOption(val label: String) {
    ARCANA("Arcana"),
    LEVEL_ASC("Level"),
    NAME_ASC("Name"),
    STRENGTH("Strength"),
    MAGIC("Magic"),
    ENDURANCE("Endurance"),
    AGILITY("Agility"),
    LUCK("Luck")
}

enum class EnemySortOption(val label: String) {
    LEVEL_ASC("Level, low to high"),
    LEVEL_DESC("Level, high to low"),
    NAME_ASC("Name"),
    HP_DESC("HP, high to low"),
    HP_ASC("HP, low to high")
}

data class PersonaFilters(
    val sortOption: PersonaSortOption = PersonaSortOption.LEVEL_ASC,
    val minLevel: Int? = null,
    val maxLevel: Int? = null,
    val affinityElement: String? = null,
    val affinity: AffinityFilter = AffinityFilter.WEAK,
    /** Element of a skill the Persona learns, from the game's skill list. */
    val skillElement: String? = null,
    val dlc: DlcFilter = DlcFilter.ALL,
    val showFavoritesOnly: Boolean = false
) {
    /** Number of filters in use, not counting the sort. */
    val activeCount: Int get() = listOf(
        minLevel != null || maxLevel != null, affinityElement != null, skillElement != null,
        dlc != DlcFilter.ALL, showFavoritesOnly
    ).count { it }
}

data class EnemyFilters(
    val sortOption: EnemySortOption = EnemySortOption.LEVEL_ASC,
    val minLevel: Int? = null,
    val maxLevel: Int? = null,
    val affinityElement: String? = null,
    val affinity: AffinityFilter = AffinityFilter.WEAK,
    val kind: EnemyKind = EnemyKind.ALL,
    val showFavoritesOnly: Boolean = false,
    val episodeAigisOnly: Boolean = false
) {
    val activeCount: Int get() = listOf(
        minLevel != null || maxLevel != null, affinityElement != null, kind != EnemyKind.ALL,
        showFavoritesOnly, episodeAigisOnly
    ).count { it }
}
