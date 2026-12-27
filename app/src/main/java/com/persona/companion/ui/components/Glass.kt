package com.persona.companion.ui.components

import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.addOutline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ClipOp
import android.app.ActivityManager
import android.content.Context
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.os.PowerManager
import android.view.View
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.LinearGradientShader
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.draw
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.GlobalPositionAwareModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.node.invalidateDraw
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.persona.companion.ui.theme.Background
import com.persona.companion.ui.theme.GlassRecipe
import com.persona.companion.ui.theme.Hairline
import com.persona.companion.ui.theme.Look
import com.persona.companion.ui.theme.Surface
import com.persona.companion.ui.theme.SurfaceRaised

/*
 * Glass for the bars and floating controls. It shows the page behind it, blurred, bent along the edge like the rim of a
 * lens, with a bright line where the light catches. Cards and anything else that is read stay solid.
 *
 * The page puts [glassSource] on its content and [glass] on what floats above it. Never put glass inside its own source.
 *
 * Android 13+: blur and bend. Android 12: blur. Older phones, battery saver and low-memory phones: an almost solid bar.
 * How strong all this is, or whether there is any, is up to [Look].
 */

/** What a piece of glass looks through: everything drawn by the element with [glassSource]. */
@Stable
class GlassSource internal constructor(internal val live: Boolean) {
    /** The page as it was last drawn. A RenderNode on Android 12+, never set below it. */
    internal var page: Any? = null
    internal var position = Offset.Zero
}

@Composable
fun rememberGlassSource(): GlassSource {
    val context = LocalContext.current
    val glass = Look.glass
    return remember(context, glass) { GlassSource(glass && canBlur(context)) }
}

internal fun canBlur(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return false
    val saving = (context.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isPowerSaveMode == true
    val lowMemory = (context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.isLowRamDevice == true
    return !saving && !lowMemory
}

/** Makes this element what the glass above it shows. It has to paint its whole area, or the glass shows holes. */
fun Modifier.glassSource(source: GlassSource): Modifier = if (source.live) this then SourceElement(source) else this

/** The body of a glass control. [tint] is how much of the dark page colour is mixed in, for the text on top. Flat in the normal look. */
fun Modifier.glass(source: GlassSource, shape: Shape = CircleShape, tint: Float = Look.recipe.icons): Modifier {
    if (!Look.glass) return background(SurfaceRaised, shape).border(1.dp, Hairline, shape)
    val lifted = softShadow(shape)
    val backdrop = if (source.live) lifted then BackdropElement(source, shape) else lifted
    return backdrop.glassBody(shape, if (source.live) tint else 0.96f)
}

/** Where the page slides under the top bar: blurred and dimmed at the screen's edge, clear again [reach] below the bar. */
fun Modifier.glassEdge(source: GlassSource, reach: Dp = 20.dp): Modifier {
    if (!Look.glass) return background(Surface)
    val backdrop = if (source.live) this then BackdropElement(source, null, reach) else this
    val dark = if (source.live) Look.recipe.edge else 0.97f
    return backdrop.drawWithCache {
        val height = size.height + reach.toPx()
        val brush = Brush.verticalGradient(
            0f to Background.copy(alpha = dark),
            (size.height / height) to Background.copy(alpha = dark * 0.84f),
            1f to Background.copy(alpha = 0f),
            startY = 0f, endY = height
        )
        onDrawBehind { drawRect(brush, size = Size(size.width, height)) }
    }
}

/** The page behind this element as it is, not blurred. */
internal fun Modifier.sharpPage(source: GlassSource): Modifier =
    if (source.live) this then BackdropElement(source, null, sharp = true) else this

/** A wide, soft shadow. Cut out under the glass itself, which would otherwise look dirty. */
private fun Modifier.softShadow(shape: Shape): Modifier = drawWithCache {
    val outline = shape.createOutline(size, layoutDirection, this)
    val radius = cornerOf(shape, size, layoutDirection, this)
    val inside = Path().apply { addOutline(outline) }
    val shadow = Paint().asFrameworkPaint().apply {
        isAntiAlias = true
        color = android.graphics.Color.BLACK
        setShadowLayer(16.dp.toPx(), 0f, 6.dp.toPx(), Color.Black.copy(alpha = 0.50f).toArgb())
    }
    onDrawBehind {
        clipPath(inside, ClipOp.Difference) {
            drawIntoCanvas { it.nativeCanvas.drawRoundRect(0f, 0f, size.width, size.height, radius, radius, shadow) }
        }
    }
}

/** Tint, a soft light from above and the rim: brightest top left, faint along the sides, back again bottom right. */
private fun Modifier.glassBody(shape: Shape, tint: Float, light: Float = Look.recipe.rim): Modifier = drawWithCache {
    val outline = shape.createOutline(size, layoutDirection, this)
    val line = 1.dp.toPx()
    val radius = cornerOf(shape, size, layoutDirection, this)
    val sheen = Brush.verticalGradient(
        0f to Color.White.copy(alpha = 0.13f), 0.4f to Color.White.copy(alpha = 0.03f), 1f to Color.White.copy(alpha = 0.05f)
    )
    val rim = Brush.linearGradient(
        0f to Color.White.copy(alpha = 0.55f * light), 0.42f to Color.White.copy(alpha = 0.10f * light), 1f to Color.White.copy(alpha = 0.32f * light),
        start = Offset.Zero, end = Offset(size.width, size.height)
    )
    onDrawBehind {
        if (size.minDimension <= line) return@onDrawBehind
        drawOutlineOf(outline, SurfaceRaised.copy(alpha = tint))
        drawOutlineOf(outline, sheen)
        drawRoundRect(
            rim, Offset(line / 2, line / 2), Size(size.width - line, size.height - line),
            CornerRadius((radius - line / 2).coerceAtLeast(0f)), style = Stroke(line)
        )
    }
}

private fun DrawScope.drawOutlineOf(outline: Outline, color: Color) =
    drawOutlineOf(outline, SolidColor(color))

private fun DrawScope.drawOutlineOf(outline: Outline, brush: Brush) {
    when (outline) {
        is Outline.Rectangle -> drawRect(brush)
        is Outline.Rounded -> drawRoundRect(brush, cornerRadius = outline.roundRect.topLeftCornerRadius)
        is Outline.Generic -> drawPath(outline.path, brush)
    }
}

/** Glass comes in one corner size per piece, so the first corner speaks for all four. */
private fun cornerOf(
    shape: Shape, size: Size, direction: LayoutDirection, density: Density
): Float = when (val outline = shape.createOutline(size, direction, density)) {
    is Outline.Rounded -> outline.roundRect.topLeftCornerRadius.x
    else -> 0f
}

// ── Recording the page ───────────────────────────────────────────────────────

private data class SourceElement(val source: GlassSource) : ModifierNodeElement<SourceNode>() {
    override fun create() = SourceNode(source)
    override fun update(node: SourceNode) {
        if (node.source !== source) {
            node.forget()
            node.source = source
            node.invalidateDraw()
        }
    }
    override fun InspectorInfo.inspectableProperties() { name = "glassSource" }
}

private class SourceNode(var source: GlassSource) : Modifier.Node(), DrawModifierNode, GlobalPositionAwareModifierNode {
    override fun onGloballyPositioned(coordinates: LayoutCoordinates) { source.position = coordinates.positionInRoot() }

    override fun ContentDrawScope.draw() {
        val canvas = drawContext.canvas.nativeCanvas
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || !canvas.isHardwareAccelerated || size.isEmpty()) drawContent()
        else recordPage(canvas)
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private fun ContentDrawScope.recordPage(canvas: android.graphics.Canvas) {
        val page = source.page as? RenderNode ?: RenderNode("glassPage").also { source.page = it }
        page.setPosition(0, 0, size.width.toInt(), size.height.toInt())
        val recording = page.beginRecording()
        try {
            draw(this, layoutDirection, Canvas(recording), size) { this@recordPage.drawContent() }
        } finally {
            page.endRecording()
        }
        canvas.drawRenderNode(page)
    }

    fun forget() { source.page = null }
    override fun onDetach() = forget()
}

// ── Drawing the page into the glass ──────────────────────────────────────────

/** With a [shape] this is a lens. Without one it is the strip where the page fades out under the top bar, or the page itself if [sharp]. */
private data class BackdropElement(
    val source: GlassSource, val shape: Shape?, val reach: Dp = 0.dp, val sharp: Boolean = false, val recipe: GlassRecipe = Look.recipe
) : ModifierNodeElement<BackdropNode>() {
    override fun create() = BackdropNode(source, shape, reach, sharp, recipe)
    override fun update(node: BackdropNode) {
        node.recipe = recipe
        node.source = source; node.shape = shape; node.reach = reach; node.sharp = sharp
        node.stale = true
        node.invalidateDraw()
    }
    override fun InspectorInfo.inspectableProperties() { name = "glass" }
}

private class BackdropNode(var source: GlassSource, var shape: Shape?, var reach: Dp, var sharp: Boolean, var recipe: GlassRecipe) :
    Modifier.Node(), DrawModifierNode, GlobalPositionAwareModifierNode, CompositionLocalConsumerModifierNode {

    private var lens: Any? = null
    private var lensSize = Size.Zero
    private var position = Offset.Zero
    private var view: View? = null
    var stale = true

    /** The page can change without this element drawing again (a list scrolling), so every frame shows it afresh. */
    private val beforeFrame = ViewTreeObserver.OnPreDrawListener {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) showPage()
        true
    }

    override fun onAttach() {
        view = currentValueOf(LocalView).also { it.viewTreeObserver.addOnPreDrawListener(beforeFrame) }
    }

    override fun onDetach() {
        view?.viewTreeObserver?.removeOnPreDrawListener(beforeFrame)
        view = null
        lens = null
    }

    override fun onGloballyPositioned(coordinates: LayoutCoordinates) {
        val now = coordinates.positionInRoot()
        if (now != position) {
            position = now
            invalidateDraw()
        }
    }

    override fun ContentDrawScope.draw() {
        val canvas = drawContext.canvas.nativeCanvas
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && canvas.isHardwareAccelerated && size.minDimension >= 2f) drawLens()
        drawContent()
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private fun ContentDrawScope.drawLens() {
        val extra = if (shape == null) reach.toPx() else 0f
        val area = Size(size.width, size.height + extra)
        val node = lens as? RenderNode ?: RenderNode("glass").also { lens = it; stale = true }
        if (stale || area != lensSize) {
            stale = false
            lensSize = area
            node.setPosition(0, 0, area.width.toInt(), area.height.toInt())
            val shape = shape
            if (shape == null) node.setRenderEffect(if (sharp) null else softBlur((recipe.blur + 3f).dp.toPx()))
            else {
                val radius = cornerOf(shape, area, layoutDirection, this)
                node.setRenderEffect(lensEffect(area, radius, density, recipe))
                // The shader fades its own edge; without it the outline does the cutting
                val outline = android.graphics.Outline().apply { setRoundRect(0, 0, area.width.toInt(), area.height.toInt(), radius) }
                node.setOutline(outline)
                node.setClipToOutline(true)
            }
        }
        showPage()
        if (!node.hasDisplayList()) return
        drawIntoCanvas { canvas ->
            if (shape != null || sharp) {
                canvas.nativeCanvas.drawRenderNode(node)
                return@drawIntoCanvas
            }
            canvas.saveLayer(Rect(Offset.Zero, area), Paint())
            canvas.nativeCanvas.drawRenderNode(node)
            canvas.drawRect(Rect(Offset.Zero, area), Paint().apply {
                blendMode = BlendMode.DstIn
                shader = LinearGradientShader(
                    Offset.Zero, Offset(0f, area.height),
                    listOf(Color.Black, Color.Black, Color.Transparent), listOf(0f, size.height / area.height, 1f)
                )
            })
            canvas.restore()
        }
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private fun showPage() {
        val node = lens as? RenderNode ?: return
        val page = source.page as? RenderNode ?: return
        if (!page.hasDisplayList() || lensSize.minDimension < 2f) return
        val canvas = node.beginRecording()
        try {
            canvas.drawColor(Background.toArgb())
            canvas.translate(source.position.x - position.x, source.position.y - position.y)
            canvas.drawRenderNode(page)
        } finally {
            node.endRecording()
        }
    }
}

// ── The optics ───────────────────────────────────────────────────────────────

@RequiresApi(Build.VERSION_CODES.S)
private fun softBlur(radius: Float) = RenderEffect.createBlurEffect(radius, radius, Shader.TileMode.CLAMP)

@RequiresApi(Build.VERSION_CODES.S)
private fun lensEffect(size: Size, radius: Float, density: Float, recipe: GlassRecipe): RenderEffect {
    val vivid = RenderEffect.createColorFilterEffect(ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(recipe.vivid) }), softBlur(recipe.blur * density))
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return vivid
    return try {
        bend(vivid, size, radius, density, recipe.bend)
    } catch (_: RuntimeException) {
        vivid // A graphics driver that refuses the shader still gets clean blurred glass
    }
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
private fun bend(picture: RenderEffect, size: Size, radius: Float, density: Float, factor: Float): RenderEffect {
    val band = minOf(size.minDimension / 3f, 18f * density)
    val shader = RuntimeShader(BEND).apply {
        setFloatUniform("size", size.width, size.height)
        setFloatUniform("radius", radius)
        setFloatUniform("band", band)
        setFloatUniform("shift", band * 1.25f * factor)
    }
    return RenderEffect.createChainEffect(RenderEffect.createRuntimeShaderEffect(shader, "page"), picture)
}

/** Inside the rim the glass shows the page from further in, most at the very edge, so shapes stretch along the outline. */
private const val BEND = """
uniform shader page;
uniform float2 size;
uniform float radius;
uniform float band;
uniform float shift;

float outside(float2 p) {
    float2 q = abs(p - size * 0.5) - size * 0.5 + radius;
    return min(max(q.x, q.y), 0.0) + length(max(q, float2(0.0))) - radius;
}

half4 main(float2 p) {
    float depth = -outside(p);
    float t = clamp(1.0 - depth / band, 0.0, 1.0);
    float2 slope = float2(outside(p + float2(1.0, 0.0)) - outside(p - float2(1.0, 0.0)),
                          outside(p + float2(0.0, 1.0)) - outside(p - float2(0.0, 1.0)));
    float2 outward = slope / max(length(slope), 0.0001);
    float2 pull = outward * (1.0 - sqrt(max(1.0 - t * t, 0.0))) * shift;
    half4 colour = page.eval(p - pull);
    colour.r = page.eval(p - pull * 1.08).r;
    colour.b = page.eval(p - pull * 0.92).b;
    return colour * half(clamp(depth + 0.5, 0.0, 1.0));
}
"""
