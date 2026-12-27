package com.persona.companion.models

/** A rank an ending needs by a date. [protagonist] limits it to one P3P protagonist. */
data class EndingLink(val arcana: String, val rank: Int, val by: String, val protagonist: String? = null)

/** A choice or action an ending needs on a date. */
data class EndingStep(val date: String, val text: String)

/**
 * One ending of a game, from data/guides/endings.json. Every fact in that file comes from at least two sources,
 * listed in [sources]. [kind] is true, good, normal, bad or extra. [safeName] is for No Spoilers Mode, when [name] gives the story away.
 */
data class EndingGuide(
    val id: String,
    val name: String,
    val safeName: String? = null,
    val kind: String,
    val summary: String,
    val protagonist: String? = null,
    val links: List<EndingLink> = emptyList(),
    val steps: List<EndingStep> = emptyList(),
    val sources: List<String> = emptyList()
)
