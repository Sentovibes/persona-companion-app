package com.persona.companion.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.ui.platform.LocalView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.theme.TextPrimary
import com.persona.companion.ui.theme.readable

/** Glass over the current page. [reading] glass carries words and is darker; icons alone get the clearer kind. */
@Composable
fun Modifier.glassHere(shape: Shape = CircleShape, reading: Boolean = false): Modifier =
    glass(LocalGlass.current ?: NoGlass, shape, if (reading) READING_TINT else 0.54f)

/** Dark enough that words stay readable over a bright badge. */
internal const val READING_TINT = 0.76f

private val NoGlass = GlassSource(live = false)

/** Words on glass that are not selected. Lighter than secondary text on a card: the page behind can be bright. */
private val QuietOnGlass = Color(0xFFC6C6D2)

/** Gives a little under the finger. */
@Composable
private fun Modifier.pressed(source: InteractionSource): Modifier {
    val down by source.collectIsPressedAsState()
    val scale by animateFloatAsState(if (down) 0.90f else 1f, spring(0.5f, Spring.StiffnessMedium), label = "press")
    return graphicsLayer { scaleX = scale; scaleY = scale }
}

@Composable
fun GlassBackButton(onBack: () -> Unit) {
    val touch = remember { MutableInteractionSource() }
    Box(
        Modifier.size(48.dp).pressed(touch).glassHere().clip(CircleShape)
            .clickable(touch, LocalIndication.current, role = Role.Button, onClick = onBack),
        contentAlignment = Alignment.Center
    ) {
        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
    }
}

/** One of a [GlassTabs] row. */
data class GlassTab(val label: String, val count: Int? = null)

/** Views of one page side by side in a glass capsule. The lighter part slides to the chosen one, or is away when [selected] is -1. */
@Composable
fun GlassTabs(tabs: List<GlassTab>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, inset: Dp = 16.dp) {
    // Large text gets as much width as it needs and scrolls sideways
    val scrolls = isLargeText()
    val view = LocalView.current
    val place by animateFloatAsState(selected.toFloat(), spring(dampingRatio = 0.82f, stiffness = 520f), label = "tab")
    val mirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    Row(
        modifier
            .fillMaxWidth()
            .padding(horizontal = inset, vertical = 4.dp)
            .glassHere(reading = true)
            .clip(CircleShape)
            .then(if (scrolls) Modifier.horizontalScroll(rememberScrollState()) else Modifier.drawBehind {
                val each = size.width / tabs.size
                raised(Offset((if (mirrored) tabs.size - 1 - place else place) * each, 0f), Size(each, size.height))
            })
            .selectableGroup()
    ) {
        tabs.forEachIndexed { i, tab ->
            val on = i == selected
            Row(
                Modifier
                    .then(if (scrolls) Modifier.drawBehind { if (on) raised(Offset.Zero, size) } else Modifier.weight(1f))
                    .heightIn(min = 48.dp)
                    .selectable(on, role = Role.Tab) {
                        if (!on) view.tick()
                        onSelect(i)
                    }
                    .padding(horizontal = if (scrolls) 20.dp else 6.dp),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    tab.label, color = if (on) TextPrimary else QuietOnGlass, fontSize = if (tabs.size > 2) 13.sp else 14.sp,
                    fontWeight = if (on) FontWeight.SemiBold else FontWeight.Medium,
                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = if (scrolls) Modifier else Modifier.weight(1f, fill = false)
                )
                if (tab.count != null) Text(
                    "${tab.count}", color = QuietOnGlass, fontSize = 12.sp, maxLines = 1, modifier = Modifier.padding(start = 5.dp)
                )
            }
        }
    }
}

internal fun DrawScope.raised(at: Offset, area: Size, light: Float = 0.14f) {
    val gap = 4.dp.toPx()
    drawRoundRect(
        Color.White.copy(alpha = light), at + Offset(gap, gap), Size(area.width - 2 * gap, area.height - 2 * gap),
        CornerRadius(area.height / 2 - gap)
    )
}

/** The search field that stays with the top bar. */
@Composable
fun GlassSearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    accent: Color = LocalPageAccent.current,
    modifier: Modifier = Modifier,
    placeholder: String = "Search"
) {
    val touch = remember { MutableInteractionSource() }
    val focused by touch.collectIsFocusedAsState()
    val keyboard = LocalSoftwareKeyboardController.current
    BasicTextField(
        value = query,
        onValueChange = onQueryChange,
        singleLine = true,
        interactionSource = touch,
        textStyle = MaterialTheme.typography.bodyLarge.copy(color = TextPrimary),
        cursorBrush = SolidColor(accent.readable()),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { keyboard?.hide() }),
        modifier = modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp)
    ) { field ->
        Row(
            Modifier
                .glassHere(reading = true)
                .then(if (focused) Modifier.border(1.5.dp, accent.readable(), CircleShape) else Modifier)
                .heightIn(min = 48.dp)
                .padding(start = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Default.Search, contentDescription = null, tint = QuietOnGlass, modifier = Modifier.size(20.dp))
            Box(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                if (query.isEmpty()) Text(placeholder, style = MaterialTheme.typography.bodyLarge, color = QuietOnGlass, maxLines = 1)
                field()
            }
            if (query.isNotEmpty()) IconButton(onClick = { onQueryChange("") }) {
                Icon(Icons.Default.Close, contentDescription = "Clear search", tint = QuietOnGlass, modifier = Modifier.size(20.dp))
            }
        }
    }
}

/** A part of the section in the floating bottom bar. */
@Composable
fun RowScope.GlassBarItem(label: String, icon: ImageVector, selected: Boolean, accent: Color, onClick: () -> Unit) {
    val touch = remember { MutableInteractionSource() }
    val colour = if (selected) lerp(accent.readable(), Color.White, 0.40f) else QuietOnGlass
    // Four words share one row, so very large text stops growing here before it would be cut off
    val words = with(LocalDensity.current) { minOf(11.sp.toDp(), 13.dp).toSp() }
    Column(
        Modifier
            .weight(1f)
            .heightIn(min = 64.dp)
            .clip(CircleShape)
            .selectable(selected, touch, LocalIndication.current, role = Role.Tab, onClick = onClick)
            .padding(horizontal = 2.dp, vertical = 8.dp)
            .pressed(touch),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(icon, contentDescription = null, tint = colour, modifier = Modifier.size(24.dp))
        Text(
            label, color = colour, fontSize = words, lineHeight = words * 1.27f, maxLines = 1, overflow = TextOverflow.Ellipsis,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
        )
    }
}
