package com.persona.companion.utils

import org.junit.Assert.assertEquals
import org.junit.Test

/** The same cases as "list searches" in tests/web.test.mjs. */
class SearchTextTest {
    @Test
    fun `names match without their punctuation, accents or word order`() {
        listOf(
            Triple("queens", "Queen's Necklace", true),
            Triple("jack o", "Jack-o'-Lantern", true),
            Triple("jackfrost", "Jack Frost", true),
            Triple("cu chulainn", "Cú Chulainn", true),
            Triple("queen\u2019s", "Queen's Necklace", true),
            Triple("frost black", "Black Frost", true),
            Triple("  Agi ", "Agidyne", true),
            Triple("", "Agidyne", true),
            Triple("frost fire", "Black Frost", false),
            Triple("t o", "Black Frost", false)
        ).forEach { (query, name, expected) ->
            assertEquals("$query / $name", expected, SearchText.matches(query, name))
        }
        assertEquals(true, SearchText.matches("agi magician", "Agidyne", "Magician"))
        assertEquals(false, SearchText.matches("theart", "Agi", "the arts"))
    }
}
