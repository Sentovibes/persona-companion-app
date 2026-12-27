package com.persona.companion.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import com.persona.companion.data.cloud.CloudSyncManager
import com.persona.companion.ui.theme.*
import kotlinx.coroutines.launch
import java.text.DateFormat
import java.util.Date

/**
 * Settings card for the cloud vault: create or link a vault, sync, copy or rotate the key, disconnect.
 * Also holds the JSON file export and restore, so all backup actions sit in one place.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun CloudSyncSection(
    onExportFile: () -> Unit,
    onRestoreFile: () -> Unit
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current
    val scope = rememberCoroutineScope()
    val cloud = remember { CloudSyncManager(context) }
    var status by remember { mutableStateOf(cloud.status()) }
    var busy by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }
    var showLinkDialog by remember { mutableStateOf(false) }
    var confirm by remember { mutableStateOf<String?>(null) }

    fun run(action: suspend () -> CloudSyncManager.Outcome) {
        if (busy) return
        busy = true
        message = null
        scope.launch {
            val outcome = action()
            message = when (outcome) {
                is CloudSyncManager.Outcome.Success -> outcome.message
                is CloudSyncManager.Outcome.Failure -> outcome.message
            }
            status = cloud.status()
            busy = false
        }
    }

    Surface(
        shape = RoundedCornerShape(12.dp),
        color = CardGlass,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = if (status.linked) Icons.Default.Cloud else Icons.Default.CloudOff,
                    contentDescription = null,
                    tint = TextPrimary
                )
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Cloud Sync", style = MaterialTheme.typography.bodyLarge, color = TextPrimary)
                    Text(
                        text = if (status.linked) {
                            if (status.lastSyncedAt > 0) "Last synced ${DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(Date(status.lastSyncedAt))}"
                            else "Linked, not synced yet"
                        } else {
                            "Keep progress in step with the web app, other devices and AI assistants"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
                if (busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp, color = AccentBrass)
            }

            if (status.linked) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { run { cloud.syncNow() } }, enabled = !busy, modifier = Modifier.weight(1f)) {
                        Text("Sync now")
                    }
                    OutlinedButton(
                        onClick = {
                            status.syncKey?.let { clipboard.setText(AnnotatedString(it)) }
                            message = "Sync Key copied. Paste it in the web app or your AI assistant."
                        },
                        modifier = Modifier.weight(1f)
                    ) { Text("Copy key") }
                }
                SettingSwitchRow(
                    title = "Sync automatically",
                    checked = status.autoSync,
                    onChange = { cloud.setAutoSync(it); status = cloud.status() }
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TextButton(onClick = { confirm = "rotate" }, enabled = !busy) { Text("New key") }
                    TextButton(onClick = { confirm = "disconnect" }, enabled = !busy) { Text("Disconnect") }
                    TextButton(onClick = { confirm = "delete" }, enabled = !busy) { Text("Delete cloud data") }
                }
            } else {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { run { cloud.createVault() } }, enabled = !busy, modifier = Modifier.weight(1f)) {
                        Text("Turn on")
                    }
                    OutlinedButton(onClick = { showLinkDialog = true }, enabled = !busy, modifier = Modifier.weight(1f)) {
                        Text("I have a key")
                    }
                }
            }

            message?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = TextSecondary, modifier = Modifier.announceChanges())
            }

            HorizontalDivider(color = HairlineSoft)
            Text("Backup file", style = MaterialTheme.typography.labelLarge, color = TextSecondary)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(onClick = onExportFile, modifier = Modifier.weight(1f)) { Text("Export") }
                OutlinedButton(onClick = onRestoreFile, modifier = Modifier.weight(1f)) { Text("Restore") }
            }
        }
    }

    if (showLinkDialog) {
        var key by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showLinkDialog = false },
            title = { Text("Link cloud vault") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Paste the Sync Key from the web app, another device or your AI assistant. Progress on both sides is merged; nothing is lost.")
                    OutlinedTextField(
                        value = key,
                        onValueChange = { key = it.trim() },
                        singleLine = true,
                        placeholder = { Text("pc_…") },
                        textStyle = LocalTextStyle.current.copy(fontFamily = FontFamily.Monospace),
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, autoCorrect = false)
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { showLinkDialog = false; run { cloud.link(key) } },
                    enabled = key.startsWith("pc_")
                ) { Text("Link", fontWeight = FontWeight.SemiBold) }
            },
            dismissButton = { TextButton(onClick = { showLinkDialog = false }) { Text("Cancel") } }
        )
    }

    confirm?.let { kind ->
        AlertDialog(
            onDismissRequest = { confirm = null },
            title = {
                Text(when (kind) {
                    "rotate" -> "Issue a new Sync Key?"
                    "delete" -> "Delete your cloud vault?"
                    else -> "Disconnect this device?"
                })
            },
            text = {
                Text(when (kind) {
                    "rotate" -> "The current key stops working everywhere. You will need to enter the new key in the web app and any AI assistant."
                    "delete" -> "Your synced progress is erased from the server for good, and the key stops working in the web app, bots and AI assistants. Progress saved on this device is not touched."
                    else -> "This device stops syncing. Your progress stays on this device and in the cloud vault; you can link again with your key."
                })
            },
            confirmButton = {
                TextButton(onClick = {
                    confirm = null
                    when (kind) {
                        "rotate" -> run { cloud.rotateKey() }
                        "delete" -> run { cloud.deleteVault() }
                        else -> {
                            cloud.disconnect()
                            status = cloud.status()
                            message = "Disconnected. Keep your Sync Key if you want to link again."
                        }
                    }
                }) {
                    Text(
                        when (kind) { "rotate" -> "New key"; "delete" -> "Delete"; else -> "Disconnect" },
                        fontWeight = FontWeight.SemiBold
                    )
                }
            },
            dismissButton = { TextButton(onClick = { confirm = null }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun SettingSwitchRow(title: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = MaterialTheme.typography.bodyMedium, color = TextPrimary, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = tapped(onChange))
    }
}
