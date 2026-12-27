package com.persona.companion.ui.components

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import com.persona.companion.ui.theme.drawFocusRing
import com.persona.companion.utils.DeviceUtils
import kotlinx.coroutines.launch

fun Modifier.asHeading(): Modifier = semantics { heading() }

/** Reads the new text out when it changes while the user is elsewhere on the screen. */
fun Modifier.announceChanges(): Modifier = semantics { liveRegion = LiveRegionMode.Polite }

/** One stop for a screen reader, with everything inside read together. */
fun Modifier.readAsOne(): Modifier = semantics(mergeDescendants = true) {}

/** Replaces what is drawn with [text] for screen readers. */
fun Modifier.spokenAs(text: String): Modifier = clearAndSetSemantics { contentDescription = text }

/** Decoration: screen readers skip it. */
fun Modifier.notSpoken(): Modifier = clearAndSetSemantics {}

/** A button that opens and closes the details under it. */
fun Modifier.expandable(expanded: Boolean, onToggle: () -> Unit): Modifier =
    clickable(
        onClickLabel = if (expanded) "Hide details" else "Show details",
        role = Role.Button,
        onClick = onToggle
    ).expandedState(expanded)

/** For components that already take an onClick. */
fun Modifier.expandedState(expanded: Boolean): Modifier =
    semantics { stateDescription = if (expanded) "Expanded" else "Collapsed" }

/** One of a set where exactly one is chosen. */
fun Modifier.choice(selected: Boolean, onSelect: () -> Unit): Modifier =
    selectable(selected = selected, role = Role.RadioButton, onClick = onSelect)

/** Full names for the stat codes, which screen readers would spell or mispronounce. */
fun spokenStat(code: String): String = when (code) {
    "STR" -> "Strength"
    "MAG" -> "Magic"
    "END" -> "Endurance"
    "AGI" -> "Agility"
    "LUK" -> "Luck"
    else -> code
}

/** Large text needs more room than the side-by-side layouts have. */
@Composable
fun isLargeText(): Boolean = LocalDensity.current.fontScale > 1.3f

@Composable
fun SwitchRow(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .toggleable(value = checked, role = Role.Switch, onValueChange = tapped(onCheckedChange)),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = null)
    }
}

/**
 * Goes before the clickable of a row that has its own buttons inside. Arrow keys only move between
 * neighbours, so without this a remote can never reach those buttons.
 */
@OptIn(ExperimentalComposeUiApi::class)
fun Modifier.dpadEnter(enterKey: Key = Key.DirectionRight): Modifier = composed {
    val focusManager = LocalFocusManager.current
    var focused by remember { mutableStateOf(false) }
    Modifier
        .onKeyEvent { event ->
            focused && event.type == KeyEventType.KeyDown && event.key == enterKey &&
                focusManager.moveFocus(FocusDirection.Enter)
        }
        .onFocusChanged { focused = it.isFocused }
}

/**
 * Lets a TV remote stop on a card that has nothing to press, so the list can scroll to it. A card
 * taller than the screen scrolls in steps. Not for cards with buttons inside.
 */
@OptIn(ExperimentalFoundationApi::class)
fun Modifier.dpadStop(enabled: Boolean = true): Modifier = if (!enabled) this else composed {
    val context = LocalContext.current
    val isTv = remember { DeviceUtils.isTV(context) }
    if (!isTv) {
        Modifier
    } else {
        val scope = rememberCoroutineScope()
        val requester = remember { BringIntoViewRequester() }
        val step = with(LocalDensity.current) { 160.dp.toPx() }
        val placed = remember { arrayOfNulls<LayoutCoordinates>(1) }
        var focused by remember { mutableStateOf(false) }
        Modifier
            .bringIntoViewRequester(requester)
            .onGloballyPositioned { placed[0] = it }
            .onKeyEvent { event ->
                val hidden = placed[0]
                    ?.takeIf { it.isAttached && event.type == KeyEventType.KeyDown }
                    ?.let { hiddenPart(it, event.key, step) }
                if (hidden != null) scope.launch { requester.bringIntoView(hidden) }
                hidden != null
            }
            .onFocusChanged { focused = it.isFocused }
            .focusable()
            .drawWithContent {
                drawContent()
                if (focused) drawFocusRing()
            }
    }
}

/** The next part of a card that is cut off in the direction of [key]. */
private fun hiddenPart(card: LayoutCoordinates, key: Key, step: Float): Rect? {
    val visible = card.boundsInWindow()
    if (visible.isEmpty) return null
    val top = card.positionInWindow().y
    val width = card.size.width.toFloat()
    val height = card.size.height.toFloat()
    val above = visible.top - top
    val shown = visible.bottom - top
    return when {
        key == Key.DirectionDown && height > shown + 1f -> Rect(0f, shown, width, minOf(height, shown + step))
        key == Key.DirectionUp && above > 1f -> Rect(0f, maxOf(0f, above - step), width, above)
        else -> null
    }
}
