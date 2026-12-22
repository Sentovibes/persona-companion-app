package com.persona.companion.ui.components

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.theme.AccentBrass
import com.persona.companion.ui.theme.Surface
import com.persona.companion.ui.theme.TextPrimary
import com.persona.companion.ui.theme.TextSecondary
import com.persona.companion.ui.theme.readable

/** Minus, the level, plus. Tap the number to type it instead of tapping fifty times. */
@Composable
fun LevelStepper(level: Int, accent: Color, onChange: (Int) -> Unit) {
    var typing by remember { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        IconButton(onClick = { onChange((level - 1).coerceAtLeast(1)) }) {
            Icon(Icons.Default.Remove, contentDescription = "Lower level", tint = accent.readable())
        }
        TextButton(
            onClick = { typing = true },
            modifier = Modifier.widthIn(min = 48.dp).heightIn(min = 48.dp).semantics { contentDescription = "Level $level. Type a level" }
        ) { Text("$level", color = TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold) }
        IconButton(onClick = { onChange((level + 1).coerceAtMost(99)) }) {
            Icon(Icons.Default.Add, contentDescription = "Raise level", tint = accent.readable())
        }
    }
    if (typing) {
        var text by remember { mutableStateOf("") }
        val typed = text.toIntOrNull()?.takeIf { it in 1..99 }
        val done = { typed?.let(onChange); typing = false }
        AlertDialog(
            onDismissRequest = { typing = false },
            shape = RoundedCornerShape(8.dp),
            containerColor = Surface,
            title = { Text("Your level", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
            text = {
                OutlinedTextField(
                    value = text,
                    onValueChange = { input -> text = input.filter { it in '0'..'9' }.take(2) },
                    modifier = Modifier.width(128.dp),
                    placeholder = { Text("$level", color = TextSecondary) },
                    supportingText = { Text("1 to 99", color = TextSecondary) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
                    keyboardActions = KeyboardActions(onDone = { done() }),
                    shape = RoundedCornerShape(8.dp),
                    singleLine = true
                )
            },
            confirmButton = {
                TextButton(onClick = done, enabled = typed != null, modifier = Modifier.heightIn(min = 48.dp)) {
                    Text("Set", color = if (typed != null) AccentBrass else TextSecondary, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = { TextButton(onClick = { typing = false }, modifier = Modifier.heightIn(min = 48.dp)) { Text("Cancel", color = TextPrimary) } }
        )
    }
}
