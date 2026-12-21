package com.persona.companion.models

data class NewsUpdate(
    val gameId: String,
    val version: String,
    val date: String,
    val title: String,
    val category: String,
    val summary: String,
    val details: String
)

data class QuestGuideGiver(
    val giver: String,
    val gameId: String,
    val quests: List<QuestGuideItem>
)

data class QuestGuideItem(
    val id: String,
    val title: String,
    val requirement: String,
    val reward: String,
    val walkthrough: String
)

data class BossGuideGame(
    val gameId: String,
    val bosses: List<BossGuideItem>
)

data class BossGuideItem(
    val name: String,
    val level: Int,
    val location: String,
    val party: String,
    val weaknesses: String,
    val resistances: String,
    val strategy: String,
    val buildPrep: String,
    /** Researched checklist; older data has only [buildPrep]. Gson leaves it null when absent. */
    val prep: BossPrep? = null,
    /** Story day of the fight ("6/4"), when the location doesn't say. */
    val date: String? = null
)

data class BossPrep(
    val recommendedLevel: Int? = null,
    val bring: List<String>? = null,
    val equip: List<String>? = null,
    val skills: List<String>? = null,
    val personas: List<String>? = null,
    val tips: List<String>? = null
) {
    /** Sections in display order, skipping empty ones. */
    fun sections(): List<Pair<String, List<String>>> = listOf(
        "Bring" to bring.orEmpty(),
        "Equip" to equip.orEmpty(),
        "Skills to have" to skills.orEmpty(),
        "Personas worth having" to personas.orEmpty(),
        "Tips" to tips.orEmpty()
    ).map { (title, items) -> title to items.filter { it.isNotBlank() } }.filter { it.second.isNotEmpty() }
}

data class DayGuideGame(
    val gameId: String,
    val months: List<DayGuideMonth>
)

data class DayGuideMonth(
    val month: String,
    val overview: String,
    val days: List<DayGuideDay>
)

// category: "deadline" | "exam" | "story" | "unlock" | "event" | "tip"
data class DayGuideDay(
    val date: String,
    val title: String,
    val category: String,
    val description: String,
    /** "both", "day", "evening" or "none". Null when the category says enough or the guide doesn't say. */
    val free: String? = null
)

data class CrosswordSubClue(
    val clue: String = "",
    val answer: String = ""
)

data class CrosswordPuzzle(
    val number: Int = 0,
    val date: String = "",
    val clue: String = "",
    val answer: String = "",
    val subClues: List<CrosswordSubClue> = emptyList()
)

/** Dates ("M/D") from which No Spoilers Mode shows a boss or link. */
data class SpoilerDates(
    val bosses: Map<String, String> = emptyMap(),
    val links: Map<String, String> = emptyMap()
)

/** When Social Links end in a game, and the ranks some of them must reach earlier. */
data class LinkRules(
    val lastDay: String,
    val targets: List<LinkTarget>,
    /** Earliest day each link can start, for links whose data has no start date. Null in older data. */
    val starts: List<LinkStart>? = null,
    /** Stretches when a link can't be met. */
    val closed: List<LinkClosed>? = null,
    /** Ranks that only open from a date, when the rank data doesn't say so. */
    val gates: List<LinkGate>? = null
) {
    /** Start dates that apply to this protagonist (P3P has two routes), by arcana. */
    fun startsFor(protagonist: String?): Map<String, LinkStart> =
        starts.orEmpty().filter { it.protagonist == null || it.protagonist == protagonist }.associateBy { it.arcana }
}

/** The earliest day a link can start, and anything else it needs first. */
data class LinkStart(
    val arcana: String,
    val date: String,
    val protagonist: String? = null,
    val condition: String? = null
)

data class LinkClosed(val arcana: String, val from: String, val to: String)

data class LinkGate(val arcana: String, val rank: Int, val from: String)

data class LinkTarget(
    val arcana: String,
    val rank: Int,
    val by: String,
    val why: String,
    val protagonist: String? = null,
    /** The link goes on after this date once the rank is reached (P5R third semester). */
    val continues: Boolean? = null
)

/** A Leblanc TV quiz show question (Persona 5 / Royal). A correct answer gives Knowledge +1. */
data class TvQuiz(
    val date: String,
    val question: String? = null,
    val answer: String,
    val choice: String? = null,
    val reward: String = "Knowledge +1",
    val alsoWorded: List<String>? = null,
    val note: String? = null
)

data class TvQuizFile(val description: String? = null, val quizzes: List<TvQuiz> = emptyList())
