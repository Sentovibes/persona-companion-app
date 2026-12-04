package com.persona.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadStop
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.theme.*

private class RevivalSection(val title: String, val rows: List<Pair<String, String>>, val note: String? = null)

/** Announced facts only. Mirrors the Persona 4 Revival page in tools/build-pages.mjs, which links the sources. */
private val REVIVAL_SECTIONS = listOf(
    RevivalSection(
        "Release",
        listOf(
            "PS5, Xbox Series X|S, PC" to "February 18, 2027",
            "Xbox Game Pass" to "February 18, 2027",
            "Nintendo Switch 2" to "May 20, 2027",
            "Voices" to "English, Japanese",
            "Subtitles" to "15 languages"
        )
    ),
    RevivalSection(
        "New in battle",
        listOf(
            "Baton Pass" to "Hand your extra turn to a party member",
            "Send Flying" to "Knock a Shadow with an ailment into others to spread it",
            "Prime Time" to "A gauge for repeated attacks with no skill cost, ending in a finisher",
            "Field guard" to "Make a Shadow flinch on the field to start the battle first"
        )
    ),
    RevivalSection(
        "Story and sound",
        listOf(
            "Voice work" to "Re-recorded, with fully voiced events",
            "English cast" to "New",
            "Animated cutscenes" to "MAPPA",
            "New songs" to "Ryota Kozuka"
        )
    ),
    RevivalSection(
        "Editions in Japan",
        listOf(
            "Standard" to "¥9,900",
            "Digital Deluxe" to "¥11,880",
            "Digital Premium" to "¥13,640",
            "Limited Box" to "¥18,480"
        ),
        "Tax included. Other regions differ."
    ),
    RevivalSection(
        "Not confirmed yet",
        emptyList(),
        "The Persona list, fusion rules, Shadow weaknesses and classroom answers have not been published. " +
            "Golden may not match, so this app will not guess. The compendium is added once the game is out."
    )
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RevivalScreen(onBack: () -> Unit) {
    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Persona 4 Revival", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Column(modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp)) {
                    Text(
                        text = "February 18, 2027",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = Persona4Yellow
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Remake of Persona 4 Golden by Atlus",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextPrimary
                    )
                    Text(
                        text = "Announced facts only. Checked December 1, 2026",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
            }
            items(REVIVAL_SECTIONS) { section -> RevivalCard(section) }
        }
    }
}

@Composable
private fun RevivalCard(section: RevivalSection) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .dpadStop()
            .clip(RoundedCornerShape(8.dp))
            .background(SurfaceCard)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = section.title,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            modifier = Modifier.asHeading()
        )
        section.rows.forEach { (label, value) ->
            Column(modifier = Modifier.fillMaxWidth().readAsOne()) {
                Text(text = label, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                Text(text = value, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
        }
        section.note?.let {
            Text(text = it, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
        }
    }
}
