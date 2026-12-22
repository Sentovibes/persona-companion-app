package com.persona.companion.models

import com.google.gson.annotations.SerializedName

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
    /** How to split it into visits. */
    val plan: String? = null,
    /** What to buy, craft or fuse first. */
    val bring: List<String>? = null,
    val steps: List<DungeonStep>? = null,
    /** Only what has no fixed place; the rest is in its step. */
    val loot: List<DungeonLoot>? = null,
    val tips: List<String>? = null,
    val aigis: Boolean? = null,
    val answer: Boolean? = null,
    val spoiler: Boolean? = null
)

/** One area of the walkthrough, with everything the player meets there. */
data class DungeonStep(
    val title: String,
    @SerializedName("do") val actions: List<String>,
    /** First and last floor, when the enemy data names floors. [zone] names a part of the dungeon, such as a path of Mementos. */
    val floors: List<Int>? = null,
    val zone: String? = null,
    val fights: List<DungeonFight>? = null,
    val puzzles: List<DungeonPuzzle>? = null,
    val loot: List<DungeonLoot>? = null,
    val rest: String? = null
)

data class DungeonFight(val enemy: String, val tip: String? = null)
data class DungeonPuzzle(val where: String, val answer: List<String>)

/** [kind] is chest, locked, seed, key or item. */
data class DungeonLoot(val what: String, val where: String, val note: String? = null, val kind: String? = null)
