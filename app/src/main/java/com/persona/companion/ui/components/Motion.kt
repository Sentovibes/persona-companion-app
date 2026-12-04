package com.persona.companion.ui.components

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically

/** Opening and closing the details under a row. */
val ExpandEnter: EnterTransition = fadeIn(tween(150)) + expandVertically(tween(150))
val ExpandExit: ExitTransition = fadeOut(tween(120)) + shrinkVertically(tween(120))
