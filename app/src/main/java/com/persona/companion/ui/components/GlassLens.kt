package com.persona.companion.ui.components

import android.graphics.RenderEffect
import android.graphics.RuntimeShader
import android.os.Build
import android.view.View
import androidx.annotation.RequiresApi
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.MutatorMutex
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.systemGestureExclusion
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.center
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.util.lerp
import com.persona.companion.ui.theme.Look
import com.persona.companion.ui.theme.readable
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt

/*
 * Choices side by side in one piece of glass. A lighter part marks the chosen one. Hold it and it lifts off as a clear lens
 * that follows the finger, enlarging and colouring what is under it; let go and it settles on the nearest choice. A tap
 * sends it over by itself.
 *
 * What shows in the lens is a second, coloured copy of the choices with the page behind it. It exists only while the lens is up.
 */

/** Where the lens is. [place] counts in choices from the first, [lift] is 0 lying in the bar and 1 up as a lens. */
@Stable
class LensState(start: Float) {
    internal var place by mutableFloatStateOf(start)
        private set

    /** Choices per second. */
    internal var speed by mutableFloatStateOf(0f)
        private set

    internal val lift = Animatable(0f)
    internal var held by mutableStateOf(false)
    internal val up by derivedStateOf { lift.value > 0.01f }

    private var target by mutableFloatStateOf(start)
    private val driver = MutatorMutex()

    internal fun jump(to: Float) {
        place = to
        target = to
        speed = 0f
    }

    internal fun aim(at: Float) { target = at }

    /**
     * One spring for the whole drag. The finger moves its far end; starting a new animation for every move would hold the
     * lens back, since an animation only gets going a frame after its start.
     */
    internal suspend fun follow() = driver.mutate {
        while (true) {
            swing(stiffness = 2000f, damping = 0.85f)
            val reached = target
            snapshotFlow { target }.first { it != reached }
        }
    }

    internal suspend fun rise() = lift.animateTo(1f, spring(0.55f, 600f))

    /** Goes over to [to] by itself, as a lens when it is not there yet, and lies down on arrival. Stays down if not [asLens]. */
    internal suspend fun settle(to: Float, asLens: Boolean = true) = driver.mutate {
        target = to
        coroutineScope {
            val rise = launch { if (asLens && abs(place - to) > 0.3f && lift.value < 0.8f) lift.animateTo(0.8f, spring(1f, 1500f)) }
            var landing = false
            fun land() {
                if (landing) return
                landing = true
                rise.cancel()
                launch { lift.animateTo(0f, spring(1f, 420f)) }
            }
            swing(stiffness = 380f, damping = 0.78f) { if (abs(place - to) < 0.1f) land() }
            land()
        }
    }

    /** Lets the spring work until the lens lies still on the [target], wherever that goes meanwhile. */
    private suspend fun swing(stiffness: Float, damping: Float, onFrame: () -> Unit = {}) {
        val pace = currentCoroutineContext()[MotionDurationScale]?.scaleFactor ?: 1f
        var last = -1L
        while (pace > 0f && (abs(place - target) > 0.002f || abs(speed) > 0.02f)) {
            withFrameNanos { frame ->
                val passed = if (last < 0) 0.008f else ((frame - last) / 1e9f).coerceAtMost(0.05f)
                last = frame
                // In steps of a millisecond, which keeps a stiff spring steady on slow frames
                var left = passed / pace
                while (left > 0f) {
                    val step = minOf(left, 0.001f)
                    speed += (stiffness * (target - place) - 2f * damping * sqrt(stiffness) * speed) * step
                    place += speed * step
                    left -= step
                }
            }
            onFrame()
        }
        jump(target)
    }
}

/** A lens lying on [selected]. */
@Composable
fun rememberLensState(selected: Int): LensState = remember { LensState(selected.coerceAtLeast(0).toFloat()) }

/**
 * [look] draws choice `index`, coloured when `lit`, and must not be clickable itself. [selected] is -1 when nothing is chosen.
 * [room] is how far the lens may stand out above and below, [veil] what already dims the page there, and [rest] how light the
 * chosen part is.
 */
@Composable
internal fun GlassChoices(
    count: Int,
    selected: Int,
    onSelect: (Int) -> Unit,
    source: GlassSource,
    height: Dp,
    room: Dp,
    rest: Float,
    modifier: Modifier = Modifier,
    veil: Brush? = null,
    accent: Color = LocalPageAccent.current,
    lens: LensState = rememberLensState(selected),
    look: @Composable BoxScope.(index: Int, lit: Boolean) -> Unit
) {
    val view = LocalView.current
    val mirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val now by rememberUpdatedState(selected)
    val choose by rememberUpdatedState(onSelect)
    val shown by animateFloatAsState(if (selected >= 0 || lens.held) 1f else 0f, label = "chosen")
    val optics = remember { LensOptics(lens, count, mirrored, room, rest) }.also { it.count = count; it.mirrored = mirrored }

    // In the normal look the lighter part only slides over
    val glassy = Look.glass
    LaunchedEffect(selected) { if (selected >= 0 && !lens.held) lens.settle(selected.toFloat(), asLens = glassy) }

    Box(
        modifier
            .offset { IntOffset(optics.lean(this), 0) }
            .then(if (!glassy) Modifier else Modifier.systemGestureExclusion().pointerInput(count, mirrored) {
                coroutineScope {
                    val moves = LensMoves(this, lens, view)
                    awaitEachGesture {
                        fun at(change: PointerInputChange): Float {
                            val spot = change.position.x / (size.width.toFloat() / count) - 0.5f
                            return if (mirrored) count - 1 - spot else spot
                        }
                        val down = awaitFirstDown(requireUnconsumed = false)
                        moves.press(at(down), now, count)
                        val start = awaitHorizontalTouchSlopOrCancellation(down.id) { change, _ -> change.consume() }
                        if (start == null) {
                            // A tap, which the choice itself answers, or a list that started to scroll with the finger still down
                            val tapped = currentEvent.changes.none { it.pressed }
                            moves.letGo(if (tapped) moves.nearest(count) else now, now = { now })
                            return@awaitEachGesture
                        }
                        moves.follow(at(start), count)
                        val finished = horizontalDrag(start.id) { change ->
                            change.consume()
                            moves.follow(at(change), count)
                        }
                        val to = if (finished) moves.nearest(count) else now
                        moves.letGo(to, now = { now })
                        if (to != now && to >= 0) choose(to)
                    }
                }
            })
    ) {
        Row(
            Modifier
                .glass(source, ControlShape, Look.recipe.words)
                .drawBehind { with(optics) { glow(Offset.Zero, size); lyingDown(shown) } }
                .selectableGroup()
        ) {
            repeat(count) { i ->
                val touch = remember { MutableInteractionSource() }
                val focused by touch.collectIsFocusedAsState()
                Box(
                    Modifier
                        .weight(1f)
                        .heightIn(min = height)
                        .then(if (focused) Modifier.border(1.5.dp, accent.readable(), ControlShape) else Modifier)
                        .selectable(i == selected, touch, indication = null, role = Role.Tab) {
                            if (i != selected) view.tick()
                            onSelect(i)
                        },
                    contentAlignment = Alignment.Center
                ) { look(i, i == selected && !lens.up) }
            }
        }
        if (lens.up) Box(
            Modifier
                .matchParentSize()
                .layout { measurable, bar ->
                    val x = SIDE.roundToPx()
                    val y = room.roundToPx()
                    val placeable = measurable.measure(Constraints.fixed(bar.maxWidth + 2 * x, bar.maxHeight + 2 * y))
                    layout(bar.maxWidth, bar.maxHeight) { placeable.place(-x, -y) }
                }
                .clearAndSetSemantics { }
                .through(optics)
                .sharpPage(source)
                .drawBehind { if (veil != null) drawRect(veil) }
                .padding(horizontal = SIDE, vertical = room)
        ) {
            Row(
                Modifier.matchParentSize().glass(source, ControlShape, Look.recipe.words).drawBehind { with(optics) { glow(Offset.Zero, size); film() } }
            ) {
                repeat(count) { i -> Box(Modifier.weight(1f).fillMaxHeight(), contentAlignment = Alignment.Center) { look(i, true) } }
            }
        }
    }
}

/** How far to the sides the lens may leave the bar. */
private val SIDE = 40.dp

/** What the finger does to the lens. */
private class LensMoves(val scope: CoroutineScope, val lens: LensState, val view: View) {
    private var moving: Job? = null
    private var over = -1

    /** Under a finger that stays, the lens comes up: at once on the chosen part, after a moment elsewhere so a tap stays a tap. */
    fun press(at: Float, selected: Int, count: Int) {
        over = at.roundToInt().coerceIn(0, count - 1)
        start(over.toFloat(), wait = if (over == selected) 0L else 140L, none = selected < 0)
    }

    private fun start(at: Float, wait: Long = 0L, none: Boolean = false) {
        moving?.cancel()
        moving = scope.launch {
            delay(wait)
            lens.held = true
            if (none && !lens.up) lens.jump(at) else lens.aim(at)
            launch { lens.rise() }
            lens.follow()
        }
    }

    fun follow(at: Float, count: Int) {
        // Past the last choice it gives a little and holds back
        val last = count - 1f
        val to = when {
            at < 0f -> at.coerceAtLeast(-1f) * 0.22f
            at > last -> last + (at - last).coerceAtMost(1f) * 0.22f
            else -> at
        }
        val nearest = to.roundToInt().coerceIn(0, count - 1)
        if (nearest != over) view.tick()
        over = nearest
        if (lens.held) lens.aim(to) else {
            lens.held = true
            start(to)
        }
    }

    /** The choice under the finger, not under the lens, which may still be on its way. */
    fun nearest(count: Int) = over.coerceIn(0, count - 1)

    fun letGo(to: Int, now: (() -> Int)? = null) {
        moving?.cancel()
        lens.held = false
        moving = scope.launch {
            if (to < 0) {
                lens.lift.animateTo(0f)
                return@launch
            }
            lens.settle(to.toFloat())
            // Nobody took the choice: back to the one that holds
            val holds = now?.invoke() ?: return@launch
            if (holds != to && holds >= 0) lens.settle(holds.toFloat())
        }
    }
}

/** The shape of the lens and the light around it, in the pixels of the bar. Read while drawing, so nothing recomposes. */
private class LensOptics(val lens: LensState, var count: Int, var mirrored: Boolean, val room: Dp, val rest: Float) {
    private val lift get() = lens.lift.value.coerceIn(0f, 1.2f)

    /** Choices per second; positive to the right. */
    private val speed get() = if (mirrored) -lens.speed else lens.speed

    private fun centre(bar: Size): Float {
        val place = if (mirrored) count - 1 - lens.place else lens.place
        return (place + 0.5f) * bar.width / count
    }

    /** 0 while it stands still, 1 when it is swept along. */
    private fun Density.sweep(bar: Size): Float {
        val s = (abs(speed) * bar.width / count / (850f * density)).coerceIn(0f, 1f)
        return s * s * (3f - 2f * s) * lift.coerceAtMost(1f)
    }

    /** The bar gives way a little in the direction the lens is pulled. */
    fun lean(density: Density): Int = with(density) {
        (4.dp.toPx() * (speed / 7f).coerceIn(-1f, 1f) * lift.coerceAtMost(1f)).roundToInt()
    }

    /** Round and higher than the bar when it stands, long and flat when it moves, a pill inside the bar when it rests. */
    fun Density.outline(bar: Size, origin: Offset = Offset.Zero): RoundRect {
        val each = bar.width / count
        val gap = 4.dp.toPx()
        val sweep = sweep(bar)
        val width = lerp(each - 2 * gap, each * lerp(1.02f, 1.42f, sweep), lift)
        val height = lerp(bar.height - 2 * gap, bar.height + room.toPx() * lerp(1.6f, 0.2f, sweep), lift)
        val small = minOf(width, height)
        val resting = if (Look.glass) small / 2 else 9.dp.toPx()
        val radius = lerp(resting, small * lerp(0.42f, 0.5f, sweep), lift.coerceAtMost(1f))
        val x = centre(bar).coerceIn(0f, bar.width) + origin.x
        val y = bar.height / 2 + origin.y
        return RoundRect(x - width / 2, y - height / 2, x + width / 2, y + height / 2, CornerRadius(radius))
    }

    /** The light the lens throws along the bar. */
    fun DrawScope.glow(at: Offset, bar: Size) {
        val strength = 0.15f * lift.coerceAtMost(1f)
        if (strength < 0.005f) return
        val x = at.x + centre(bar)
        val reach = maxOf(bar.width / count * 1.7f, 1f)
        drawRoundRect(
            Brush.radialGradient(
                listOf(Color.White.copy(alpha = strength), Color.Transparent), Offset(x, at.y + bar.height / 2), reach
            ),
            at, bar, CornerRadius(bar.height / 2)
        )
    }

    /** The chosen part while no lens is up. */
    fun DrawScope.lyingDown(shown: Float) {
        if (lens.up || shown <= 0f) return
        val pill = outline(size)
        drawRoundRect(
            Color.White.copy(alpha = rest * shown), Offset(pill.left, pill.top), Size(pill.width, pill.height), pill.topLeftCornerRadius
        )
    }

    /** Lightens all the lens can reach. Lying down it matches the resting part, so nothing jumps when one replaces the other. */
    fun DrawScope.film() {
        val pad = Offset(SIDE.toPx(), room.toPx())
        drawRect(
            Color.White.copy(alpha = lerp(rest, 0.08f, strength())), Offset(-pad.x, -pad.y), Size(size.width + 2 * pad.x, size.height + 2 * pad.y)
        )
    }

    fun zoom() = 1f + 0.13f * lift
    fun strength() = lift.coerceAtMost(1f)
}

/** Shows the coloured copy through the lens only: enlarged, bent at the rim, with a bright line and a shadow around it. */
@Composable
private fun Modifier.through(optics: LensOptics): Modifier {
    val context = LocalContext.current
    val shader = remember { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && canBlur(context)) lensShader() else null }
    fun Density.lensIn(area: Size): RoundRect {
        val pad = Offset(SIDE.toPx(), optics.room.toPx())
        return with(optics) { outline(Size(area.width - 2 * pad.x, area.height - 2 * pad.y), pad) }
    }
    val around = drawWithContent {
        val lens = lensIn(size)
        val path = Path().apply { addRoundRect(lens) }
        shadow(lens, path, optics.strength())
        if (shader != null) drawContent()
        else clipPath(path) { scale(optics.zoom(), lens.center) { this@drawWithContent.drawContent() } }
        rim(lens, optics.strength())
    }
    if (shader == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return around
    return around.graphicsLayer {
        renderEffect = magnify(shader, lensIn(size), optics.zoom(), optics.strength(), density).asComposeRenderEffect()
    }
}

private fun DrawScope.shadow(lens: RoundRect, inside: Path, strength: Float) {
    if (strength < 0.01f) return
    val paint = Paint().asFrameworkPaint().apply {
        isAntiAlias = true
        color = android.graphics.Color.BLACK
        setShadowLayer(10.dp.toPx(), 0f, 3.dp.toPx(), Color.Black.copy(alpha = 0.40f * strength).toArgb())
    }
    clipPath(inside, ClipOp.Difference) {
        drawIntoCanvas {
            it.nativeCanvas.drawRoundRect(
                lens.left, lens.top, lens.right, lens.bottom, lens.topLeftCornerRadius.x, lens.topLeftCornerRadius.y, paint
            )
        }
    }
}

/** Brightest where the light comes in at the top left, and again where it leaves. */
private fun DrawScope.rim(lens: RoundRect, strength: Float) {
    val line = 1.2.dp.toPx()
    drawRoundRect(
        Brush.linearGradient(
            0f to Color.White.copy(alpha = 0.75f * strength), 0.45f to Color.White.copy(alpha = 0.22f * strength),
            1f to Color.White.copy(alpha = 0.55f * strength),
            start = Offset(lens.left, lens.top), end = Offset(lens.right, lens.bottom)
        ),
        Offset(lens.left + line / 2, lens.top + line / 2), Size(lens.width - line, lens.height - line),
        CornerRadius((lens.topLeftCornerRadius.x - line / 2).coerceAtLeast(0f)), style = Stroke(line)
    )
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
private fun lensShader(): RuntimeShader? = try {
    RuntimeShader(MAGNIFY)
} catch (_: RuntimeException) {
    null // A graphics driver that refuses it still gets the plain enlarged copy
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
private fun magnify(shader: RuntimeShader, lens: RoundRect, zoom: Float, strength: Float, density: Float): RenderEffect {
    val band = minOf(lens.width / 3f, lens.height / 3f, 16f * density)
    shader.setFloatUniform("middle", lens.center.x, lens.center.y)
    shader.setFloatUniform("reach", lens.width / 2, lens.height / 2)
    shader.setFloatUniform("radius", lens.topLeftCornerRadius.x)
    shader.setFloatUniform("band", band)
    shader.setFloatUniform("shift", band * 1.3f * strength * Look.recipe.bend)
    shader.setFloatUniform("zoom", zoom)
    return RenderEffect.createRuntimeShaderEffect(shader, "page")
}

/** Everything nearer to the middle than it looks, the rim more so, and nothing at all outside the lens. */
private const val MAGNIFY = """
uniform shader page;
uniform float2 middle;
uniform float2 reach;
uniform float radius;
uniform float band;
uniform float shift;
uniform float zoom;

float outside(float2 p) {
    float2 q = abs(p - middle) - reach + radius;
    return min(max(q.x, q.y), 0.0) + length(max(q, float2(0.0))) - radius;
}

half4 main(float2 p) {
    float depth = -outside(p);
    if (depth < -0.5) return half4(0.0);
    float t = clamp(1.0 - depth / band, 0.0, 1.0);
    float2 slope = float2(outside(p + float2(1.0, 0.0)) - outside(p - float2(1.0, 0.0)),
                          outside(p + float2(0.0, 1.0)) - outside(p - float2(0.0, 1.0)));
    float2 outward = slope / max(length(slope), 0.0001);
    float2 pull = outward * (1.0 - sqrt(max(1.0 - t * t, 0.0))) * shift;
    float2 from = middle + (p - middle) / zoom;
    half4 colour = page.eval(from - pull);
    colour.r = page.eval(from - pull * 1.10).r;
    colour.b = page.eval(from - pull * 0.90).b;
    return colour * half(clamp(depth + 0.5, 0.0, 1.0));
}
"""
