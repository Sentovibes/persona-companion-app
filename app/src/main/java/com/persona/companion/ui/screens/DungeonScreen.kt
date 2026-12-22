package com.persona.companion.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.SeriesData
import com.persona.companion.models.Dungeon
import com.persona.companion.models.Enemy
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.components.rememberSpoilerRevealer
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DungeonGuide
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Routes, puzzle answers, treasure and enemies for each dungeon. docs/dungeons.js has the web version. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DungeonScreen(seriesId: String, gameId: String, onEnemyClick: (Enemy) -> Unit, onBack: () -> Unit) {
    val context = LocalContext.current
    val game = remember(gameId) { SeriesData.findGame(seriesId, gameId) }
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona3Blue
    val guard = rememberSpoilerGuard()
    val reveal = rememberSpoilerRevealer()
    val content by produceState<Pair<List<Dungeon>, List<Enemy>>?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            val showAigis = AppPreferences(context).getSettings().showEpisodeAigis
            JsonLoader.loadDungeons(context, gameId).filter { it.aigis != true || showAigis } to
                game?.enemyPath?.let { JsonLoader.loadEnemies(context, it) }.orEmpty()
        }
    }
    var openName by rememberSaveable(gameId) { mutableStateOf<String?>(null) }
    val dungeons = content?.first.orEmpty()
    val open = dungeons.find { it.name == openName && !guard.hidesDungeon(gameId, it) }
    BackHandler(enabled = open != null) { openName = null }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(open?.name ?: "Dungeons", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                        Text(game?.title.orEmpty(), color = TextSecondary, fontSize = 12.sp)
                    }
                },
                navigationIcon = {
                    IconButton(onClick = { if (open != null) openName = null else onBack() }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.TopCenter) {
            when {
                content == null -> CircularProgressIndicator(color = accent, modifier = Modifier.padding(48.dp))
                open != null -> DungeonDetail(open, gameId, content?.second.orEmpty(), accent, guard, reveal, onEnemyClick)
                else -> LazyColumn(
                    modifier = Modifier.widthIn(max = 720.dp).fillMaxSize(),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    val row: @Composable (Dungeon) -> Unit = { d ->
                        val hidden = guard.hidesDungeon(gameId, d)
                        val status = DungeonGuide.status(d, guard.currentDays[gameId])
                        Panel(if (!hidden && status.startsWith("Open now")) accent else Hairline, onClick = {
                            if (hidden) reveal(SpoilerGuard.dungeonKey(gameId, d.name))
                            openName = d.name
                        }) {
                            Text(if (hidden) "Hidden dungeon" else d.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                            Small(if (hidden) "It comes later in the story. Tap to reveal it." else DungeonGuide.facts(d).ifEmpty { d.floors.orEmpty() })
                            if (!hidden && status.isNotEmpty()) Text(status, color = AccentBrass, fontSize = 13.sp)
                        }
                    }
                    items(dungeons.filter { it.aigis != true && it.answer != true }, key = { it.name }) { row(it) }
                    group("Episode Aigis", dungeons.filter { it.aigis == true }, row)
                    group("The Answer", dungeons.filter { it.answer == true }, row)
                }
            }
        }
    }
}

private fun LazyListScope.group(title: String, list: List<Dungeon>, row: @Composable (Dungeon) -> Unit) {
    if (list.isEmpty()) return
    item(key = "group|$title") { Heading(title) }
    items(list, key = { "$title|${it.name}" }) { row(it) }
}

@Composable
private fun DungeonDetail(
    d: Dungeon, gameId: String, enemies: List<Enemy>, accent: Color,
    guard: SpoilerGuard, reveal: (String) -> Unit, onEnemyClick: (Enemy) -> Unit
) {
    val foes = remember(d, enemies) { DungeonGuide.foes(d, enemies) }
    val best = remember(foes) { DungeonGuide.bestElements(gameId, foes.shadows) }
    val isP3 = gameId.startsWith("p3")
    var showShadows by rememberSaveable(d.name) { mutableStateOf(false) }
    val foeRow: @Composable (Enemy) -> Unit = { e ->
        val hidden = (e.isBoss || e.isMiniBoss) && guard.hidesBoss(gameId, e.name)
        val weak = DungeonGuide.weaknesses(gameId, e)
        Column(
            Modifier.fillMaxWidth().clickable(role = Role.Button) {
                if (hidden) reveal(SpoilerGuard.bossKey(gameId, e.name)) else onEnemyClick(e)
            }.padding(vertical = 8.dp)
        ) {
            Text(if (hidden) "Hidden boss" else e.name, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Small(if (hidden) "Tap to reveal" else "Lv ${e.level}. " + if (weak.isEmpty()) "No weakness" else "Weak to ${weak.joinToString(", ")}")
        }
    }
    LazyColumn(
        modifier = Modifier.widthIn(max = 720.dp).fillMaxSize(),
        state = rememberLazyListState(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "top") {
            Panel(accent) {
                Small(listOf(DungeonGuide.facts(d), DungeonGuide.status(d, guard.currentDays[gameId])).filter { it.isNotEmpty() }.joinToString(". "))
                d.floors?.let { Small(it) }
                d.summary?.let { Body(it) }
                if (best.isNotEmpty()) Body("Best elements: " + DungeonGuide.bestText(best, foes.shadows.size))
            }
        }
        if (!d.steps.isNullOrEmpty()) {
            item(key = "route") { Heading("Route") }
            items(d.steps.size, key = { "step|$it" }) { i ->
                Panel { Strong("${i + 1}. ${d.steps[i].title}"); Body(d.steps[i].text) }
            }
        }
        if (!d.puzzles.isNullOrEmpty()) {
            item(key = "puzzles") { Heading("Puzzle answers") }
            items(d.puzzles.size, key = { "puzzle|$it" }) { i ->
                var shown by rememberSaveable(d.name, i) { mutableStateOf(false) }
                Panel(onClick = { shown = !shown }, expanded = shown) {
                    ExpandRow(d.puzzles[i].where, shown)
                    if (shown) Body(d.puzzles[i].answer)
                }
            }
        }
        section("Bosses", foes.bosses) { list -> list.forEach { foeRow(it) } }
        section(if (isP3) "Gatekeepers and strong enemies" else "Mini-bosses", foes.minis) { list -> list.forEach { foeRow(it) } }
        section(if (isP3) "Teleporters and rest points" else "Safe rooms and save points", d.safeRooms) { list -> list.forEach { Body(it) } }
        section("Worth picking up", d.treasure) { list ->
            list.forEach { t -> Column { Strong(t.what); Body(t.where); t.note?.let { Small(it) } } }
        }
        section("Will Seeds", d.seeds) { list -> list.forEach { s -> Column { Strong(s.color); Body(s.where) } } }
        section("Tips", d.tips) { list -> list.forEach { Body(it) } }
        if (foes.shadows.isNotEmpty()) item(key = "shadows") {
            Panel(onClick = { showShadows = !showShadows }, expanded = showShadows) {
                ExpandRow("Enemies here (${foes.shadows.size})", showShadows)
                if (showShadows) foes.shadows.forEach { foeRow(it) }
            }
        }
    }
}

private fun <T> LazyListScope.section(title: String, list: List<T>?, content: @Composable ColumnScope.(List<T>) -> Unit) {
    if (list.isNullOrEmpty()) return
    item(key = "section|$title") {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Heading(title)
            Panel { content(list) }
        }
    }
}

@Composable
private fun Panel(border: Color = Hairline, onClick: (() -> Unit)? = null, expanded: Boolean? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(8.dp)
    val body: @Composable () -> Unit = { Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content) }
    if (onClick == null) Surface(shape = shape, color = SurfaceCard, border = BorderStroke(1.dp, border), modifier = Modifier.fillMaxWidth(), content = body)
    else Surface(
        onClick = onClick, shape = shape, color = SurfaceCard, border = BorderStroke(1.dp, border),
        modifier = Modifier.fillMaxWidth().semantics { if (expanded != null) stateDescription = if (expanded) "Expanded" else "Collapsed" },
        content = body
    )
}

@Composable
private fun ExpandRow(title: String, open: Boolean) = Row(verticalAlignment = Alignment.CenterVertically) {
    Text(title, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
    Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
}

@Composable
private fun Heading(text: String) = Text(text, color = TextPrimary, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp).asHeading())

@Composable
private fun Strong(text: String) = Text(text, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

@Composable
private fun Body(text: String) = Text(text, color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp)

@Composable
private fun Small(text: String) = Text(text, color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp)
