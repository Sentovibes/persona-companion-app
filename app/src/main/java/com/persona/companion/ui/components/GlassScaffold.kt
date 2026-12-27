package com.persona.companion.ui.components

import androidx.compose.ui.graphics.luminance
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.background
import com.persona.companion.ui.theme.AccentBrass
import com.persona.companion.ui.theme.Background
import com.persona.companion.ui.theme.Look
import com.persona.companion.ui.theme.Persona3Blue
import com.persona.companion.ui.theme.Persona5Red
import com.persona.companion.ui.theme.TextPrimary

/** The page behind the glass of the current screen. */
val LocalGlass = staticCompositionLocalOf<GlassSource?> { null }

/** The colour that faintly lights the page, so the glass has something to show. A game's own colour inside a game. */
val LocalPageAccent = staticCompositionLocalOf { AccentBrass }

/** Height the floating section bar takes at the bottom, the system bar included. */
val LocalBottomBarSpace = staticCompositionLocalOf { 0.dp }

/** Room the bars take from the page. Lists read it through [pagePadding]. */
private val LocalPagePadding = compositionLocalOf { PaddingValues(0.dp) }

/** The list's own margin plus the room for the bars, for `contentPadding`: rows start clear of the bars and scroll under them. */
@Composable
fun pagePadding(horizontal: Dp = 16.dp, top: Dp = 16.dp, bottom: Dp = 16.dp): PaddingValues =
    LocalPagePadding.current + PaddingValues(start = horizontal, end = horizontal, top = top, bottom = bottom)

operator fun PaddingValues.plus(other: PaddingValues): PaddingValues = SumOfPaddings(this, other)

private data class SumOfPaddings(val a: PaddingValues, val b: PaddingValues) : PaddingValues {
    override fun calculateTopPadding() = a.calculateTopPadding() + b.calculateTopPadding()
    override fun calculateBottomPadding() = a.calculateBottomPadding() + b.calculateBottomPadding()
    override fun calculateLeftPadding(layoutDirection: LayoutDirection) =
        a.calculateLeftPadding(layoutDirection) + b.calculateLeftPadding(layoutDirection)
    override fun calculateRightPadding(layoutDirection: LayoutDirection) =
        a.calculateRightPadding(layoutDirection) + b.calculateRightPadding(layoutDirection)
}

/**
 * A screen with glass bars. [topBar] holds a [GlassTopBar] and whatever stays with it (tabs, a search field); the page
 * fills the whole screen and slides under it. Lists take [pagePadding]; anything else takes the padding [content] gets.
 *
 * With a keyboard or remote the page stops at the bars instead, or the focused row could hide under one.
 */
@Composable
fun GlassScaffold(
    topBar: @Composable ColumnScope.() -> Unit,
    accent: Color = LocalPageAccent.current,
    content: @Composable (PaddingValues) -> Unit
) {
    val glass = LocalGlass.current ?: rememberGlassSource()
    val barBelow = LocalBottomBarSpace.current
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    CompositionLocalProvider(LocalGlass provides glass, LocalPageAccent provides accent) {
        Scaffold(
            containerColor = Background,
            topBar = {
                // Taps and swipes that start on the bar stay on the bar
                Column(
                    Modifier.fillMaxWidth().glassEdge(glass).pointerInput(Unit) { detectTapGestures { } },
                    content = topBar
                )
            }
        ) { bars ->
            val room = if (barBelow > 0.dp) bars + PaddingValues(bottom = barBelow) else bars
            val none = PaddingValues(0.dp)
            Box(Modifier.fillMaxSize().glassSource(glass).pageLight(accent).then(if (byKeys) Modifier.padding(room) else Modifier)) {
                val inner = if (byKeys) none else room
                // Glass on the page itself would have to show itself, so there it turns solid
                CompositionLocalProvider(LocalPagePadding provides inner, LocalGlass provides null) { content(inner) }
            }
        }
    }
}

/** Yellow is far brighter than blue or red at the same strength, so it gets less. */
private fun lightOf(accent: Color, factor: Float): Float = (0.46f - accent.luminance() * 0.55f).coerceIn(0.18f, 0.40f) * factor

/** The page colour with a breath of [accent] in two corners. Outside a game it is Persona 3 blue and Persona 5 red. */
private fun Modifier.pageLight(accent: Color): Modifier = if (!Look.glass) background(Background) else drawWithCache {
    val light = Look.recipe.pageLight
    val reach = size.maxDimension * 0.62f
    val noGame = accent == AccentBrass
    val first = if (noGame) Persona3Blue else accent
    val second = if (noGame) Persona5Red else accent
    val above = Brush.radialGradient(
        0f to first.copy(alpha = lightOf(first, light)), 1f to first.copy(alpha = 0f), center = Offset(size.width * 0.12f, 0f), radius = reach.coerceAtLeast(1f)
    )
    val below = Brush.radialGradient(
        0f to second.copy(alpha = lightOf(second, light) * 0.8f), 1f to second.copy(alpha = 0f), center = Offset(size.width * 0.95f, size.height), radius = reach.coerceAtLeast(1f)
    )
    onDrawBehind {
        drawRect(Background)
        drawRect(above)
        drawRect(below)
    }
}

/** Floating back button, title, and the actions sharing one piece of glass. */
@Composable
fun GlassTopBar(
    title: @Composable () -> Unit,
    onBack: (() -> Unit)? = null,
    actions: (@Composable RowScope.() -> Unit)? = null
) {
    Row(
        Modifier
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.systemBars.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Top))
            .heightIn(min = 64.dp)
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (onBack != null) GlassBackButton(onBack)
        Box(Modifier.weight(1f)) {
            // Each line as tall as its own text: many titles have the game in small print below
            ProvideTextStyle(MaterialTheme.typography.titleLarge.copy(lineHeight = TextUnit.Unspecified), title)
        }
        if (actions != null) Row(
            Modifier.glassHere(reading = true, bare = true).heightIn(min = 48.dp),
            verticalAlignment = Alignment.CenterVertically,
            content = actions
        )
    }
}

/** A name as the title. Next to many buttons it gets smaller before a word would break in two. */
@Composable
fun GlassTitle(name: String) {
    val measurer = rememberTextMeasurer()
    val style = LocalTextStyle.current
    BoxWithConstraints {
        val room = constraints.maxWidth
        val size = remember(name, room, style, LocalDensity.current) {
            val widest = name.split(Regex("(?<=[ -])")).maxOf { measurer.measure(it.trim(), style).size.width }
            style.fontSize * (room / (widest + 1f)).coerceIn(0.6f, 1f)
        }
        Text(name, color = TextPrimary, style = style, fontSize = size, modifier = Modifier.asHeading())
    }
}
