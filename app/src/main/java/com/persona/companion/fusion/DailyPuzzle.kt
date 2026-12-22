package com.persona.companion.fusion

import com.persona.companion.models.FusionPuzzle
import com.persona.companion.models.PuzzleStreak
import java.time.LocalDate

/**
 * One fusion puzzle a day per game, the same for everyone (tools/build-puzzles.mjs).
 * docs/puzzle.js is the web version: tests/puzzle-fixtures.json checks both.
 */
object DailyPuzzle {
    const val SOLVED = "solved"
    const val SHOWN = "shown"
    private val START: LocalDate = LocalDate.of(2026, 1, 1)

    fun dayIndex(date: LocalDate): Int = (date.toEpochDay() - START.toEpochDay()).toInt()

    fun pick(list: List<FusionPuzzle>, day: Int): FusionPuzzle = list[Math.floorMod(day, list.size)]

    /** What is left of the hand after the fusions made so far. */
    fun handAfter(hand: List<String>, moves: List<List<String>>): List<String> =
        moves.fold(hand) { cards, (a, b, made) -> cards.filter { it != a && it != b } + made }

    fun stars(tries: Int, best: Int): Int = if (tries <= best) 3 else if (tries <= best + 2) 2 else 1

    /** Solving any game's puzzle keeps the streak going. */
    fun streakAfter(saved: PuzzleStreak?, day: Int): PuzzleStreak {
        if (saved?.last == day) return saved
        val next = if (saved?.last == day - 1) saved.streak + 1 else 1
        return PuzzleStreak(day, next, maxOf(saved?.best ?: 0, next))
    }

    /** The streak to show: one that was not kept up yesterday is over. */
    fun liveStreak(saved: PuzzleStreak?, day: Int): Int = if (saved != null && saved.last >= day - 1) saved.streak else 0

    fun shareText(day: Int, title: String, tries: Int, best: Int): String {
        val n = stars(tries, best)
        return "Daily fusion puzzle ${day + 1}, $title\n${"★".repeat(n)}${"☆".repeat(3 - n)} Solved in $tries fusions (best possible: $best)"
    }

    /** Everyone gets the same puzzle, so DLC and Episode Aigis settings don't change it. */
    fun pool(gameId: String, all: List<com.persona.companion.models.Persona>): List<com.persona.companion.models.Persona> {
        val dlc = FusionData.dlcNames(gameId)
        return all.filter { it.isDlc != true && it.name !in dlc && it.episodeAigis != true }
    }
}
