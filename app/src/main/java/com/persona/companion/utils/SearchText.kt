package com.persona.companion.utils

import java.text.Normalizer

/**
 * One search rule for every list, the same as textMatch() on the website: accents, curly quotes, spaces and
 * hyphens in the name don't matter ("jack o", "queens"), and several words match in any order,
 * each at the start of a word.
 */
object SearchText {
    private val MARKS = Regex("[\\u0300-\\u036f]")
    private val NOT_WORD = Regex("[^\\p{L}\\p{N}]+")

    fun fold(text: String?): String {
        if (text.isNullOrEmpty()) return ""
        val plain = if (text.all { it.code < 128 }) text else
            Normalizer.normalize(text, Normalizer.Form.NFD).replace(MARKS, "")
                .replace('\u2018', '\'').replace('\u2019', '\'').replace('\u201c', '"').replace('\u201d', '"')
        return plain.lowercase()
    }

    /** Letters and digits only. */
    fun flat(text: String?): String = fold(text).filter { it.isLetterOrDigit() }

    /** Folded text as words with one space between them; "queen's" stays one word. */
    private fun plainWords(folded: String) = folded.replace("'", "").replace(NOT_WORD, " ")

    /** Whether [query] finds an entry called [name] whose other searchable text is [others]. */
    fun matches(query: String, name: String?, vararg others: String?): Boolean = Query(query).finds(name, *others)

    /** A query prepared once for a whole list. */
    class Query(raw: String) {
        val text = fold(raw).trim()
        private val flat = flat(text)
        private val words = plainWords(text).split(' ').filter { it.isNotEmpty() }

        fun finds(name: String?, vararg others: String?): Boolean {
            if (text.isEmpty()) return true
            val folded = fold(name)
            if (folded.contains(text) || others.any { fold(it).contains(text) }) return true
            if (flat.length > 2 && flat(folded).contains(flat)) return true
            if (words.size < 2) return false
            val all = " " + plainWords(folded + "\n" + others.joinToString("\n") { fold(it) })
            return words.all { " $it" in all }
        }
    }
}
