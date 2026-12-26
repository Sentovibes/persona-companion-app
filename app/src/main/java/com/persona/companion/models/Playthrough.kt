package com.persona.companion.models

/** One game's progress. The field names are also the backup format, which the web app shares. */
data class PlaythroughProgress(
    val ownedPersonas: Set<String> = emptySet(),
    val completedRequests: Set<PlaythroughRequest> = emptySet(),
    /** Quest guide ticks, which only the web app shows. Kept so a backup can carry them. */
    val completedQuests: Set<String> = emptySet(),
    val pinnedSocialLinks: Set<String> = emptySet(),
    val maxedSocialLinks: Set<String> = emptySet(),
    val socialLinkRanks: Map<String, Int> = emptyMap(),
    /** "p5r_Charm" to 3. Everyone starts at level 1, so only higher levels are kept. */
    val socialStats: Map<String, Int> = emptyMap(),
    val completedDayTasks: Set<String> = emptySet(),
    /** Finished areas of the dungeon guides, see DungeonGuide.stepKey. */
    val dungeonSteps: Set<String> = emptySet(),
    val currentDay: String? = null
)

data class PlaythroughRequest(
    val gameId: String,
    val name: String,
    val isCompleted: Boolean = true,
    val episodeAigis: Boolean = false
)

/**
 * [progress] is null while the slot is active, because its progress is then the app's live data.
 * [run] counts how many times the slot was restarted (New Game+) or put back, so that a sync or an old
 * backup does not fill the new run back in with the progress of the run before it.
 */
data class PlaythroughSlot(
    val id: String,
    val name: String,
    val progress: PlaythroughProgress? = null,
    val undo: PlaythroughProgress? = null,
    val run: Int = 0
)

/** A change that has been saved but may not have reached the live data yet. */
data class PlaythroughPending(
    val to: String,
    val progress: PlaythroughProgress,
    val clearUndo: Boolean = false
)

data class PlaythroughRecord(
    val active: String,
    val slots: List<PlaythroughSlot>,
    val pending: PlaythroughPending? = null
) {
    fun slot(id: String): PlaythroughSlot? = slots.find { it.id == id }
    val activeSlot: PlaythroughSlot get() = slots.first { it.id == active }
}
