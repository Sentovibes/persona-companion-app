package com.persona.companion.ui.theme

import androidx.compose.foundation.Indication
import androidx.compose.foundation.IndicationInstance
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.material.ripple.RippleAlpha
import androidx.compose.material.ripple.RippleTheme
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.remember
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp

/** A light ring on a dark one, so focus shows on both dark surfaces and series colors. */
fun DrawScope.drawFocusRing() {
    ring(Background, 4.dp.toPx())
    ring(TextPrimary, 2.dp.toPx())
}

private fun DrawScope.ring(color: Color, width: Float) {
    if (size.minDimension <= width) return
    drawRoundRect(
        color = color,
        topLeft = Offset(width / 2, width / 2),
        size = Size(size.width - width, size.height - width),
        cornerRadius = CornerRadius(6.dp.toPx()),
        style = Stroke(width)
    )
}

/** [base] with a ring around whatever the keyboard or remote has focused. */
internal class FocusRingIndication(private val base: Indication) : Indication {
    @Composable
    override fun rememberUpdatedInstance(interactionSource: InteractionSource): IndicationInstance {
        val instance = base.rememberUpdatedInstance(interactionSource)
        val focused = interactionSource.collectIsFocusedAsState()
        return remember(instance, focused) { FocusRingInstance(instance, focused) }
    }
}

private class FocusRingInstance(
    private val base: IndicationInstance,
    private val focused: State<Boolean>
) : IndicationInstance {
    override fun ContentDrawScope.drawIndication() {
        with(base) { drawIndication() }
        if (focused.value) drawFocusRing()
    }
}

/** The Material ripple with a focus tint strong enough to see on a TV. */
internal object FocusRippleTheme : RippleTheme {
    @Composable
    override fun defaultColor(): Color = LocalContentColor.current

    @Composable
    override fun rippleAlpha(): RippleAlpha = RippleAlpha(
        draggedAlpha = 0.16f,
        focusedAlpha = 0.28f,
        hoveredAlpha = 0.08f,
        pressedAlpha = 0.12f
    )
}
