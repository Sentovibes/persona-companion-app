package com.persona.companion.utils

/**
 * The picture of who a Social Link or Confidant is with, bundled under assets/images/links.
 * The same rule as getLinkImageFilename on the website.
 */
object LinkPictures {
    private val NOTE = Regex("\\([^)]*\\)")
    private val OTHER = Regex("[^a-z]+")
    /** Links with a whole team show the player's own character. */
    private val TEAMS = setOf("SEES", "Nyx Annihilation Team", "Investigation Team")

    /** Reload has its own art; Portable shares FES's, Golden shares Persona 4's, Royal shares Persona 5's. */
    fun path(gameId: String, name: String, femaleLead: Boolean = false): String {
        val set = if (gameId == "p3r") "p3r" else gameId.take(2)
        val who = if (name in TEAMS) (if (gameId == "p3p" && femaleLead) "protagonist_female" else "protagonist") else name.replace(NOTE, "").lowercase().replace(OTHER, "_").trim('_')
        return "images/links/$set/$who.webp"
    }
}
