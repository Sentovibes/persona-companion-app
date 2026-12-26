package com.persona.companion.models

/** data/guides/social_stats.json: each game's stats and the links that ask for them. */
data class SocialStatsData(val games: Map<String, StatGuide> = emptyMap())

data class StatGuide(val stats: List<StatLevels> = emptyList(), val needs: List<StatNeed> = emptyList())

/** [levels] are the names the game gives each level, from level 1. */
data class StatLevels(val name: String, val levels: List<String>)

/** [link] can't reach [rank] before [stat] is at [level]. */
data class StatNeed(val link: String, val rank: Int, val stat: String, val level: Int)
