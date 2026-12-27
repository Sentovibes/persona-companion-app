package com.persona.companion.ui.components

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.VisibilityThreshold
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize

/*
 * How the app moves and feels. Every animation here follows the phone's own animation setting, so "remove animations"
 * removes these too, and every tick follows its touch feedback setting.
 */

// ── Opening and closing ──────────────────────────────────────────────────────

/** Opening and closing the details under a row. */
val ExpandEnter: EnterTransition =
    fadeIn(tween(150)) + expandVertically(spring(0.85f, 700f, IntSize.VisibilityThreshold))
val ExpandExit: ExitTransition = fadeOut(tween(100)) + shrinkVertically(tween(140))

// ── Between screens ──────────────────────────────────────────────────────────

/** A screen that opens comes in from the side over the old one, which waits underneath. */
val ScreenOpens: EnterTransition =
    slideInHorizontally(spring(0.9f, 700f, IntOffset.VisibilityThreshold)) { it / 8 } + fadeIn(tween(140))

/** Back slides the screen away again, a little faster. */
val ScreenCloses: ExitTransition =
    slideOutHorizontally(tween(170, easing = FastOutLinearInEasing)) { it / 8 } + fadeOut(tween(150))

/** The parts of one section change in place, so the bar they share seems to stay. */
val PartOpens: EnterTransition = fadeIn(tween(160))

/** The old screen stays fully visible until the new one covers it, or the dark window would flash through. */
val ScreenWaits: ExitTransition = fadeOut(snap(delayMillis = 240))

// ── Under the finger ─────────────────────────────────────────────────────────

/** The card gives a little while it is held and springs back. For cards with their own buttons, pass the card's [touch]. */
fun Modifier.springy(touch: InteractionSource? = null): Modifier = composed {
    var held by remember { mutableStateOf(false) }
    val pressed = touch?.collectIsPressedAsState()
    val scale by animateFloatAsState(
        if (pressed?.value ?: held) 0.97f else 1f, spring(0.5f, Spring.StiffnessMedium), label = "press"
    )
    val watch = if (touch != null) Modifier else Modifier.pointerInput(Unit) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false)
            held = true
            try {
                waitForUpOrCancellation()
            } finally {
                held = false
            }
        }
    }
    watch.graphicsLayer { scaleX = scale; scaleY = scale }
}

/** The lightest tick, for moving between tabs. */
fun View.tick() {
    performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
}

/** For something that is now saved: a switch, a tick, a favourite. */
fun View.confirm() {
    performHapticFeedback(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.CONTEXT_CLICK)
}

/** [action] with a [confirm] under the finger. */
@Composable
fun <T> tapped(action: (T) -> Unit): (T) -> Unit {
    val view = LocalView.current
    return { view.confirm(); action(it) }
}
