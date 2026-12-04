package com.persona.companion.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import java.util.concurrent.ConcurrentHashMap

private const val MIN_TEXT_CONTRAST = 4.5f

private val readableColors = ConcurrentHashMap<Color, Color>()

private fun contrast(a: Color, b: Color): Float {
    val first = a.luminance() + 0.05f
    val second = b.luminance() + 0.05f
    return if (first > second) first / second else second / first
}

/**
 * This color for text: the same hue, lightened only as far as 4.5:1 needs on the lightest surface
 * and on a badge tinted with the color itself.
 */
fun Color.readable(): Color {
    readableColors[this]?.let { return it }
    val badge = copy(alpha = 0.22f).compositeOver(SurfaceCard)
    var result = this
    var step = 0
    while (step < 20 && (contrast(result, SurfaceRaised) < MIN_TEXT_CONTRAST || contrast(result, badge) < MIN_TEXT_CONTRAST)) {
        step++
        result = lerp(this, Color.White, step * 0.05f)
    }
    readableColors[this] = result
    return result
}

/** Text color for content drawn on top of this color. */
fun Color.onColor(): Color {
    val fill = compositeOver(SurfaceCard)
    return if (contrast(fill, Color.White) >= contrast(fill, Background)) Color.White else Background
}
