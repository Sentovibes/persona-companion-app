package com.persona.companion.ui.screens

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.gson.Gson
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.DailyPuzzle
import com.persona.companion.fusion.FusionCalculator
import com.persona.companion.fusion.FusionData
import com.persona.companion.models.FusionPuzzle
import com.persona.companion.models.Persona
import com.persona.companion.models.PuzzleAttempt
import com.persona.companion.ui.components.ProfileImage
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.LocalDate

private class PuzzleData(val gameId: String, val puzzle: FusionPuzzle?, val personas: Map<String, Persona>, val calculator: FusionCalculator?)

/** The daily fusion puzzle. docs/puzzle.js has the web version. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun PuzzleScreen(onOpenRecipes: (String, String, String) -> Unit, onBack: () -> Unit) {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    val games = remember { SeriesData.allSeries.flatMap { s -> s.games.map { s.id to it } } }
    var save by remember { mutableStateOf(prefs.getPuzzleSave()) }
    var gameId by rememberSaveable { mutableStateOf(save.lastGame?.takeIf { id -> games.any { it.second.id == id } } ?: "p5r") }
    val (seriesId, game) = games.first { it.second.id == gameId }
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona5Red
    val day = remember { DailyPuzzle.dayIndex(LocalDate.now()) }

    val data by produceState<PuzzleData?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            runCatching {
                val pool = DailyPuzzle.pool(gameId, JsonLoader.loadPersonas(context, game.dataPath))
                val puzzles = context.assets.open("data/puzzles/$gameId.json").bufferedReader()
                    .use { Gson().fromJson(it, Array<FusionPuzzle>::class.java) }.toList()
                PuzzleData(gameId, DailyPuzzle.pick(puzzles, day), pool.associateBy { it.name }, FusionCalculator(
                    chart = FusionData.loadChart(context, FusionData.chartPath(gameId)!!)!!,
                    allPersonas = pool,
                    specialFusions = FusionData.loadSpecials(context, FusionData.specialPath(gameId)!!),
                    isTriangular = FusionData.isTriangular(gameId),
                    gemChart = FusionData.gemPath(gameId)?.let { FusionData.loadGems(context, it) }
                ))
            }.getOrDefault(PuzzleData(gameId, null, emptyMap(), null))
        }
    }
    var asking by remember { mutableStateOf(false) }

    val attempt = save.games?.get(gameId)?.takeIf { it.day == day } ?: PuzzleAttempt(day)
    fun store(next: PuzzleAttempt) {
        save = save.copy(
            games = save.games.orEmpty() + (gameId to next),
            streak = if (next.done == DailyPuzzle.SOLVED) DailyPuzzle.streakAfter(save.streak, day) else save.streak,
            lastGame = gameId
        )
        prefs.setPuzzleSave(save)
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Daily fusion puzzle", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).verticalScroll(rememberScrollState()).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(Modifier.widthIn(max = 720.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    games.forEach { (series, g) ->
                        val solved = save.games?.get(g.id)?.let { it.day == day && it.done == DailyPuzzle.SOLVED } == true
                        val color = SeriesData.findSeries(series)?.color ?: accent
                        FilterChip(
                            selected = g.id == gameId,
                            onClick = {
                                gameId = g.id
                                save = save.copy(lastGame = g.id)
                                prefs.setPuzzleSave(save)
                            },
                            label = { Text(SHORT_TITLES[g.id] ?: g.title) },
                            leadingIcon = if (solved) { { Icon(Icons.Default.Star, contentDescription = "Solved", Modifier.size(16.dp), tint = AccentBrass) } } else null,
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = SurfaceCard, labelColor = TextSecondary,
                                selectedContainerColor = color.copy(alpha = 0.3f), selectedLabelColor = TextPrimary
                            )
                        )
                    }
                }

                val d = data?.takeIf { it.gameId == gameId }
                if (d == null) {
                    Box(Modifier.fillMaxWidth().padding(48.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = accent) }
                } else if (d.puzzle == null || d.calculator == null) {
                    Text("The puzzle could not load.", color = TextSecondary)
                } else {
                    PuzzleBody(
                        data = d, puzzle = d.puzzle, calculator = d.calculator, attempt = attempt, day = day,
                        streak = DailyPuzzle.liveStreak(save.streak, day), seriesId = seriesId, gameTitle = game.title, accent = accent,
                        onChange = ::store, onShowAnswer = { asking = true }, onOpenRecipes = { onOpenRecipes(seriesId, gameId, d.puzzle.target) }
                    )
                }
            }
        }
    }

    if (asking) {
        AlertDialog(
            onDismissRequest = { asking = false },
            containerColor = Surface,
            shape = RoundedCornerShape(8.dp),
            title = { Text("Show the answer?", color = TextPrimary) },
            text = { Text("This ends today's puzzle for this game.", color = TextSecondary) },
            confirmButton = { TextButton(onClick = { asking = false; store(attempt.copy(done = DailyPuzzle.SHOWN)) }) { Text("Show it", color = AccentBrass) } },
            dismissButton = { TextButton(onClick = { asking = false }) { Text("Keep trying", color = TextPrimary) } }
        )
    }
}

/** The target, the hand and what has been done so far. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PuzzleBody(
    data: PuzzleData, puzzle: FusionPuzzle, calculator: FusionCalculator, attempt: PuzzleAttempt, day: Int, streak: Int,
    seriesId: String, gameTitle: String, accent: Color,
    onChange: (PuzzleAttempt) -> Unit, onShowAnswer: () -> Unit, onOpenRecipes: () -> Unit
) {
    val context = LocalContext.current
    val gameId = data.gameId
    var picked by remember(gameId) { mutableStateOf<String?>(null) }
    var note by remember(gameId) { mutableStateOf("") }
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        val best = puzzle.steps.size
        val cards = DailyPuzzle.handAfter(puzzle.hand, attempt.moves)

        PuzzlePanel {
            PanelTitle("Fuse this Persona")
            PersonaLine(puzzle.target, data.personas[puzzle.target], gameId)
            val streakText = if (streak > 0 && attempt.done != DailyPuzzle.SOLVED) " Streak: $streak ${if (streak == 1) "day" else "days"}." else ""
            Hint("Puzzle ${day + 1}. It takes at least $best fusions.$streakText")
        }

        fun fuse(a: String, b: String): String? {
            val first = data.personas[a] ?: return null
            return calculator.fuse(listOf(first, data.personas[b] ?: return null))?.name
        }

        fun tap(name: String) {
            note = ""
            val a = picked
            if (a == null || a == name) {
                picked = if (a == name) null else name
                return
            }
            picked = null
            val made = fuse(a, name)
            if (made == null || made in cards) {
                note = if (made == null) "$a and $name can't be fused." else "$a and $name make $made, which you already have."
                return
            }
            val next = attempt.copy(tries = attempt.tries + 1, moves = attempt.moves + listOf(listOf(a, name, made)),
                done = if (made == puzzle.target) DailyPuzzle.SOLVED else "")
            note = "$a and $name made $made. Fusions used: ${next.tries}. Best possible: $best."
            onChange(next)
        }

        when (attempt.done) {
            DailyPuzzle.SOLVED -> PuzzlePanel(accent) {
                val stars = DailyPuzzle.stars(attempt.tries, best)
                Row(Modifier.clearAndSetSemantics { contentDescription = "$stars of 3 stars" }) {
                    repeat(3) { Icon(Icons.Default.Star, null, Modifier.size(36.dp), tint = if (it < stars) AccentBrass else HairlineStrong) }
                }
                PanelTitle("Solved in ${attempt.tries} fusions")
                Hint((if (attempt.tries == best) "That is the fewest possible." else "It can be done in $best.") +
                    " A new puzzle comes at midnight." + if (streak > 1) " You are on a $streak day streak." else "")
                Moves(attempt.moves)
                Button(
                    onClick = {
                        val send = Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_TEXT, DailyPuzzle.shareText(day, gameTitle, attempt.tries, best))
                        context.startActivity(Intent.createChooser(send, "Share result"))
                    },
                    shape = RoundedCornerShape(6.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = accent, contentColor = if (seriesId == "p4") Background else Color.White),
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp)
                ) { Text("Share result", fontWeight = FontWeight.SemiBold) }
                QuietButton("All recipes for ${puzzle.target}", Modifier.fillMaxWidth()) { onOpenRecipes() }
            }

            DailyPuzzle.SHOWN -> PuzzlePanel {
                PanelTitle("One way to do it in $best")
                Moves(puzzle.steps.map { (a, b) -> listOf(a, b, fuse(a, b).orEmpty()) })
                Hint("A new puzzle comes at midnight. The other games have their own today.")
            }

            else -> PuzzlePanel {
                PanelTitle("Your Personas")
                Hint("Tap two to fuse them. Both are used up, and the result joins your hand.")
                cards.forEach { name ->
                    val chosen = picked == name
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (chosen) accent.copy(alpha = 0.3f) else SurfaceRaised,
                        border = BorderStroke(1.dp, if (chosen) accent else HairlineStrong),
                        modifier = Modifier.fillMaxWidth().selectable(selected = chosen, role = Role.Button) { tap(name) }
                    ) {
                        Box(Modifier.padding(8.dp)) { PersonaLine(name, data.personas[name], gameId, tap = { tap(name) }) }
                    }
                }
                Text(
                    note.ifEmpty {
                        if (cards.size < 2) "${cards.first()} is all you have left. Undo and try another way."
                        else "Fusions used: ${attempt.tries}. Best possible: $best."
                    },
                    color = TextPrimary, fontSize = 13.sp, lineHeight = 18.sp, modifier = Modifier.announceChanges()
                )
                Moves(attempt.moves)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val started = attempt.moves.isNotEmpty()
                    QuietButton("Undo", enabled = started) { picked = null; note = ""; onChange(attempt.copy(moves = attempt.moves.dropLast(1))) }
                    QuietButton("Start over", enabled = started) { picked = null; note = ""; onChange(attempt.copy(moves = emptyList())) }
                    QuietButton("Show the answer") { onShowAnswer() }
                }
                Hint("Undone fusions still count.")
            }
        }
    }
}

private val SHORT_TITLES = mapOf("p3fes" to "P3 FES", "p3p" to "P3P", "p3r" to "P3R", "p4" to "P4", "p4g" to "P4G", "p5" to "P5", "p5r" to "P5R")

@Composable
private fun PuzzlePanel(border: Color = Hairline, content: @Composable ColumnScope.() -> Unit) {
    Surface(shape = RoundedCornerShape(8.dp), color = SurfaceCard, border = BorderStroke(1.dp, border), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
    }
}

@Composable
private fun PanelTitle(text: String) =
    Text(text, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())

@Composable
private fun Hint(text: String) = Text(text, color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp)

@Composable
private fun Moves(moves: List<List<String>>) {
    moves.forEachIndexed { i, (a, b, made) -> Text("${i + 1}. $a + $b = $made", color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp) }
}

@Composable
private fun PersonaLine(name: String, persona: Persona?, gameId: String, tap: (() -> Unit)? = null) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        ProfileImage(name = name, isEnemy = false, size = 52, gameId = gameId, onClick = tap,
            modifier = if (tap != null) Modifier.clearAndSetSemantics { } else Modifier)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(name, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text("${persona?.arcana.orEmpty()}, Lv ${persona?.level ?: 0}", color = TextSecondary, fontSize = 13.sp)
        }
    }
}

@Composable
private fun QuietButton(label: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(onClick = onClick, enabled = enabled, shape = RoundedCornerShape(6.dp), border = BorderStroke(1.dp, HairlineStrong),
        modifier = modifier.heightIn(min = 48.dp)) {
        Text(label, color = if (enabled) TextPrimary else TextDisabled, fontSize = 13.sp)
    }
}
