package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.persona.companion.ui.theme.*

/** One change. [series] tints the stripe beside it (null for changes that apply to every game). */
private data class Change(val text: String, val series: Color? = null)

private data class ChangeGroup(val heading: String, val changes: List<Change>)

// Written for people who play the games: say what changed and where to find it.
private val changes = listOf(
    ChangeGroup(
        "New in this update",
        listOf(
            Change("A glass look: see-through bars and cards in each game's color, and a lens on the tabs that you can hold and drag. Settings, Look has three strengths, and Normal if you prefer everything solid."),
            Change("Your stats: save your Charm, Courage, Guts and the rest at the top of the Social Links or Confidants list. Every link then shows what it still needs and what you have."),
            Change("Pick an ending to aim for: Today shows the link ranks it needs, the date for each one, and the choices to make on the day. The Route planner works towards it too. Open Today, then Customize Today."),
            Change("Customize Today: switch off the parts you don't use, and put the links or romance you want first."),
            Change("New Game+ asks whether to carry over your stats and registered Personas, and from which playthrough. Add can start a New Game+ too, so your old save stays."),
            Change("Help & questions: 29 answers at the top of Settings, including how to raise every stat in each game."),
            Change("Fusion shopping list: pick up to 8 Personas and get one plan of what to get, buy and fuse, in order, with the cost. Tick steps off as you go. Open a game, Personas & Fusion, then Fusion and the List tab. The fusion tree is there too: tap a Persona on your list."),
            Change("Pictures of every Confidant and Social Link, in the list, on their page and on Today."),
            Change("Bigger pictures: a Persona's full artwork on its page, a large picture for enemies and bosses, and the level on the corner of each picture in lists."),
            Change("Cloud Sync: un-ticking something on one device now un-ticks it on the others. Every device needs this version.")
        )
    ),
    ChangeGroup(
        "Better and fixed",
        listOf(
            Change("Who is around in summer break, on holidays and late in the year is corrected, so Today and the Route planner send you to people who are really there."),
            Change("The original Persona 5 no longer plans hangouts with Akechi, which are only in Royal. Stat requirements for Haru, Dojima and Nozomi are corrected."),
            Change("Search forgives accents, punctuation and word order. It also finds class answers, boss guides and dungeons, and opens the exact entry."),
            Change("Requests can hide what is done, and a quest you tick in its guide is ticked in the checklist too."),
            Change("The Route planner moved into the Calendar, and the daily fusion puzzle is gone."),
            Change("The original Persona 5 has its own negotiation list, and 19 Royal shadows have the right personality.", Persona5Red),
            Change("Personas in Persona 4 no longer show a Light and Dark resistance they don't have.", Persona4Yellow)
        )
    ),
    ChangeGroup(
        "From 9.5.0: guides and recap card",
        listOf(
            Change("Dungeon guides: a walkthrough to tick off for every Palace, TV dungeon and Tartarus block, with puzzles, fights and treasure in each area, and who to bring. Open a game, Battle, then Dungeons in the bottom bar."),
            Change("Recap card: a picture of your playthrough to share. Open a game, Playthroughs, then Recap card.")
        )
    ),
    ChangeGroup(
        "New planners",
        listOf(
            Change("Calendar: every month of the game on one screen, with filters for deadlines, exams, unlocks and story days, and how many free days you have left. Open a game, Today & Links, then Calendar in the bottom bar."),
            Change("Route planner: who to see on each day you have left, worked out from your own ranks. Open Calendar, then the Route tab."),
            Change("Build planner: plan a Persona's 8 skills for damage, healing or support at your level, and see where each skill comes from. Open any Persona and tap Plan a build."),
            Change("Boss team plan: for any boss, your best Personas for the fight and what to fuse next. Open a boss in Battle, Bosses."),
            Change("Party guide: each teammate's Personas, weaknesses, builds and ways to make them stronger. Pick any boss to see who to bring and the 8 skills each teammate has by then. Open a game, Personas & Fusion, then Party."),
            Change("Episode Aigis trades: in Persona 3 Reload with Episode Aigis on, Items shows the Mayoido Antiques trades confirmed for that story so far.")
        )
    ),
    ChangeGroup(
        "Day guide",
        listOf(
            Change("Almost every day now has its own advice instead of a generic line: class answers, who to see, rainy-day options and deadlines."),
            Change("Daytime and evening are now separate. A story scene by day no longer hides who you can see that evening, and Today says which half is free."),
            Change("Links you can't start yet no longer show up on Today.")
        )
    ),
    ChangeGroup(
        "Getting around",
        listOf(
            Change("Each game now opens on five sections instead of eleven buttons. A bar at the bottom moves between the pages inside a section, and Back takes you to the game menu."),
            Change("Quest guides sit with the request checklist under Requests & Quests."),
            Change("No Spoilers Mode: anything you tap to reveal now stays revealed. Settings has a button to hide them again. Dungeon bosses unlock when the dungeon opens.")
        )
    ),
    ChangeGroup(
        "Cloud Sync",
        listOf(
            Change("Back up your progress and continue on the website. It stays off until you turn it on in Settings, and you can delete your cloud copy there at any time.")
        )
    ),
    ChangeGroup(
        "Persona 5",
        listOf(
            Change("Answers for the Thursday quiz show on the Leblanc TV, under Today & Links, Class & Quiz.", Persona5Red),
            Change("Confidant ranks show what the Twins ask for and how to fuse it. Original Persona 5 now has its own requests instead of Royal's.", Persona5Red)
        )
    ),
    ChangeGroup(
        "Fixes",
        listOf(
            Change("Search no longer crashes when several enemies share a name, and lists keep your search when you go back."),
            Change("Negotiation cards, fusion resistances and Shuffle Time tips are right for each game."),
            Change("Margaret's requests in Persona 4 had fusions that could not work. They are corrected.", Persona4Yellow),
            Change("Boss guides were rechecked, with over 300 corrections and 87 missing fights added."),
            Change("Skills, enemies, link rewards, skill cards, negotiation, Shuffle Time, requests and teammates were checked against game data in every game, with hundreds of fixes.")
        )
    )
)

@Composable
fun WhatsNewDialog(
    versionName: String,
    @Suppress("UNUSED_PARAMETER") versionCode: Int,
    onDismiss: () -> Unit
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.92f)
                .heightIn(max = 640.dp),
            shape = RoundedCornerShape(12.dp),
            color = SurfaceCard,
            border = BorderStroke(1.dp, HairlineStrong)
        ) {
            Column(Modifier.padding(start = 20.dp, end = 20.dp, top = 20.dp, bottom = 8.dp)) {
                Text(
                    text = "Version $versionName",
                    style = MaterialTheme.typography.labelLarge,
                    color = AccentBrass,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "What changed",
                    style = MaterialTheme.typography.titleLarge,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )

                Column(
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .padding(top = 8.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    changes.forEach { group ->
                        GroupHeading(group.heading)
                        group.changes.forEach { ChangeRow(it) }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth().padding(top = 4.dp),
                    horizontalArrangement = Arrangement.End
                ) {
                    TextButton(onClick = onDismiss) {
                        Text(
                            "Got it",
                            style = MaterialTheme.typography.labelLarge,
                            color = AccentBrass,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}

/** Same shape as the arcana headings in the compendium: name, then a brass ledger line. */
@Composable
private fun GroupHeading(text: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 16.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = text,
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

@Composable
private fun ChangeRow(change: Change) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = 10.dp)
            .height(IntrinsicSize.Min)
    ) {
        Box(
            Modifier
                .width(3.dp)
                .fillMaxHeight()
                .background(change.series ?: HairlineStrong, RoundedCornerShape(2.dp))
        )
        Spacer(Modifier.width(12.dp))
        Text(
            text = change.text,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary
        )
    }
}
