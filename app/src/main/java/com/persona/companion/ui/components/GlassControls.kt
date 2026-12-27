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
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.theme.Background
import com.persona.companion.ui.theme.Look
import com.persona.companion.ui.theme.TextPrimary
import com.persona.companion.ui.theme.readable

/**
 * Glass over the current page. [reading] glass carries words and is darker; icons alone get the clearer kind. Buttons that need
 * no plate of their own when the bar behind them is solid are [bare] in the normal look.
 */
@Composable
fun Modifier.glassHere(shape: Shape = ControlShape, reading: Boolean = false, bare: Boolean = false): Modifier =
    if (bare && !Look.glass) this else glass(LocalGlass.current ?: NoGlass, shape, if (reading) Look.recipe.words else Look.recipe.icons)

/** Capsules on glass, the cards' corners in the normal look. */
internal val ControlShape: Shape get() = if (Look.glass) CircleShape else PlainShape
private val PlainShape = RoundedCornerShape(12.dp)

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
        Modifier.size(48.dp).pressed(touch).glassHere(CircleShape, bare = true).clip(CircleShape)
            .clickable(touch, LocalIndication.current, role = Role.Button, onClick = onBack),
        contentAlignment = Alignment.Center
    ) {
        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
    }
}

/** One of a [GlassTabs] row. */
data class GlassTab(val label: String, val count: Int? = null)

/** Views of one page side by side in a glass capsule, with a lens to drag from one to the next. [selected] is -1 for none. */
@Composable
fun GlassTabs(tabs: List<GlassTab>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, inset: Dp = 16.dp) {
    val place = modifier.fillMaxWidth().padding(horizontal = inset, vertical = 4.dp)
    // Large text gets as much width as it needs and scrolls sideways, so there is no lens to drag
    if (isLargeText()) {
        ScrollingTabs(tabs, selected, onSelect, place)
        return
    }
    val glass = LocalGlass.current
    GlassChoices(
        tabs.size, selected, onSelect, glass ?: NoGlass, height = 48.dp, room = 8.dp, rest = 0.14f, modifier = place,
        // Up there the page is already dimmed under the bar
        veil = if (glass != null) SolidColor(Background.copy(alpha = Look.recipe.edge * 0.95f)) else null
    ) { i, lit -> TabWords(tabs[i], lit, small = tabs.size > 2, Modifier.padding(horizontal = 6.dp)) }
}

@Composable
private fun ScrollingTabs(tabs: List<GlassTab>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier) {
    val view = LocalView.current
    Row(modifier.glassHere(reading = true).clip(ControlShape).horizontalScroll(rememberScrollState()).selectableGroup()) {
        tabs.forEachIndexed { i, tab ->
            val on = i == selected
            Box(
                Modifier.drawBehind { if (on) raised() }.heightIn(min = 48.dp).selectable(on, role = Role.Tab) {
                    if (!on) view.tick()
                    onSelect(i)
                },
                contentAlignment = Alignment.Center
            ) { TabWords(tab, on, small = tabs.size > 2, Modifier.padding(horizontal = 20.dp)) }
        }
    }
}

@Composable
private fun TabWords(tab: GlassTab, lit: Boolean, small: Boolean, modifier: Modifier) {
    Row(modifier, horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        Text(
            tab.label, color = if (lit) TextPrimary else QuietOnGlass, fontSize = if (small) 13.sp else 14.sp,
            fontWeight = if (lit) FontWeight.SemiBold else FontWeight.Medium,
            maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false)
        )
        if (tab.count != null) Text(
            "${tab.count}", color = QuietOnGlass, fontSize = 12.sp, maxLines = 1, modifier = Modifier.padding(start = 5.dp)
        )
    }
}

private fun DrawScope.raised() {
    val gap = 4.dp.toPx()
    drawRoundRect(
        Color.White.copy(alpha = 0.14f), Offset(gap, gap), Size(size.width - 2 * gap, size.height - 2 * gap), CornerRadius(if (Look.glass) size.height / 2 - gap else 9.dp.toPx())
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
                .then(if (focused) Modifier.border(1.5.dp, accent.readable(), ControlShape) else Modifier)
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

/** How a part of the section looks in the floating bottom bar. */
@Composable
internal fun BarItemLook(label: String, icon: ImageVector, lit: Boolean, accent: Color) {
    val colour = if (lit) lerp(accent.readable(), Color.White, 0.40f) else QuietOnGlass
    // Four words share one row, so very large text stops growing here before it would be cut off
    val words = with(LocalDensity.current) { minOf(11.sp.toDp(), 13.dp).toSp() }
    Column(
        Modifier.padding(horizontal = 2.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(icon, contentDescription = null, tint = colour, modifier = Modifier.size(24.dp))
        Text(
            label, color = colour, fontSize = words, lineHeight = words * 1.27f, maxLines = 1, overflow = TextOverflow.Ellipsis,
            fontWeight = if (lit) FontWeight.SemiBold else FontWeight.Medium
        )
    }
}
