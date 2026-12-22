package com.persona.companion.utils

/**
 * Turns the text read from a photo of the game into names the app knows. Text readers mix up look-alike
 * letters (0/O, 1/l/I, 5/S, rn/m) and miss accents, so names are compared by shape and a small number of
 * wrong letters is allowed, more for longer names.
 */
class ScanMatcher(names: Collection<String>) {

    /** A name found in the photo. [exact] is false when some letters had to be guessed. */
    data class Hit(val name: String, val exact: Boolean, val read: String)

    /** [ending] is the last word's shape when that word is a number or numeral, which has to be read right. */
    private class Known(val name: String, val shape: String, val ending: String?)

    private val byShape = names.distinct().groupBy(::shape).filterKeys { it.length >= 3 }
    private val byWords = byShape.flatMap { (shape, same) -> same.map { it to shape } }.groupBy({ it.first.split(' ').size }) { (name, shape) ->
        Known(name, shape, name.substringAfterLast(' ').takeIf(::isNumeral)?.let(::shape))
    }
    private val longest = names.maxOfOrNull { it.split(WORD_BREAK).size } ?: 1

    /** The names that appear in [lines], in reading order and once each. */
    fun find(lines: List<String>): List<Hit> {
        val found = LinkedHashMap<String, Hit>()
        for (line in lines) {
            val words = line.split(WORD_BREAK).filter { it.isNotEmpty() }
            var at = 0
            while (at < words.size) {
                // A level or HP next to the name is not part of it
                val hit = if (isNumber(words[at])) null else (minOf(longest, words.size - at) downTo 1).firstNotNullOfOrNull { size ->
                    match(words.subList(at, at + size).joinToString(" "))?.let { it to size }
                }
                if (hit == null) { at++; continue }
                val (match, size) = hit
                val before = found[match.name]
                if (before == null || (match.exact && !before.exact)) found[match.name] = match
                at += size
            }
        }
        return found.values.toList()
    }

    private fun match(read: String): Hit? {
        val shape = shape(read)
        if (shape.length < 3) return null
        byShape[shape]?.let { same ->
            val folded = SearchText.flat(read)
            // Two names can share a shape; only the exact spelling decides between them
            val name = same.firstOrNull { SearchText.flat(it) == folded } ?: same.singleOrNull() ?: return null
            // Short words turn up by chance ("0se"), so they need the real spelling
            val exact = SearchText.flat(name) == folded
            return if (exact || shape.length > 3) Hit(name, exact, read) else null
        }
        // One name must be clearly the closest
        var best: String? = null
        var bestDistance = Int.MAX_VALUE
        var tie = false
        val words = read.split(' ')
        val ending = shape(words.last())
        val endsInNumber = isNumber(words.last())
        // "Garu Dia" is two skills, not Garuda, and "Minotaur II 120" is not Minotaur III
        for (known in byWords[words.size].orEmpty()) {
            if (if (known.ending != null) known.ending != ending else endsInNumber) continue
            val limit = allowed(minOf(shape.length, known.shape.length))
            if (limit == 0) continue
            val d = distance(shape, known.shape, limit)
            if (d > limit) continue
            if (d < bestDistance) { best = known.name; bestDistance = d; tie = false } else if (d == bestDistance) tie = true
        }
        return best?.takeIf { !tie }?.let { Hit(it, false, read) }
    }

    companion object {
        private val WORD_BREAK = Regex("[\\s,;:/()\\[\\]]+")
        private fun isNumber(word: String) = word.all { it.isDigit() || it == '.' || it == '%' }
        private fun isNumeral(word: String) = isNumber(word) || word.all { it in "IVX" }

        /** Letters that look alike become the same letter. */
        internal fun shape(text: String): String {
            val out = StringBuilder()
            for (c in SearchText.fold(text)) when (c) {
                '0', 'q' -> out.append('o')
                '1', 'i', '|', '!' -> out.append('l')
                '5', '$' -> out.append('s')
                '8' -> out.append('b')
                '2' -> out.append('z')
                '6' -> out.append('g')
                else -> if (c.isLetterOrDigit()) out.append(c)
            }
            return out.toString().replace("rn", "m").replace("vv", "w").replace("cl", "d")
        }

        private fun allowed(length: Int) = when {
            length < 5 -> 0
            length < 9 -> 1
            else -> 2
        }

        /** Edits between two words, or [limit] + 1 once it is clear there are more. */
        private fun distance(a: String, b: String, limit: Int): Int {
            if (kotlin.math.abs(a.length - b.length) > limit) return limit + 1
            var previous = IntArray(b.length + 1) { it }
            for (i in 1..a.length) {
                val row = IntArray(b.length + 1)
                row[0] = i
                var best = i
                for (j in 1..b.length) {
                    row[j] = minOf(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1)
                    best = minOf(best, row[j])
                }
                if (best > limit) return limit + 1
                previous = row
            }
            return previous[b.length]
        }
    }
}
