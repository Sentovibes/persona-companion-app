package com.persona.companion.models

/** One Palace, TV dungeon or Tartarus block (assets/data/dungeons). */
data class Dungeon(
    val name: String,
    val opens: String? = null,
    val deadline: String? = null,
    val levelMin: Int? = null,
    val levelMax: Int? = null,
    val floors: String? = null,
    /** How the `area` of every enemy that lives here starts, less those that contain [areaExcept]. */
    val areaMatch: List<String>? = null,
    val areaExcept: List<String>? = null,
    val summary: String? = null,
    val steps: List<DungeonStep>? = null,
    val safeRooms: List<String>? = null,
    val treasure: List<DungeonTreasure>? = null,
    val puzzles: List<DungeonPuzzle>? = null,
    val seeds: List<DungeonSeed>? = null,
    val tips: List<String>? = null,
    val aigis: Boolean? = null,
    val answer: Boolean? = null,
    val spoiler: Boolean? = null
)

data class DungeonStep(val title: String, val text: String)
data class DungeonTreasure(val where: String, val what: String, val note: String? = null)
data class DungeonPuzzle(val where: String, val answer: String)
data class DungeonSeed(val where: String, val color: String)
