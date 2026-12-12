package com.persona.companion.data

import com.persona.companion.data.database.legacyRequestName
import org.junit.Assert.assertEquals
import org.junit.Test

class LegacyRequestNameTest {
    @Test
    fun oldNamesMatchCleanedNames() {
        assertEquals("Fusion Series #1: Emperor, Oberon", legacyRequestName("Fusion Series #1: 04.0Emperor, Oberon"))
        assertEquals("Beware the Clingy Ex-boyfriend", legacyRequestName("Beware the Clingy Ex-boyfriend*"))
        assertEquals("Retrieve 3 Snake Scale.", legacyRequestName("Retrieve 3 Snake Scale. sic"))
        assertEquals("Retrieve 3 Snake Scale.", legacyRequestName("Retrieve 3 Snake Scale."))
        assertEquals("A Classic Request", legacyRequestName("A Classic Request"))
    }
}
