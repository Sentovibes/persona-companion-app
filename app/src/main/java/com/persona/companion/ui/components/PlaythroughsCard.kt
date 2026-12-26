package com.persona.companion.ui.components

import android.graphics.Bitmap
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.runtime.produceState
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.PlaythroughOverview
import com.persona.companion.data.PlaythroughStore
import com.persona.companion.data.Playthroughs
import com.persona.companion.models.PlaythroughProgress
import com.persona.companion.models.PlaythroughSlot
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.PlaythroughRecap
import com.persona.companion.utils.RecapStats
import com.persona.companion.utils.ShareUtils
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.launch

private enum class Step { LIST, ADD, RENAME, DELETE, RESET, UNDO, RECAP }

/** Shows the active playthrough of a game and opens the list of its slots. */
@Composable
fun PlaythroughsCard(gameId: String, gameTitle: String, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val store = remember { PlaythroughStore(context) }
    val scope = rememberCoroutineScope()
    var overview by remember(gameId) { mutableStateOf<PlaythroughOverview?>(null) }
    var open by rememberSaveable(gameId) { mutableStateOf(false) }
    var step by remember(gameId) { mutableStateOf(Step.LIST) }
    var selectedId by remember(gameId) { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    suspend fun reload() {
        try {
            overview = store.overview(gameId)
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            error = "Could not read playthroughs. Your device may be out of storage."
        }
    }

    fun change(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch {
            try {
                action()
                error = null
                step = Step.LIST
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                error = "Could not save. Your device may be out of storage. Free some space and try again."
            } finally {
                busy = false
            }
            reload()
        }
    }

    LaunchedEffect(gameId) { reload() }

    val shown = overview ?: return
    val record = shown.record
    val linkWord = Playthroughs.linkWord(gameId)

    Surface(
        onClick = {
            error = null
            step = Step.LIST
            open = true
            scope.launch { reload() }
        },
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, Hairline),
        modifier = modifier.fillMaxWidth().semantics { role = Role.Button }
    ) {
        Row(
            modifier = Modifier.heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(record.activeSlot.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Text(Playthroughs.summary(shown.current, linkWord), color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
            }
            Spacer(Modifier.width(12.dp))
            Text("Playthroughs", color = AccentBrass, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        }
    }

    if (!open) return

    val slot = record.slot(selectedId) ?: record.activeSlot
    val show: (Step, String) -> Unit = { next, id ->
        error = null
        selectedId = id
        step = next
    }
    val back = { show(Step.LIST, "") }
    val summaryOf: (PlaythroughProgress?) -> String = { Playthroughs.summary(it ?: PlaythroughProgress(), linkWord) }

    when (step) {
        Step.LIST -> SlotListDialog(
            overview = shown,
            gameTitle = gameTitle,
            linkWord = linkWord,
            error = error,
            onSwitch = { id -> change { store.switchTo(gameId, id) } },
            onStep = show,
            onDismiss = { open = false }
        )

        Step.ADD, Step.RENAME -> {
            val adding = step == Step.ADD
            var name by remember(step, slot.id) { mutableStateOf(if (adding) Playthroughs.nextName(record) else slot.name) }
            val valid = Playthroughs.cleanName(name) != null
            var what by remember(step) { mutableStateOf<PlaythroughStore.CarryOver?>(null) }
            PlaythroughDialog(
                title = if (adding) "Add playthrough" else "Rename playthrough",
                confirm = if (adding) "Add" else "Save",
                enabled = valid && !busy,
                error = error ?: if (valid || name.isBlank()) null else "Use letters, numbers and simple punctuation",
                onConfirm = { change { if (adding) store.add(gameId, name, what) else store.rename(gameId, slot.id, name) } },
                onDismiss = back
            ) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it.take(Playthroughs.MAX_NAME) },
                    label = { Text("Name") },
                    singleLine = true,
                    shape = RoundedCornerShape(6.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (adding) CarryOverChoice(gameId, shown, what, adding = true) { what = it }
            }
        }

        Step.DELETE -> PlaythroughDialog(
            title = "Delete ${slot.name}?",
            confirm = "Delete",
            enabled = !busy,
            error = error,
            onConfirm = { change { store.remove(gameId, slot.id) } },
            onDismiss = back
        ) {
            val undo = if (slot.undo != null) " Its New Game+ undo copy is deleted too." else ""
            Body("This deletes its saved progress: ${summaryOf(slot.progress)}.$undo This cannot be undone.")
        }

        Step.RESET -> {
            var what by remember {
                val from = carrySources(shown).let { slots -> slots.find { it.id == record.active } ?: slots.firstOrNull() }
                mutableStateOf(from?.let { PlaythroughStore.CarryOver(it.id) })
            }
            PlaythroughDialog(
                title = "Start New Game+?",
                confirm = "Start New Game+",
                enabled = !busy,
                error = error,
                onConfirm = { change { store.startNewGamePlus(gameId, what) } },
                onDismiss = back
            ) {
                if (what == null) Body("No stats or registered Personas are saved yet, so there is nothing to carry over.")
                else CarryOverChoice(gameId, shown, what, adding = false) { what = it }
                Body("${slot.name} in $gameTitle starts over. This is cleared:")
                ClearedList(gameId, shown.current, linkWord)
                val replaced = if (slot.undo != null) " The undo copy from the last reset is replaced." else ""
                Body("You can undo this until the next reset of this playthrough.$replaced")
            }
        }

        Step.RECAP -> {
            val progress = if (slot.id == record.active) shown.current else slot.progress ?: PlaythroughProgress()
            val seriesId = gameId.take(2)
            val card by produceState<Result<Pair<RecapStats, Bitmap>>?>(null, slot.id) {
                value = withContext(Dispatchers.IO) {
                    runCatching {
                        val stats = PlaythroughRecap.load(context, seriesId, gameId, progress)
                        stats to PlaythroughRecap.draw(context, seriesId, gameId, gameTitle, slot.name, stats)
                    }
                }
            }
            val made = card?.getOrNull()
            AlertDialog(
                onDismissRequest = back,
                shape = RoundedCornerShape(8.dp),
                containerColor = Surface,
                title = { Text("Recap card", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
                text = {
                    if (made != null) {
                        val (s, bitmap) = made
                        Image(
                            bitmap = bitmap.asImageBitmap(),
                            contentDescription = "${slot.name}: ${s.personas} of ${s.personasTotal} Personas registered, ${s.links} maxed, " +
                                "${s.requests} of ${s.requestsTotal} requests done, ${s.days} days completed",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxWidth().aspectRatio(0.8f)
                        )
                    } else if (card != null) ErrorText("The card could not be made.")
                    else Body("Making the card")
                },
                confirmButton = {
                    TextButton(
                        onClick = { made?.let { ShareUtils.shareTextWithImage(context, "My $gameTitle playthrough", it.second, "Share recap") } },
                        enabled = made != null, modifier = Modifier.heightIn(min = 48.dp)
                    ) { Text("Share", color = if (made != null) AccentBrass else TextSecondary, fontWeight = FontWeight.SemiBold) }
                },
                dismissButton = { TextButton(onClick = back, modifier = Modifier.heightIn(min = 48.dp)) { Text("Back", color = TextPrimary) } }
            )
        }

        Step.UNDO -> PlaythroughDialog(
            title = "Undo New Game+?",
            confirm = "Undo New Game+",
            enabled = !busy,
            error = error,
            onConfirm = { change { store.undoNewGamePlus(gameId) } },
            onDismiss = back
        ) {
            Body("This brings back: ${summaryOf(slot.undo)}.")
            Body("It replaces everything tracked since the reset: ${summaryOf(shown.current)}. That cannot be undone.")
        }
    }
}

/** The playthroughs that have something to carry over. */
private fun carrySources(overview: PlaythroughOverview): List<PlaythroughSlot> = overview.record.slots.filter {
    Playthroughs.canCarry(Playthroughs.progressOf(overview.record, it.id, overview.current))
}

/** Asks which playthrough to carry over from, and what. A new playthrough can also start with nothing (null). */
@Composable
private fun CarryOverChoice(
    gameId: String,
    overview: PlaythroughOverview,
    what: PlaythroughStore.CarryOver?,
    adding: Boolean,
    onChange: (PlaythroughStore.CarryOver?) -> Unit
) {
    val record = overview.record
    val sources = carrySources(overview)
    if (sources.isEmpty()) return
    val progressOf = { id: String -> Playthroughs.progressOf(record, id, overview.current) }

    val choose = adding || sources.size > 1 || sources[0].id != record.active
    if (choose) {
        Column(Modifier.selectableGroup()) {
            Question(if (adding) "New Game+: carry over from" else "Carry over from")
            if (adding) ChoiceRow("Nothing, start fresh", null, what == null, single = true) { onChange(null) }
            sources.forEach { slot ->
                ChoiceRow(
                    label = slot.name + if (slot.id == record.active) " (active)" else "",
                    detail = Playthroughs.summary(progressOf(slot.id), Playthroughs.linkWord(gameId)),
                    checked = what?.from == slot.id,
                    single = true
                ) { onChange(PlaythroughStore.CarryOver(slot.id)) }
            }
        }
    }
    if (what != null) {
        val from = progressOf(what.from)
        val stats = Playthroughs.statsText(from, gameId)
        val personas = from.ownedPersonas.size
        Column {
            Question(if (choose) "What to carry over" else "What to carry over from ${record.activeSlot.name}")
            ChoiceRow("Social stats", stats.ifEmpty { "None set in this playthrough" }, what.stats && stats.isNotEmpty(), enabled = stats.isNotEmpty()) {
                onChange(what.copy(stats = !what.stats))
            }
            ChoiceRow(
                "Registered Personas", if (personas > 0) "$personas registered" else "None registered in this playthrough",
                what.personas && personas > 0, enabled = personas > 0
            ) { onChange(what.copy(personas = !what.personas)) }
        }
    }
}

@Composable
private fun Question(text: String) {
    Text(text, color = TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
}

/** A radio button when only one of the rows can be picked ([single]), a checkbox otherwise. */
@Composable
private fun ChoiceRow(label: String, detail: String?, checked: Boolean, single: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val touch = if (single) Modifier.selectable(selected = checked, enabled = enabled, role = Role.RadioButton, onClick = onClick)
    else Modifier.toggleable(value = checked, enabled = enabled, role = Role.Checkbox, onValueChange = { onClick() })
    Row(
        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp).then(touch).padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (single) RadioButton(selected = checked, onClick = null, colors = RadioButtonDefaults.colors(selectedColor = AccentBrass))
        else Checkbox(
            checked = checked,
            onCheckedChange = null,
            enabled = enabled,
            colors = CheckboxDefaults.colors(checkedColor = AccentBrass, checkmarkColor = Background)
        )
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(label, color = if (enabled) TextPrimary else TextSecondary, fontSize = 14.sp)
            if (detail != null) Text(detail, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)
        }
    }
}

@Composable
private fun SlotListDialog(
    overview: PlaythroughOverview,
    gameTitle: String,
    linkWord: String,
    error: String?,
    onSwitch: (String) -> Unit,
    onStep: (Step, String) -> Unit,
    onDismiss: () -> Unit
) {
    val record = overview.record
    val full = record.slots.size >= Playthroughs.MAX_SLOTS
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(8.dp),
        containerColor = Surface,
        title = { Text("Playthroughs", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Body("$gameTitle. Each one keeps its own Personas, requests, ${linkWord}s and days. Favorites and settings are shared.")
                record.slots.forEach { slot ->
                    SlotRow(
                        slot = slot,
                        active = slot.id == record.active,
                        progress = if (slot.id == record.active) overview.current else slot.progress ?: PlaythroughProgress(),
                        linkWord = linkWord,
                        onSwitch = { onSwitch(slot.id) },
                        onStep = { onStep(it, slot.id) }
                    )
                }
                if (error != null) ErrorText(error)
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss, modifier = Modifier.heightIn(min = 48.dp)) { Text("Done", color = TextPrimary) }
        },
        dismissButton = {
            TextButton(
                onClick = { onStep(Step.ADD, "") },
                enabled = !full,
                modifier = Modifier.heightIn(min = 48.dp)
            ) {
                if (full) Text("Limit of ${Playthroughs.MAX_SLOTS} reached", color = TextSecondary)
                else Text("Add", color = AccentBrass)
            }
        }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SlotRow(
    slot: PlaythroughSlot,
    active: Boolean,
    progress: PlaythroughProgress,
    linkWord: String,
    onSwitch: () -> Unit,
    onStep: (Step) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, if (active) AccentBrass else Hairline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(slot.name, color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading().weight(1f))
                if (active) Text("Active", color = AccentBrass, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            }
            Body(Playthroughs.dateLabel(progress.currentDay))
            Body(Playthroughs.summary(progress, linkWord))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (active) {
                    SlotButton("New Game+", slot.name) { onStep(Step.RESET) }
                    if (slot.undo != null) SlotButton("Undo New Game+", slot.name) { onStep(Step.UNDO) }
                } else {
                    SlotButton("Switch", slot.name, onSwitch)
                }
                SlotButton("Recap card", slot.name) { onStep(Step.RECAP) }
                SlotButton("Rename", slot.name) { onStep(Step.RENAME) }
                if (!active) SlotButton("Delete", slot.name) { onStep(Step.DELETE) }
            }
        }
    }
}

@Composable
private fun SlotButton(label: String, slotName: String, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.dp, HairlineStrong),
        modifier = Modifier.heightIn(min = 48.dp).semantics { contentDescription = "$label, $slotName" }
    ) {
        Text(label, color = TextPrimary, fontSize = 13.sp)
    }
}

@Composable
private fun ClearedList(gameId: String, progress: PlaythroughProgress, linkWord: String) {
    val counts = Playthroughs.counts(progress)
    val both = if (gameId == "p3p") ", for both protagonists" else ""
    val aigis = if (gameId == "p3r") ", including Episode Aigis" else ""
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        listOf(
            "Requests done: ${counts.requests}$aigis",
            "Quest guide ticks: ${counts.quests}",
            "Days done: ${counts.days}",
            "Dungeon areas done: ${counts.dungeonAreas}",
            "Current date: ${Playthroughs.dateLabel(progress.currentDay)}",
            "Ranked or maxed ${linkWord}s: ${counts.links}$both",
            "Pinned ${linkWord}s: ${counts.pinned}$both"
        ).forEach { Text(it, color = TextPrimary, fontSize = 14.sp) }
    }
}

@Composable
private fun PlaythroughDialog(
    title: String,
    confirm: String,
    enabled: Boolean,
    error: String?,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    content: @Composable () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(8.dp),
        containerColor = Surface,
        title = { Text(title, color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                content()
                if (error != null) ErrorText(error)
            }
        },
        confirmButton = {
            TextButton(onClick = onConfirm, enabled = enabled, modifier = Modifier.heightIn(min = 48.dp)) {
                Text(confirm, color = if (enabled) AccentBrass else TextSecondary, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, modifier = Modifier.heightIn(min = 48.dp)) { Text("Cancel", color = TextPrimary) }
        }
    )
}

@Composable
private fun Body(text: String) {
    Text(text, color = TextSecondary, fontSize = 13.sp, lineHeight = 18.sp)
}

@Composable
private fun ErrorText(text: String) {
    Text(text, color = AccentRed.readable(), fontSize = 13.sp, lineHeight = 18.sp, modifier = Modifier.announceChanges())
}
