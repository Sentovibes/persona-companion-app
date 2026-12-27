package com.persona.companion.models

/** What Today shows and aims for in one game (and route in P3P). Backups store it under "todayPrefs", as the web app does. */
data class TodayPrefs(
    /** Section ids from TodayPlan.SECTIONS that are switched off. */
    val hidden: List<String> = emptyList(),
    /** Arcana to aim for. Empty means everyone. */
    val goals: List<String> = emptyList(),
    val romance: String = "",
    /** Deadline warnings switched off, by TodayPlan.targetKey. */
    val deadlinesOff: List<String> = emptyList(),
    /** Id of the ending to aim for, from data/guides/endings.json. Empty means none. */
    val ending: String = ""
)
