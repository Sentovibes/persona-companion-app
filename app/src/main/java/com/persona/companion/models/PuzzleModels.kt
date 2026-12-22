package com.persona.companion.models

/** One daily fusion puzzle: fuse [hand] into [target]. [steps] is a shortest way to do it. */
data class FusionPuzzle(val target: String, val hand: List<String>, val steps: List<List<String>>)

/** [moves] are the fusions standing now, as ingredient, ingredient, result. [tries] also counts undone ones. */
data class PuzzleAttempt(val day: Int, val tries: Int = 0, val moves: List<List<String>> = emptyList(), val done: String = "")

data class PuzzleStreak(val last: Int, val streak: Int, val best: Int)

data class PuzzleSave(
    val games: Map<String, PuzzleAttempt>? = null,
    val streak: PuzzleStreak? = null,
    val lastGame: String? = null
)
