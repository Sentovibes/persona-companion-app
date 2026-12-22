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
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.AppPreferences
import com.persona.companion.data.EpisodeMode
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.PartyPlanner
import com.persona.companion.fusion.SkillRouteRanker
import com.persona.companion.models.BossGuideItem
import com.persona.companion.models.Dungeon
import com.persona.companion.models.DungeonLoot
import com.persona.companion.models.DungeonStep
import com.persona.companion.models.Enemy
import com.persona.companion.models.TeammateGuide
import com.persona.companion.ui.components.TeamPlan
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.components.rememberSpoilerRevealer
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DungeonGuide
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.SpoilerGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private class DungeonContent(
    val dungeons: List<Dungeon>,
    val enemies: List<Enemy>,
    val skillElements: Map<String, String>,
    val teammates: TeammateGuide?
)

/** A walkthrough to tick off for each dungeon. docs/dungeons.js has the web version. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DungeonScreen(
    seriesId: String, gameId: String, initialDungeon: String? = null,
    onEnemyClick: (Enemy) -> Unit, onPersonaClick: (String) -> Unit, onBack: () -> Unit
) {
    val context = LocalContext.current
    val game = remember(gameId) { SeriesData.findGame(seriesId, gameId) }
    val accent = SeriesData.findSeries(seriesId)?.color ?: Persona3Blue
    val guard = rememberSpoilerGuard()
    val reveal = rememberSpoilerRevealer()
    val content by produceState<DungeonContent?>(null, gameId) {
        value = withContext(Dispatchers.IO) {
            val showAigis = AppPreferences(context).getSettings().showEpisodeAigis
            DungeonContent(
                dungeons = JsonLoader.loadDungeons(context, gameId).filter { it.aigis != true || showAigis },
                enemies = game?.enemyPath?.let { JsonLoader.loadEnemies(context, it) }.orEmpty(),
                skillElements = game?.skillPath?.let { path ->
                    runCatching { SkillRouteRanker.parseSkillInfo(context.assets.open(path).bufferedReader().use { it.readText() }) }.getOrNull()
                }.orEmpty().mapValues { it.value.element },
                teammates = JsonLoader.loadTeammates(context)[gameId]
            )
        }
    }
    val prefs = rememberUserPrefs()
    val ticks by prefs.dungeonStepsFlow.collectAsState(initial = prefs.getDungeonSteps())
    var openName by rememberSaveable(gameId) { mutableStateOf(initialDungeon) }
    // A guide opened from another screen goes back there, not to the list
    val close = { if (openName == initialDungeon) onBack() else openName = null }
    val dungeons = content?.dungeons.orEmpty()
    val open = dungeons.find { it.name == openName && !guard.hidesDungeon(gameId, it) }
    BackHandler(enabled = open != null && openName != initialDungeon) { openName = null }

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
                    IconButton(onClick = { if (open != null) close() else onBack() }) {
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
                open != null -> DungeonDetail(open, seriesId, gameId, content!!, accent, guard, reveal, onEnemyClick, onPersonaClick)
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
                            val done = d.steps.orEmpty().count { DungeonGuide.stepKey(gameId, d, it) in ticks }
                            val line = listOfNotNull(status.ifEmpty { null }, if (done > 0) "$done of ${d.steps.orEmpty().size} areas done" else null).joinToString(". ")
                            if (!hidden && line.isNotEmpty()) Text(line, color = AccentBrass, fontSize = 13.sp)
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
    d: Dungeon, seriesId: String, gameId: String, content: DungeonContent, accent: Color,
    guard: SpoilerGuard, reveal: (String) -> Unit, onEnemyClick: (Enemy) -> Unit, onPersonaClick: (String) -> Unit
) {
    val prefs = rememberUserPrefs()
    val ticks by prefs.dungeonStepsFlow.collectAsState(initial = prefs.getDungeonSteps())
    val steps = d.steps.orEmpty()
    val keys = remember(d) { steps.map { DungeonGuide.stepKey(gameId, d, it) } }
    val done = keys.map { it in ticks }

    val foes = remember(d, content) { DungeonGuide.foes(d, content.enemies) }
    val best = remember(foes) { DungeonGuide.bestElements(gameId, foes.shadows) }
    val attacks = remember(foes) { DungeonGuide.attackElements(gameId, foes.shadows, content.skillElements) }
    val here = remember(foes) { (foes.bosses + foes.minis + foes.shadows).toSet() }
    val others = remember(foes) {
        val inSteps = steps.flatMap { s -> s.fights.orEmpty().map { it.enemy } }.toSet()
        (foes.bosses + foes.minis).filter { it.name !in inSteps }
    }
    val loot = remember(d) { DungeonGuide.allLoot(d) }

    // The first area that is not done starts open
    var openSteps by rememberSaveable(d.name) { mutableStateOf(listOfNotNull(done.indexOf(false).takeIf { it >= 0 })) }
    var showTeam by rememberSaveable(d.name) { mutableStateOf(false) }
    var showLoot by rememberSaveable(d.name) { mutableStateOf(false) }
    var showShadows by rememberSaveable(d.name) { mutableStateOf(false) }
    var clearing by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    fun tick(i: Int) {
        val now = !done[i]
        prefs.setDungeonSteps(listOf(keys[i]), now)
        if (!now) return
        val next = steps.indices.firstOrNull { it > i && !done[it] }
        openSteps = (openSteps - i + listOfNotNull(next)).distinct()
        if (next != null) scope.launch { listState.animateScrollToItem(ITEMS_BEFORE_STEPS + next) }
    }

    val foeRow: @Composable (Enemy, String?) -> Unit = { e, tip ->
        val hidden = (e.isBoss || e.isMiniBoss) && guard.hidesBoss(gameId, e.name)
        Surface(
            onClick = { if (hidden) reveal(SpoilerGuard.bossKey(gameId, e.name)) else onEnemyClick(e) },
            shape = RoundedCornerShape(6.dp), color = SurfaceRaised, modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Strong(if (hidden) "Hidden boss" else e.name)
                Small(if (hidden) "Tap to reveal" else foeFacts(gameId, e))
                if (tip != null && !hidden) Body(tip)
            }
        }
    }

    if (clearing) AlertDialog(
        onDismissRequest = { clearing = false },
        containerColor = SurfaceCard,
        title = { Text("Start over?", color = TextPrimary) },
        text = { Text("This clears every tick in ${d.name}.", color = TextSecondary) },
        confirmButton = {
            TextButton(onClick = {
                prefs.setDungeonSteps(keys, false)
                openSteps = listOf(0)
                clearing = false
            }) { Text("Clear ticks", color = accent.readable()) }
        },
        dismissButton = { TextButton(onClick = { clearing = false }) { Text("Cancel", color = TextPrimary) } }
    )

    LazyColumn(
        modifier = Modifier.widthIn(max = 720.dp).fillMaxSize(),
        state = listState,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "top") {
            Panel(accent) {
                Small(listOf(DungeonGuide.facts(d), DungeonGuide.status(d, guard.currentDays[gameId])).filter { it.isNotEmpty() }.joinToString(". "))
                d.floors?.let { Small(it) }
                d.summary?.let { Body(it) }
                val count = done.count { it }
                LinearProgressIndicator(
                    progress = { if (steps.isEmpty()) 0f else count / steps.size.toFloat() },
                    color = accent, trackColor = SurfaceRaised, modifier = Modifier.fillMaxWidth().clearAndSetSemantics { }
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("$count of ${steps.size} areas done", color = TextSecondary, fontSize = 13.sp, modifier = Modifier.weight(1f))
                    if (count > 0) TextButton(onClick = { clearing = true }) { Text("Start over", color = AccentBrass, fontSize = 13.sp) }
                }
            }
        }
        item(key = "prep") {
            Panel {
                Heading("Before you go", first = true)
                d.plan?.let { Fact("Plan", it) }
                d.levelMin?.let { Fact("Level", levelText(d, prefs.getSkillPlannerLevel(EpisodeMode.levelKey(gameId)))) }
                if (best.isNotEmpty()) Fact("Best elements", DungeonGuide.bestText(best, foes.shadows.size))
                if (attacks.isNotEmpty()) Fact("They attack with", attacks.joinToString(", "))
                d.bring?.takeIf { it.isNotEmpty() }?.let { list ->
                    Fact("Bring", "")
                    list.forEach { Bullet(it) }
                }
                // Episode Aigis and The Answer have their own party and compendium
                if (d.aigis != true && d.answer != true && best.isNotEmpty()) {
                    OutlinedButton(onClick = { showTeam = !showTeam }, shape = RoundedCornerShape(6.dp), border = BorderStroke(1.dp, HairlineStrong)) {
                        Text(if (showTeam) "Hide team" else "Who to bring", color = TextPrimary)
                    }
                    if (showTeam) {
                        val day = DungeonGuide.planDay(d, guard.currentDays[gameId])
                        TeamPlan(
                            seriesId = seriesId, gameId = gameId, title = "Your team for this dungeon",
                            target = "this dungeon", targetName = d.name, targetLevel = DungeonGuide.middleLevel(d),
                            fightKey = d.name to day, fightOf = { DungeonGuide.fight(best, attacks) },
                            accentColor = accent, onPersonaClick = onPersonaClick,
                            teammatesAt = { level, fight, skillElements ->
                                val members = content.teammates?.members.orEmpty().filterNot { guard.hidesTeammate(gameId, it) }
                                val place = BossGuideItem(d.name, level, "", "", "", "", "", "", date = day)
                                val plan = PartyPlanner.plan(gameId, content.teammates?.copy(members = members), place, fight, skillElements, level, emptyList())
                                plan.bring.mapNotNull { name -> plan.members.find { it.name == name } }.map { DungeonGuide.mateText(it) }
                            }
                        )
                    }
                }
            }
        }
        item(key = "walk") {
            Row(verticalAlignment = Alignment.Bottom) {
                Box(Modifier.weight(1f)) { Heading("Walkthrough") }
                val all = openSteps.size == steps.size
                TextButton(onClick = { openSteps = if (all) emptyList() else steps.indices.toList() }) {
                    Text(if (all) "Close all" else "Open all", color = AccentBrass, fontSize = 13.sp)
                }
            }
        }
        items(steps.size, key = { "step|$it" }) { i ->
            StepPanel(
                step = steps[i], done = done[i], open = i in openSteps, last = i == steps.lastIndex, accent = accent,
                fights = remember(steps[i], content) {
                    steps[i].fights.orEmpty().mapNotNull { f ->
                        val known = content.enemies.filter { it.name == f.enemy }
                        (known.find { it in here } ?: known.firstOrNull())?.let { it to f.tip }
                    }
                },
                shadows = remember(steps[i], foes) { DungeonGuide.stepShadows(d, steps[i], foes.shadows) },
                gameId = gameId, foeRow = foeRow,
                onOpen = { openSteps = if (i in openSteps) openSteps - i else openSteps + i },
                onTick = { tick(i) }
            )
        }
        section("Found anywhere here", d.loot) { list -> list.forEach { LootRow(it, null) } }
        section("Other strong enemies", others) { list -> list.forEach { foeRow(it, null) } }
        section("Tips", d.tips) { list -> list.forEach { Bullet(it) } }
        if (loot.size > d.loot.orEmpty().size) item(key = "loot") {
            Panel(onClick = { showLoot = !showLoot }, expanded = showLoot) {
                ExpandRow("Everything to pick up (${loot.size})", showLoot)
                if (showLoot) loot.forEach { (x, area) -> LootRow(x, area) }
            }
        }
        if (foes.shadows.isNotEmpty()) item(key = "shadows") {
            Panel(onClick = { showShadows = !showShadows }, expanded = showShadows) {
                ExpandRow("Enemies here (${foes.shadows.size})", showShadows)
                if (showShadows) foes.shadows.forEach { foeRow(it, null) }
            }
        }
    }
}

/** The items above the first area: the summary, "Before you go" and the heading. */
private const val ITEMS_BEFORE_STEPS = 3

private fun levelText(d: Dungeon, level: Int): String = "${d.levelMin} to ${d.levelMax}." + when {
    level <= 0 -> ""
    level < (d.levelMin ?: 0) -> " You are $level, so level up or fuse first."
    else -> " You are $level, that is enough to start."
}

private fun foeFacts(gameId: String, e: Enemy): String {
    val persona = e.persona_name?.takeIf { it.isNotBlank() && it != e.name }?.let { "Persona: $it. " }.orEmpty()
    val only = if ("(Rain)" in e.area) " Only when it rains." else if ("(Rare)" in e.area) " Rare." else ""
    return "${persona}Lv ${e.level}. ${DungeonGuide.weakText(gameId, e)}.$only"
}

@Composable
private fun StepPanel(
    step: DungeonStep, done: Boolean, open: Boolean, last: Boolean, accent: Color,
    fights: List<Pair<Enemy, String?>>, shadows: List<Enemy>, gameId: String,
    foeRow: @Composable (Enemy, String?) -> Unit, onOpen: () -> Unit, onTick: () -> Unit
) {
    fun count(n: Int, one: String) = if (n == 0) null else "$n $one${if (n == 1) "" else "s"}"
    val facts = listOfNotNull(
        if (fights.any { it.first.isBoss }) "boss" else if (fights.any { it.first.isMiniBoss }) "mini-boss" else null,
        count(step.puzzles.orEmpty().size, "puzzle"), count(step.loot.orEmpty().size, "item"),
        if (step.rest != null) "rest point" else null
    ).joinToString(", ").replaceFirstChar { it.uppercase() }
    Surface(shape = RoundedCornerShape(8.dp), color = SurfaceCard, border = BorderStroke(1.dp, Hairline), modifier = Modifier.fillMaxWidth()) {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Checkbox(
                    checked = done, onCheckedChange = { onTick() },
                    colors = CheckboxDefaults.colors(checkedColor = accent, uncheckedColor = TextSecondary),
                    modifier = Modifier.padding(start = 4.dp).semantics { contentDescription = "${step.title} done" }
                )
                Row(
                    Modifier.weight(1f).clickable(role = Role.Button, onClick = onOpen)
                        .semantics { stateDescription = if (open) "Expanded" else "Collapsed" }
                        .padding(start = 4.dp, end = 16.dp, top = 12.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(step.title, color = if (done) TextSecondary else TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                        if (facts.isNotEmpty()) Small(facts)
                    }
                    Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
                }
            }
            if (open) Column(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                step.actions.forEach { Bullet(it) }
                step.puzzles.orEmpty().forEachIndexed { i, puzzle ->
                    Fold("Puzzle: ${puzzle.where}", "${step.title}|$i") { puzzle.answer.forEachIndexed { n, text -> Bullet(text, "${n + 1}.") } }
                }
                if (fights.isNotEmpty()) {
                    Label("Fights")
                    fights.forEach { (enemy, tip) -> foeRow(enemy, tip) }
                }
                if (!step.loot.isNullOrEmpty()) {
                    Label("Pick up")
                    step.loot.forEach { LootRow(it, null) }
                }
                step.rest?.let {
                    Label("Rest point")
                    Body(it)
                }
                if (shadows.isNotEmpty()) {
                    val best = DungeonGuide.bestElements(gameId, shadows).firstOrNull()
                    val title = "${shadows.size} ${if (shadows.size == 1) "enemy" else "enemies"} on ${if (step.floors != null) "these floors" else "this path"}" +
                        best?.let { ". ${it.first} hits ${it.second}" }.orEmpty()
                    Fold(title, "${step.title}|foes") { shadows.forEach { foeRow(it, null) } }
                }
                OutlinedButton(onClick = onTick, shape = RoundedCornerShape(6.dp), border = BorderStroke(1.dp, HairlineStrong)) {
                    Text(if (done) "Not done yet" else if (last) "Done" else "Done, next area", color = TextPrimary)
                }
            }
        }
    }
}

/** A row that opens to show more, such as a puzzle answer. */
@Composable
private fun Fold(title: String, key: String, content: @Composable () -> Unit) {
    var open by rememberSaveable(key) { mutableStateOf(false) }
    Row(
        Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable(role = Role.Button) { open = !open }
            .semantics { stateDescription = if (open) "Expanded" else "Collapsed" },
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(title, color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
        Icon(if (open) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription = null, tint = TextSecondary)
    }
    if (open) content()
}

private val LOOT_KINDS = mapOf("chest" to "Chest", "locked" to "Locked chest", "seed" to "Will Seed", "key" to "Needed", "item" to "Item")

@Composable
private fun LootRow(x: DungeonLoot, area: String?) = Column(Modifier.fillMaxWidth()) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(Modifier.weight(1f)) { Strong(x.what) }
        Text(LOOT_KINDS[x.kind] ?: "Item", color = AccentBrass, fontSize = 12.sp)
    }
    Body(x.where + if (area != null) " ($area)" else "")
    x.note?.let { Small(it) }
}

@Composable
private fun Bullet(text: String, mark: String = "•") = Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(mark, color = TextSecondary, fontSize = 14.sp, lineHeight = 20.sp)
    Body(text)
}

@Composable
private fun Label(text: String) = Text(text, color = AccentBrass, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 4.dp).asHeading())

@Composable
private fun Fact(name: String, text: String) = Text(
    buildAnnotatedString {
        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append("$name: ") }
        append(text)
    },
    color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp
)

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
private fun Heading(text: String, first: Boolean = false) = Text(text, color = TextPrimary, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = if (first) 0.dp else 8.dp).asHeading())

@Composable
private fun rememberUserPrefs(): UserPreferences {
    val context = LocalContext.current
    return remember { UserPreferences(context) }
}

@Composable
private fun Strong(text: String) = Text(text, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

@Composable
private fun Body(text: String) = Text(text, color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp)

@Composable
private fun Small(text: String) = Text(text, color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp)
