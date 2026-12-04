package com.persona.companion.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.persona.companion.ui.theme.AccentBrass
import com.persona.companion.ui.theme.TextPrimary

// Same mapping as ROMAN in tools/build-pages.mjs. Other arcana have no numeral.
private val arcanaNumerals = mapOf(
    "Fool" to "0",
    "Magician" to "I",
    "Priestess" to "II",
    "Empress" to "III",
    "Emperor" to "IV",
    "Hierophant" to "V",
    "Lovers" to "VI",
    "Chariot" to "VII",
    "Justice" to "VIII",
    "Hermit" to "IX",
    "Fortune" to "X",
    "Strength" to "XI",
    "Hanged" to "XII",
    "Death" to "XIII",
    "Temperance" to "XIV",
    "Devil" to "XV",
    "Tower" to "XVI",
    "Star" to "XVII",
    "Moon" to "XVIII",
    "Sun" to "XIX",
    "Judgement" to "XX"
)

/** Heading of an arcana group: its numeral, its name and a brass ledger line. */
@Composable
fun ArcanaHeading(arcana: String, modifier: Modifier = Modifier) {
    val numeral = arcanaNumerals[arcana.removeSuffix(" Man")]
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(top = 8.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (numeral != null) {
            Text(
                text = numeral,
                style = MaterialTheme.typography.labelLarge,
                color = AccentBrass,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.notSpoken().widthIn(min = 24.dp)
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text = arcana,
            style = MaterialTheme.typography.labelLarge,
            color = TextPrimary,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.asHeading()
        )
        Spacer(Modifier.width(12.dp))
        Box(
            Modifier
                .weight(1f)
                .height(1.dp)
                .background(AccentBrass.copy(alpha = 0.45f))
        )
    }
}
