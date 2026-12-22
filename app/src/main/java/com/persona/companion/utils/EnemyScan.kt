package com.persona.companion.utils

import com.persona.companion.models.Enemy

/** Which enemies a photo of the game shows, from the text read off the screen. */
class EnemyScan(enemies: List<Enemy>, partyNames: Collection<String> = emptyList()) {

    /** One enemy as the scan shows it. Same-named enemies with the same affinities share an entry, with every [places]. */
    data class Found(val enemy: Enemy, val places: List<String>, val exact: Boolean)

    private val byName: Map<String, List<Enemy>>
    private val matcher: ScanMatcher

    init {
        // The party's names are on screen all the time, so a fight against one of them can't be told apart
        val party = partyNames.map { SearchText.flat(it.substringBefore(' ')) }.toSet()
        byName = enemies.flatMap { e -> aliases(e).filter { SearchText.flat(it) !in party }.map { it to e } }
            .groupBy({ it.first }, { it.second })
        matcher = ScanMatcher(byName.keys)
    }

    fun hits(lines: List<String>): List<ScanMatcher.Hit> = matcher.find(lines)

    /** Ordinary enemies come first, then mini-bosses and bosses. */
    fun entries(name: String, exact: Boolean = true): List<Found> =
        byName[name].orEmpty()
            .groupBy { listOf(it.name, it.resists as String?, it.phases, it.parts) }.values
            .map { same -> Found(same.first(), same.map(::place).distinct(), exact) }
            .sortedBy { if (it.enemy.isBoss) 2 else if (it.enemy.isMiniBoss) 1 else 0 }
            .take(MOST_ENTRIES)

    private fun place(e: Enemy): String {
        val area = (e.area as String?).orEmpty().takeIf { it.isNotBlank() && it != "Unknown" }
        return listOfNotNull("Lv ${e.level}", area).joinToString(", ")
    }

    /**
     * Follows a live camera: a name with guessed letters must be read twice before it counts, and names stay on the
     * list after you lower the phone, until newer ones push them out.
     */
    class Tracker(start: Map<String, Boolean> = emptyMap(), private val keep: Int = 4, private val confirmWithin: Long = 3_000) {
        private val lastRead = HashMap<String, Long>()
        private val shown = LinkedHashMap<String, Boolean>().apply { start.entries.reversed().forEach { put(it.key, it.value) } }

        /** The names to show, newest first, with whether each was read letter for letter. */
        fun frame(hits: List<ScanMatcher.Hit>, now: Long): Map<String, Boolean> {
            hits.forEach { hit ->
                val before = lastRead.put(hit.name, now)
                val sure = hit.exact || (before != null && now - before <= confirmWithin)
                if (hit.name in shown) shown[hit.name] = shown.getValue(hit.name) || hit.exact
                else if (sure) shown[hit.name] = hit.exact
            }
            while (shown.size > keep) shown.remove(shown.keys.minByOrNull { lastRead[it] ?: 0L })
            return shown.entries.reversed().associate { it.key to it.value }
        }

        /** A picture is read once, so everything in it counts and replaces what was there. */
        fun picture(hits: List<ScanMatcher.Hit>, now: Long): Map<String, Boolean> {
            clear()
            hits.asReversed().forEach { shown[it.name] = it.exact; lastRead[it.name] = now }
            return hits.associate { it.name to it.exact }
        }

        fun clear() { lastRead.clear(); shown.clear() }
    }

    companion object {
        private const val MOST_ENTRIES = 4
        private val BRACKETS = Regex("\\s*\\([^)]*\\)")
        private val COUNT = Regex("\\s+x\\s?\\d+\\b", RegexOption.IGNORE_CASE)
        private val JOINED = Regex("\\s+(?:&|and)\\s+")

        /** What the game may call it on screen: P5 shows the Shadow's or the Persona's name, and a pair one by one. */
        internal fun aliases(e: Enemy): Set<String> {
            val plain = e.name.replace(BRACKETS, "").replace(COUNT, "").trim()
            val parts = plain.split(JOINED).map { it.trim() }
            return (listOf(e.name, plain, e.persona_name.orEmpty()) + parts).filter { SearchText.flat(it).length >= 3 }.toSet()
        }
    }
}
