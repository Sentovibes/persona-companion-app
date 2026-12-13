package com.persona.companion.models

/** data/guides/teammates.json: party members' skills and builds, by game id. */
data class TeammateGuide(
    val notes: String? = null,
    val boosts: List<TeammateBoost>? = null,
    val members: List<Teammate>? = null
)

data class TeammateBoost(
    val name: String = "",
    val how: String? = null,
    val effect: String? = null
)

data class Teammate(
    val name: String = "",
    val personas: List<TeammatePersona>? = null,
    val role: String? = null,
    val weak: List<String>? = null,
    val resists: List<String>? = null,
    val skills: List<TeammateSkill>? = null,
    val build: TeammateBuild? = null,
    val tips: List<String>? = null,
    val notes: String? = null,
    val joins: String? = null,
    val spoiler: Boolean? = null,
    /** Day they leave the party, and the day they come back if they do. */
    val leaves: String? = null,
    val rejoins: String? = null
)

data class TeammatePersona(val name: String = "", val how: String? = null)

data class TeammateSkill(val name: String = "", val level: Double? = null, val how: String? = null)

data class TeammateBuild(
    val keep: List<String>? = null,
    val why: String? = null,
    val forget: List<String>? = null
)
