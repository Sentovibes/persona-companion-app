package com.persona.companion.ui.components

import android.Manifest
import android.os.Build
import android.text.format.DateFormat
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.persona.companion.data.UserPreferences
import com.persona.companion.today.TodayReminder
import com.persona.companion.today.TodaySettings
import com.persona.companion.today.TodayUpdates
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DeviceUtils
import java.util.Calendar

private const val BLOCKED = "Notifications are blocked. Allow them in Android settings, then turn this on."

private val GAME_ROWS = listOf(
    listOf("p3r" to "P3 Reload", "p3p" to "P3 Portable", "p3fes" to "P3 FES"),
    listOf("p4g" to "P4 Golden", "p4" to "P4 Vanilla"),
    listOf("p5r" to "P5 Royal", "p5" to "P5 Vanilla")
)

/** Settings for the Today home-screen widget and the daily reminder. TVs have neither. */
@Composable
fun TodayWidgetSettings() {
    val context = LocalContext.current
    if (remember { DeviceUtils.isTV(context) }) return

    val settings = remember { TodaySettings(context) }
    var gameId by remember { mutableStateOf(settings.game(UserPreferences(context))?.id) }
    var enabled by remember { mutableStateOf(settings.reminderEnabled) }
    var minute by remember { mutableStateOf(settings.reminderMinute) }
    var blocked by remember { mutableStateOf(false) }
    var pickTime by remember { mutableStateOf(false) }

    fun setReminder(on: Boolean) {
        val allowed = !on || TodayReminder.canNotify(context)
        enabled = on && allowed
        blocked = !allowed
        settings.reminderEnabled = enabled
        TodayReminder.schedule(context)
    }

    val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        setReminder(true)
    }

    // The user may have blocked notifications in Android settings since turning this on.
    LaunchedEffect(Unit) {
        if (enabled && !TodayReminder.canNotify(context)) setReminder(true)
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Today widget and reminder",
            style = MaterialTheme.typography.titleMedium,
            color = TextPrimary,
            modifier = Modifier.asHeading().padding(vertical = 8.dp)
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(SurfaceCard)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Widget and reminder game", style = MaterialTheme.typography.bodyLarge, color = TextPrimary)
            Text(
                text = "Used by the home-screen widget and the reminder. Add the widget from your launcher.",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
            Column(modifier = Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                (if (isLargeText()) GAME_ROWS.flatMap { it.chunked(2) } else GAME_ROWS).forEach { games ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        games.forEach { (id, title) ->
                            GameOption(title, selected = id == gameId, modifier = Modifier.weight(1f)) {
                                gameId = id
                                settings.chosenGameId = id
                                TodayUpdates.refresh(context)
                            }
                        }
                    }
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(SurfaceCard)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .toggleable(value = enabled, role = Role.Switch) { on ->
                        TodayReminder.createChannel(context)
                        if (on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !TodayReminder.canNotify(context)) {
                            askPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                        } else {
                            setReminder(on)
                        }
                    }
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Daily reminder", style = MaterialTheme.typography.bodyLarge, color = TextPrimary)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = if (blocked) BLOCKED else "One notification a day with your in-game day",
                        modifier = Modifier.announceChanges(),
                        style = MaterialTheme.typography.bodySmall,
                        color = if (blocked) AccentBrass else TextSecondary
                    )
                }
                Spacer(Modifier.width(16.dp))
                Switch(
                    checked = enabled,
                    onCheckedChange = null,
                    colors = SwitchDefaults.colors(checkedThumbColor = TextPrimary, checkedTrackColor = TextSecondary)
                )
            }
            if (enabled) {
                HorizontalDivider(color = HairlineSoft)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(role = Role.Button, onClickLabel = "Change time") { pickTime = true }
                        .heightIn(min = 48.dp)
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Around",
                        style = MaterialTheme.typography.bodyLarge,
                        color = TextPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    val time = Calendar.getInstance().apply {
                        set(Calendar.HOUR_OF_DAY, minute / 60)
                        set(Calendar.MINUTE, minute % 60)
                    }.time
                    Text(
                        text = DateFormat.getTimeFormat(context).format(time),
                        style = MaterialTheme.typography.bodyLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = AccentBrass
                    )
                }
            }
        }
    }

    if (pickTime) {
        ReminderTimeDialog(
            minute = minute,
            onDismiss = { pickTime = false },
            onPick = {
                pickTime = false
                minute = it
                settings.reminderMinute = it
                // A new time still counts today, even if the old one already went off.
                settings.lastReminderDay = Long.MIN_VALUE
                TodayReminder.schedule(context)
            }
        )
    }
}

@Composable
private fun GameOption(title: String, selected: Boolean, modifier: Modifier, onSelect: () -> Unit) {
    Box(
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (selected) TextPrimary.copy(alpha = 0.2f) else Background)
            .selectable(selected = selected, role = Role.RadioButton, onClick = onSelect)
            .padding(8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.bodySmall,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            color = if (selected) TextPrimary else TextSecondary,
            textAlign = TextAlign.Center
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReminderTimeDialog(minute: Int, onDismiss: () -> Unit, onPick: (Int) -> Unit) {
    val context = LocalContext.current
    val state = rememberTimePickerState(minute / 60, minute % 60, DateFormat.is24HourFormat(context))
    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(8.dp),
        containerColor = SurfaceCard,
        title = { Text("Reminder time", color = TextPrimary) },
        text = {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                contentAlignment = Alignment.Center
            ) {
                TimeInput(
                    state = state,
                    colors = TimePickerDefaults.colors(
                        containerColor = SurfaceCard,
                        periodSelectorBorderColor = HairlineStrong,
                        periodSelectorSelectedContainerColor = AccentBrass,
                        periodSelectorUnselectedContainerColor = SurfaceRaised,
                        periodSelectorSelectedContentColor = Background,
                        periodSelectorUnselectedContentColor = TextPrimary,
                        timeSelectorSelectedContainerColor = SurfaceRaised,
                        timeSelectorUnselectedContainerColor = Background,
                        timeSelectorSelectedContentColor = TextPrimary,
                        timeSelectorUnselectedContentColor = TextPrimary
                    )
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onPick(state.hour * 60 + state.minute) }) { Text("Set time") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
