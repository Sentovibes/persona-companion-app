package com.persona.companion.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.models.EndingGuide
import com.persona.companion.models.LinkTarget
import com.persona.companion.models.TodayPrefs
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.TodayPlan

/** Customize Today. [goals] and [romance] list arcana; [nameOf] gives the name shown for one. */
@Composable
fun TodayPrefsSheet(
    linkWord: String,
    prefs: TodayPrefs,
    goals: List<String>,
    romance: List<String>,
    targets: List<LinkTarget>,
    endings: List<EndingGuide>,
    nameOf: (String) -> String,
    hideSpoilers: Boolean,
    onSave: (TodayPrefs) -> Unit,
    onDismiss: () -> Unit
) {
    var draft by remember { mutableStateOf(prefs) }
    fun List<String>.with(item: String, on: Boolean) = if (on) (this + item).distinct() else this - item

    FilterSheetFrame("Customize Today", "Save", onReset = { draft = TodayPrefs() }, onApply = { onSave(TodayPlan.clean(draft)) }, onDismiss = onDismiss) {
        if (endings.isNotEmpty()) {
            FilterSection("Ending to aim for") {
                Note("Its choices show on Today, and its rank deadlines go into your Route.")
                Column(Modifier.selectableGroup()) {
                    RadioRow("None", null, draft.ending.isEmpty()) { draft = draft.copy(ending = "") }
                    endings.forEach { e ->
                        RadioRow(TodayPlan.endingName(e, hideSpoilers), e.summary.takeUnless { hideSpoilers }, draft.ending == e.id) { draft = draft.copy(ending = e.id) }
                    }
                }
            }
        }
        FilterSection("${linkWord}s to aim for") {
            Note("Tick some to see only those and pinned ones on Today. Route plans them first. Leave all empty to see everyone.")
            Column {
                goals.forEach { arcana -> CheckRow(nameOf(arcana), null, arcana in draft.goals) { draft = draft.copy(goals = draft.goals.with(arcana, it)) } }
            }
        }
        if (romance.isNotEmpty()) {
            FilterSection("Romance") {
                Column(Modifier.selectableGroup()) {
                    RadioRow("None", null, draft.romance.isEmpty()) { draft = draft.copy(romance = "") }
                    romance.forEach { arcana -> RadioRow(nameOf(arcana), null, draft.romance == arcana) { draft = draft.copy(romance = arcana) } }
                }
            }
        }
        if (targets.isNotEmpty()) {
            FilterSection("Deadline warnings") {
                Note("Untick any you do not follow.")
                Column {
                    targets.forEach { t ->
                        val key = TodayPlan.targetKey(t)
                        CheckRow("${nameOf(t.arcana)}: rank ${t.rank} by ${t.by}", t.why.takeUnless { hideSpoilers }, key !in draft.deadlinesOff) {
                            draft = draft.copy(deadlinesOff = draft.deadlinesOff.with(key, !it))
                        }
                    }
                }
            }
        }
        FilterSection("Show on Today") {
            Column {
                TodayPlan.SECTIONS.forEach { (id, label) -> CheckRow(label, null, id !in draft.hidden) { draft = draft.copy(hidden = draft.hidden.with(id, !it)) } }
            }
        }
    }
}

@Composable
private fun Note(text: String) = Text(text, color = TextSecondary, fontSize = 12.sp, lineHeight = 16.sp)

@Composable
private fun CheckRow(label: String, note: String?, checked: Boolean, onChange: (Boolean) -> Unit) =
    OptionRow(label, note, Modifier.toggleable(value = checked, role = Role.Checkbox, onValueChange = onChange)) {
        Checkbox(checked = checked, onCheckedChange = null, colors = CheckboxDefaults.colors(checkedColor = AccentBrass, checkmarkColor = Background))
    }

@Composable
private fun RadioRow(label: String, note: String?, selected: Boolean, onSelect: () -> Unit) =
    OptionRow(label, note, Modifier.selectable(selected = selected, role = Role.RadioButton, onClick = onSelect)) {
        RadioButton(selected = selected, onClick = null, colors = RadioButtonDefaults.colors(selectedColor = AccentBrass))
    }

@Composable
private fun OptionRow(label: String, note: String?, modifier: Modifier, mark: @Composable () -> Unit) {
    Row(
        modifier = modifier.fillMaxWidth().heightIn(min = 48.dp).padding(vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        mark()
        Column(Modifier.weight(1f)) {
            Text(label, color = TextPrimary, fontSize = 14.sp)
            if (note != null) Note(note)
        }
    }
}
