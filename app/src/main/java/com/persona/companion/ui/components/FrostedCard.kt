package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.persona.companion.ui.theme.CardGlass

/*
 * Cards are frosted: the page's light comes through them. That light is already as soft as a blur would make it, so a
 * card costs no more to draw than a plain one, and a long list stays smooth. Only the floating bars blur for real,
 * because rows slide under them. Dialogs stay solid.
 */

/** The edge of a frosted card, lit from above. */
val CardRim = BorderStroke(1.dp, Brush.verticalGradient(listOf(Color.White.copy(alpha = 0.17f), Color.White.copy(alpha = 0.05f))))

fun Modifier.frostedCard(corner: Dp): Modifier {
    val shape = RoundedCornerShape(corner)
    return clip(shape).background(CardGlass).border(CardRim, shape)
}
