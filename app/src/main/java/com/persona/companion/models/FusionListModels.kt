package com.persona.companion.models

/** One line of a fusion shopping list. [from] holds pairs: "buy" or "have", then the Persona. */
data class FusionListStep(
    val kind: String = "",
    val name: String = "",
    val from: List<List<String>>? = null,
    val target: Boolean? = null
)

/**
 * A saved list. [done] holds step numbers, and [added] the Personas that ticking a step registered, so taking
 * the tick back undoes that too. [fresh] is what a new list would have been when a Persona was added half way: once
 * that changes, the list offers to update itself.
 */
data class FusionListSave(
    val targets: List<String>? = null,
    val steps: List<FusionListStep>? = null,
    val done: List<Int>? = null,
    val added: List<String>? = null,
    val fresh: List<FusionListStep>? = null,
    /** The playthrough's New Game+ count when this was saved. */
    val run: Int? = null
)
