package com.persona.companion.ui.screens

import com.persona.companion.ui.components.tapped
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.components.pagePadding
import com.persona.companion.data.EpisodeMode
import com.persona.companion.data.PlaythroughStore
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.FusionList
import com.persona.companion.models.FusionListSave
import com.persona.companion.models.FusionListStep
import com.persona.companion.models.Persona
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.FusionState
import com.persona.companion.ui.viewmodels.FusionViewModel
import com.persona.companion.utils.ArcanaUnlockUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** The saved list of the game, compendium and playthrough on screen. */
class ShoppingList(private val prefs: UserPreferences, private val key: String, private val run: Int) {
    // After New Game+ the ticked Personas may be gone, so the list keeps its targets and is planned again
    private var saved by mutableStateOf(prefs.getFusionList(key).let { if ((it.run ?: 0) == run) it else FusionListSave(it.targets, run = run) })

    /** A Persona picked elsewhere, added as soon as the list is on screen. */
    var addNext by mutableStateOf<String?>(null)

    val targets get() = saved.targets.orEmpty()
    val steps get() = saved.steps.orEmpty()
    val done get() = saved.done.orEmpty()
    val added get() = saved.added.orEmpty()

    /** What the list is compared with to see if it is out of date. */
    val basis get() = saved.fresh ?: steps

    fun save(targets: List<String> = this.targets, steps: List<FusionListStep> = this.steps, done: List<Int> = this.done, added: List<String> = this.added, fresh: List<FusionListStep>? = saved.fresh) {
        val next = FusionListSave(targets, steps, done, added, fresh, run)
        if (next == saved) return
        saved = next
        prefs.setFusionList(key, next)
    }

    /** Starts over: the steps are worked out again for [targets]. */
    fun restart(targets: List<String>) = save(targets, emptyList(), emptyList(), emptyList(), null)
}

@Composable
fun rememberShoppingList(gameId: String): ShoppingList {
    val context = LocalContext.current
    val compendium = EpisodeMode.levelKey(gameId)
    return remember(compendium) {
        val store = PlaythroughStore(context)
        ShoppingList(UserPreferences(context), "$compendium/${store.activeSlot(gameId)}", store.activeRun(gameId))
    }
}

private fun yen(n: Long) = "¥" + String.format(java.util.Locale.US, "%,d", n)
private fun count(n: Int, one: String, many: String) = "$n ${if (n == 1) one else many}"

/** Several Personas, one list of what to get, buy and fuse. docs/fusion-list.js has the web version. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FusionListView(
    state: FusionState, viewModel: FusionViewModel, list: ShoppingList, seriesId: String, gameId: String,
    onTree: (Persona) -> Unit, onPersonaDetailClick: (String) -> Unit
) {
    val context = LocalContext.current
    val prefs = remember { UserPreferences(context) }
    val ownedIds by prefs.ownedPersonasFlow.collectAsState(initial = prefs.getOwnedPersonas())
    val maxedLinks by prefs.maxedSocialLinksFlow.collectAsState(initial = prefs.getMaxedSocialLinks())
    val guard = rememberSpoilerGuard()
    val aigis = gameId == "p3r" && EpisodeMode.isAigis
    val prefix = EpisodeMode.ownedPrefix(seriesId, gameId)
    val levelKey = EpisodeMode.levelKey(gameId)
    var level by remember(levelKey) { mutableStateOf(prefs.getSkillPlannerLevel(levelKey)) }
    var adding by rememberSaveable(levelKey) { mutableStateOf(false) }
    var clearing by remember { mutableStateOf(false) }
    var full by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    // Behind a link that is not maxed or a story event. DLC you turned on is yours.
    val locked = remember(state.personas, maxedLinks) {
        state.personas.filter { p ->
            val unlock = p.unlock.orEmpty()
            unlock.isNotEmpty() && !unlock.startsWith("Downloadable") &&
                (ArcanaUnlockUtils.getRequiredMaxArcana(p) == null || !ArcanaUnlockUtils.isArcanaUnlocked(p, gameId, maxedLinks, prefs))
        }.map { it.name }.toSet()
    }
    val shopping by produceState<FusionViewModel.ShoppingData?>(null, state.personas, locked, aigis) {
        value = viewModel.shoppingData(context, seriesId, gameId, aigis, locked)
    }
    val data = shopping

    fun owned(it: FusionViewModel.ShoppingData, without: List<String> = emptyList()): List<String> =
        it.byName.keys.filter { n -> n == it.starter || (prefix + n in ownedIds && n !in without) }

    // Nothing ticked yet, so the list just follows your compendium and level
    val started = list.done.isNotEmpty()
    LaunchedEffect(data, list.targets, ownedIds, level, started, list.steps.isEmpty()) {
        if (data == null || started || list.targets.isEmpty()) return@LaunchedEffect
        val wanted = list.targets.filter { it in data.byName }
        val steps = withContext(Dispatchers.Default) { FusionList.build(data.data, wanted, owned(data), level) }
        if (list.done.isEmpty()) list.save(targets = wanted, steps = steps, added = emptyList(), fresh = null)
    }
    val changed by produceState(false, data, list.targets, list.basis, list.added, ownedIds, level, started) {
        value = data != null && started && withContext(Dispatchers.Default) {
            FusionList.build(data.data, list.targets, owned(data, list.added), level) != list.basis
        }
    }

    /** A new list from today's compendium and level. Targets already made are left out. */
    fun remake(targets: List<String>) {
        val made = list.done.mapNotNull { list.steps.getOrNull(it) }.filter { it.target == true }.map { it.name }
        list.restart(targets - made.toSet())
    }

    fun add(name: String) {
        if (name in list.targets) return
        if (list.targets.size >= FusionList.MAX_TARGETS) {
            full = true
            return
        }
        // With steps ticked off, the new one goes at the end so nothing you did moves
        if (started && data != null) {
            val targets = list.targets + name
            val before = list.steps
            scope.launch {
                val (steps, fresh) = withContext(Dispatchers.Default) {
                    FusionList.build(data.data, listOf(name), owned(data), level, before) to FusionList.build(data.data, targets, owned(data, list.added), level)
                }
                // Unless the list changed while this was worked out
                if (list.steps == before && name !in list.targets) list.save(targets = targets, steps = steps, fresh = fresh)
            }
        } else list.save(targets = list.targets + name)
    }

    fun tick(i: Int) {
        val step = list.steps.getOrNull(i) ?: return
        val id = prefix + step.name
        val undo = i in list.done
        val isOwned = id in ownedIds
        val done = if (undo) list.done - i else list.done + i
        when {
            step.kind != "buy" && !undo && !isOwned -> {
                list.save(done = done, added = list.added + step.name)
                prefs.addOwnedPersona(id)
            }
            undo && isOwned && step.name in list.added && done.none { list.steps.getOrNull(it)?.name == step.name } -> {
                list.save(done = done, added = list.added - step.name)
                prefs.removeOwnedPersona(id)
            }
            else -> list.save(done = done)
        }
    }

    LaunchedEffect(list.addNext, data) {
        val next = list.addNext ?: return@LaunchedEffect
        if (data == null) return@LaunchedEffect
        list.addNext = null
        add(next)
    }

    if (full) AlertDialog(
        onDismissRequest = { full = false }, containerColor = SurfaceCard,
        text = { Text("A list holds up to ${FusionList.MAX_TARGETS} Personas. Finish or remove one first.", color = TextPrimary) },
        confirmButton = { TextButton(onClick = { full = false }) { Text("OK") } }
    )
    if (clearing) AlertDialog(
        onDismissRequest = { clearing = false }, containerColor = SurfaceCard,
        title = { Text("Clear this list?", color = TextPrimary) },
        text = { Text("Personas you ticked stay registered.", color = TextSecondary) },
        confirmButton = {
            TextButton(onClick = {
                list.restart(emptyList())
                clearing = false
            }) { Text("Clear") }
        },
        dismissButton = { TextButton(onClick = { clearing = false }) { Text("Cancel", color = TextPrimary) } }
    )

    BackHandler(enabled = adding && list.targets.isNotEmpty()) { adding = false }
    if (adding || list.targets.isEmpty()) {
        PersonaSelectionView(state.personas, hint = "Tap the Personas you want. You get one list of what to buy and fuse, in order.") {
            add(it.name)
            adding = false
        }
        return
    }
    // A saved list can hold a Persona that is hidden now (DLC turned off)
    val steps = list.steps
    if (data == null || steps.isEmpty() || steps.any { s -> s.name !in data.byName || s.from.orEmpty().any { it.getOrNull(1) !in data.byName } }) {
        LaunchedEffect(data, steps) {
            if (data != null && steps.isNotEmpty()) list.restart(list.targets.filter { it in data.byName })
        }
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        return
    }

    val levelOf = { n: String -> data.byName[n]?.level ?: 0 }
    val sum = remember(steps) { FusionList.totals(steps, levelOf) }
    val gets = steps.indices.filter { steps[it].kind == "get" }
    val rest = steps.indices - gets.toSet()
    val numbers = rest.withIndex().associate { (n, i) -> i to n + 1 }
    val linkWord = if (gameId.startsWith("p5")) "confidant" else "link"

    val row: @Composable (Int) -> Unit = { i ->
        val s = steps[i]
        val done = i in list.done
        val title = when (s.kind) {
            "fuse" -> "${numbers[i]}. Fuse ${s.name}"
            "buy" -> "${numbers[i]}. Buy ${s.name}"
            else -> s.name
        }
        val place = data.places[s.name]
        val lines = when (s.kind) {
            "fuse" -> s.from.orEmpty().map { (how, n) ->
                if (how == "buy") Triple("Buy ", n, ", ${yen(FusionList.price(levelOf(n)))}")
                else {
                    val at = (i - 1 downTo 0).firstOrNull { steps[it].name == n && steps[it].kind != "buy" }
                    Triple("", n, numbers[at]?.let { ", from step $it" } ?: ", the one you got")
                }
            }
            "buy" -> listOf(Triple("Already registered. ${yen(FusionList.price(levelOf(s.name)))}", "", ""))
            else -> listOf(Triple(whereText(gameId, place, place != null && guard.hidesPlace(gameId, place)), "", ""))
        }
        val persona = data.byName.getValue(s.name)
        val notes = listOfNotNull(
            if (s.kind == "fuse" && s.name in locked && prefix + s.name !in ownedIds) "To unlock it: ${FusionList.unlockText(persona.unlock.orEmpty(), linkWord)}" else null,
            if (level > 0 && levelOf(s.name) > level) "Needs level ${levelOf(s.name)}" else null
        )
        StepRow(
            title, "${persona.arcana.orEmpty()}, Lv ${levelOf(s.name)}", s.target == true, done, lines, notes,
            onTick = { tick(i) }, onOpen = { onPersonaDetailClick(s.name) }
        )
    }

    LazyColumn(Modifier.fillMaxSize(), contentPadding = pagePadding(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item(key = "top") {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Shopping list", color = TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                        val totals = listOfNotNull(
                            if (sum.buys > 0) "buy ${sum.buys} for about ${yen(sum.yen)}" else null,
                            if (sum.gets > 0) "get ${sum.gets} yourself" else null,
                            if (sum.fusions > 0) count(sum.fusions, "fusion", "fusions") else null
                        ).joinToString(", ").replaceFirstChar { it.uppercase() }
                        Text("$totals.", color = AccentBrass, fontSize = 13.sp, modifier = Modifier.announceChanges())
                    }
                    TextButton(onClick = { if (started) clearing = true else list.restart(emptyList()) }) { Text("Clear") }
                }
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    list.targets.forEach { n ->
                        InputChip(
                            selected = false,
                            onClick = { data.byName[n]?.let(onTree) },
                            label = { Text(n) },
                            trailingIcon = {
                                IconButton(onClick = { remake(list.targets - n) }, modifier = Modifier.size(28.dp)) {
                                    Icon(Icons.Default.Close, contentDescription = "Remove $n", tint = TextSecondary, modifier = Modifier.size(16.dp))
                                }
                            }
                        )
                    }
                    AssistChip(onClick = { adding = true }, label = { Text("+ Add") })
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    var text by remember(levelKey) { mutableStateOf(if (level > 0) "$level" else "") }
                    OutlinedTextField(
                        value = text,
                        onValueChange = { input ->
                            text = input.filter { it in '0'..'9' }.take(2)
                            level = text.toIntOrNull() ?: 0
                            prefs.setSkillPlannerLevel(levelKey, level)
                        },
                        modifier = Modifier.width(128.dp),
                        label = { Text("My level") },
                        placeholder = { Text("No limit", color = TextSecondary) },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        shape = RoundedCornerShape(8.dp),
                        singleLine = true
                    )
                    Text(
                        if (level in 1 until sum.level) "You need level ${sum.level} for all of it." else "Room for ${sum.room} at once.",
                        color = TextSecondary, fontSize = 13.sp, modifier = Modifier.weight(1f)
                    )
                }
                if (owned(data).none { it != data.starter }) Text(
                    "You haven't marked any registered Personas for this game. Mark yours in the Persona list and this gets much shorter.",
                    color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp
                )
                if (steps.indices.all { it in list.done }) Notice("All done. Everything on this list is yours.")
                else if (changed) Notice("Your level or compendium changed since you started this list.", "Update") { remake(list.targets) }
            }
        }
        group("Get these first", gets, row)
        group(if (sum.fusions > 0) "Then buy and fuse in this order" else "Buy from the compendium", rest, row)
        item(key = "foot") {
            Text(
                "Prices are estimated from level. Ticking a step also marks that Persona as registered." +
                    if (gameId.startsWith("p5")) " Once a Palace is gone, look for its Shadows in Mementos." else "",
                color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp, modifier = Modifier.padding(top = 8.dp)
            )
        }
    }
}

private fun whereText(gameId: String, place: String?, hidden: Boolean): String {
    val p5 = gameId.startsWith("p5")
    return when {
        place == null -> if (p5) "Place not known" else "Shuffle Time, floor not known"
        hidden -> (if (p5) "Negotiate with ${place.substringBefore(',')}" else "Shuffle Time") + ", place hidden by No Spoilers Mode"
        else -> if (p5) "Negotiate with $place" else "Shuffle Time, $place"
    }
}

private fun LazyListScope.group(title: String, ids: List<Int>, row: @Composable (Int) -> Unit) {
    if (ids.isEmpty()) return
    item(key = title) {
        Text(title, color = AccentBrass, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp).asHeading())
    }
    items(ids.size, key = { "step|${ids[it]}" }) { row(ids[it]) }
}

@Composable
private fun Notice(text: String, action: String? = null, onAction: () -> Unit = {}) {
    Surface(shape = RoundedCornerShape(8.dp), color = SurfaceRaised, border = BorderStroke(1.dp, HairlineStrong), modifier = Modifier.fillMaxWidth()) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(text, color = TextPrimary, fontSize = 14.sp, lineHeight = 20.sp, modifier = Modifier.weight(1f))
            if (action != null) TextButton(onClick = onAction) { Text(action) }
        }
    }
}

/** [lines] are the text before a Persona's name, the name, and the text after it. */
@Composable
private fun StepRow(
    title: String, facts: String, wanted: Boolean, done: Boolean, lines: List<Triple<String, String, String>>, notes: List<String>,
    onTick: () -> Unit, onOpen: () -> Unit
) {
    Surface(shape = RoundedCornerShape(8.dp), color = CardGlass, border = BorderStroke(1.dp, if (wanted) AccentBrass.copy(alpha = 0.5f) else Hairline), modifier = Modifier.fillMaxWidth()) {
        Row {
            Checkbox(
                checked = done, onCheckedChange = tapped { onTick() },
                colors = CheckboxDefaults.colors(uncheckedColor = TextSecondary),
                modifier = Modifier.padding(start = 4.dp).semantics { contentDescription = "$title, done" }
            )
            Column(
                Modifier.weight(1f).clickable(onClickLabel = "Open Persona", role = Role.Button, onClick = onOpen)
                    .padding(start = 4.dp, end = 16.dp, top = 12.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(title, color = if (done) TextSecondary else TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text(if (wanted) "$facts. On your list" else facts, color = TextSecondary, fontSize = 13.sp)
                if (!done) {
                    lines.forEach { (before, name, after) ->
                        Text(
                            buildAnnotatedString {
                                append(before)
                                withStyle(SpanStyle(color = TextPrimary, fontWeight = FontWeight.SemiBold)) { append(name) }
                                append(after)
                            },
                            color = TextSecondary, fontSize = 14.sp, lineHeight = 20.sp
                        )
                    }
                    notes.forEach { Text(it, color = AccentBrass, fontSize = 13.sp, fontWeight = FontWeight.SemiBold) }
                }
            }
        }
    }
}
