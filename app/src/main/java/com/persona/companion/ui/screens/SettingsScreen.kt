package com.persona.companion.ui.screens

import com.persona.companion.ui.components.springy
import com.persona.companion.ui.components.tapped
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import com.persona.companion.ui.components.canBlur
import com.persona.companion.ui.components.frostedCard
import com.persona.companion.ui.components.GlassScaffold
import com.persona.companion.ui.components.GlassTopBar
import com.persona.companion.ui.components.pagePadding
import com.persona.companion.data.backup.UserDataBackupManager
import com.persona.companion.BuildConfig
import com.persona.companion.ui.components.WhatsNewDialog
import androidx.compose.material.icons.filled.NewReleases
import com.persona.companion.data.UserPreferences
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.choice
import com.persona.companion.ui.components.isLargeText
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.components.ImagesSettingsSection
import com.persona.companion.ui.components.TodayWidgetSettings
import com.persona.companion.ui.viewmodels.SettingsViewModel
import com.persona.companion.utils.UpdateChecker
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    navController: NavController,
    vm: SettingsViewModel = viewModel()
) {
    val settings by vm.settings.collectAsState()
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    var p3pProtagonist by remember { mutableStateOf(userPrefs.getP3PProtagonist()) }
    val scope = rememberCoroutineScope()
    
    val isPlayInstall = remember { UpdateChecker.isPlayInstall(context) }
    var isCheckingUpdate by remember { mutableStateOf(false) }
    var updateMessage by remember { mutableStateOf<String?>(null) }
    var showUpdateDialog by remember { mutableStateOf(false) }
    var updateInfo by remember { mutableStateOf<com.persona.companion.utils.UpdateInfo?>(null) }
    var showWhatsNewDialog by remember { mutableStateOf(false) }

    val exportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        uri?.let {
            scope.launch {
                val result = UserDataBackupManager.exportToFile(context, it)
                result.onSuccess { count ->
                    android.widget.Toast.makeText(context, "Exported $count records successfully", android.widget.Toast.LENGTH_SHORT).show()
                }.onFailure { err ->
                    android.widget.Toast.makeText(context, "Export failed: ${err.message}", android.widget.Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    val importLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        uri?.let {
            scope.launch {
                val result = UserDataBackupManager.importFromFile(context, it)
                result.onSuccess { summary ->
                    val length = if (summary.skippedPlaythroughs.isEmpty()) android.widget.Toast.LENGTH_SHORT else android.widget.Toast.LENGTH_LONG
                    android.widget.Toast.makeText(context, summary.message, length).show()
                }.onFailure { err ->
                    android.widget.Toast.makeText(context, "Restore failed: ${err.message}", android.widget.Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    GlassScaffold(
        topBar = {
            GlassTopBar(
                title = { Text("Settings", color = TextPrimary, modifier = Modifier.asHeading()) },
                onBack = { navController.popBackStack() }
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = pagePadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                SettingItem(
                    icon = Icons.AutoMirrored.Filled.HelpOutline,
                    title = "Help & questions",
                    description = "How to set your day, save ranks, raise stats and more",
                    onClick = { navController.navigate(Screen.Help.route) }
                )
            }

            item {
                Text(
                    text = "Look",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(vertical = 8.dp)
                )
            }

            item { LookSelector() }

            item {
                Text(
                    text = "Persona 3 Portable",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(vertical = 8.dp)
                )
            }

            item {
                P3PProtagonistSelector(
                    selectedProtagonist = p3pProtagonist,
                    onProtagonistChange = { protagonist ->
                        p3pProtagonist = protagonist
                        userPrefs.setP3PProtagonist(protagonist)
                    }
                )
            }

            item {
                Text(
                    text = "Content Filters",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(vertical = 8.dp)
                )
            }

            item {
                SettingToggle(
                    title = "Show DLC Personas",
                    description = "Include downloadable content personas in lists",
                    checked = settings.showDlc,
                    onCheckedChange = tapped(vm::toggleDlc)
                )
            }

            item {
                SettingToggle(
                    title = "Show Episode Aigis Data",
                    description = "Include personas, enemies, items, and requests from Episode Aigis (P3 Reload) and The Answer (P3 FES)",
                    checked = settings.showEpisodeAigis,
                    onCheckedChange = tapped(vm::toggleEpisodeAigis)
                )
            }

            item {
                var noSpoilers by remember { mutableStateOf(userPrefs.isNoSpoilersMode()) }
                val hasDate = remember { userPrefs.getCurrentDays().isNotEmpty() }
                Column {
                    SettingToggle(
                        title = "No Spoilers Mode",
                        description = "Hides story bosses and links until the in-game date you set on Today. Dialogue answers stay hidden until tapped. Anything you tap to reveal stays revealed.",
                        checked = noSpoilers,
                        onCheckedChange = tapped {
                            noSpoilers = it
                            userPrefs.setNoSpoilersMode(it)
                        }
                    )
                    val revealedCount by userPrefs.revealedSpoilersFlow.collectAsState(initial = userPrefs.getRevealedSpoilers())
                    if (noSpoilers && revealedCount.isNotEmpty()) {
                        TextButton(
                            onClick = { userPrefs.clearRevealedSpoilers() },
                            modifier = Modifier.padding(start = 8.dp)
                        ) {
                            Text(
                                "Hide revealed spoilers again (${revealedCount.size})",
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                    if (noSpoilers && !hasDate) {
                        Text(
                            text = "Set your in-game date on Today to reveal things as you reach them",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary,
                            modifier = Modifier.padding(start = 16.dp, top = 8.dp, end = 16.dp)
                        )
                    }
                }
            }

            item {
                Text(
                    text = "Default Games",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(top = 16.dp, bottom = 8.dp)
                )
            }

            item {
                DefaultGameSelector(
                    userPrefs = userPrefs
                )
            }

            item {
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Note: DLC filter changes apply when you navigate to a persona list",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextDisabled,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }

            item { TodayWidgetSettings() }

            item {
                ImagesSettingsSection(vm = vm)
            }

            item {
                Spacer(Modifier.height(16.dp))
                Text(
                    text = "App Info",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(vertical = 8.dp)
                )
            }

            item {
                if (isPlayInstall) SettingItem(
                    icon = Icons.Default.Refresh,
                    title = "Check for Updates",
                    description = "Updates come from Google Play",
                    onClick = { UpdateChecker.openPlayListing(context) }
                ) else SettingItem(
                    icon = Icons.Default.Refresh,
                    title = "Check for Updates",
                    description = if (isCheckingUpdate) "Checking..." else updateMessage ?: "Tap to check for new versions",
                    onClick = {
                        isCheckingUpdate = true
                        updateMessage = null
                        scope.launch {
                            val result = UpdateChecker.checkForUpdates()
                            isCheckingUpdate = false
                            result.onSuccess { info ->
                                updateInfo = info
                                if (info.isUpdateAvailable) {
                                    showUpdateDialog = true
                                } else {
                                    updateMessage = "You're on the latest version (${info.latestVersion})"
                                }
                            }.onFailure {
                                updateMessage = "Failed to check for updates"
                            }
                        }
                    }
                )
            }

            item {
                Text(
                    text = "Sync & Backup",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.asHeading().padding(vertical = 8.dp)
                )
            }

            item {
                com.persona.companion.ui.components.CloudSyncSection(
                    onExportFile = { exportLauncher.launch("persona_companion_backup.json") },
                    onRestoreFile = { importLauncher.launch(arrayOf("application/json", "*/*")) }
                )
            }

            item {
                SettingItem(
                    icon = Icons.Default.NewReleases,
                    title = "What's New in v${BuildConfig.VERSION_NAME}",
                    description = "View updates, new features, and changes",
                    onClick = { showWhatsNewDialog = true }
                )
            }

            item {
                SettingItem(
                    icon = Icons.Default.Info,
                    title = "About",
                    description = "Version ${BuildConfig.VERSION_NAME}, made for Persona fans",
                    onClick = null
                    )
            }

            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .springy()
                        .frostedCard(12.dp)
                        .clickable(role = Role.Button) {
                            UpdateChecker.openLink(context, "https://ko-fi.com/sentovibes")
                        }
                        .padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Support Development",
                            style = MaterialTheme.typography.bodyLarge,
                            color = TextPrimary
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "Buy me a coffee on Ko-fi",
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary
                        )
                    }
                    Text(
                        text = "Ko-fi",
                        style = MaterialTheme.typography.labelLarge,
                        color = AccentBrass
                    )
                }
            }

            item {
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "This is a fan project with no affiliation to Atlus or SEGA",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextDisabled,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }
        }
    }

    if (showUpdateDialog && updateInfo != null) {
        AlertDialog(
            onDismissRequest = { showUpdateDialog = false },
            title = { Text("Update Available", modifier = Modifier.asHeading()) },
            text = {
                Column {
                    Text("Version ${updateInfo!!.latestVersion} is now available")
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "You'll be redirected to download the new version",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        UpdateChecker.openLink(context, updateInfo!!.downloadUrl)
                        showUpdateDialog = false
                    }
                ) {
                    Text("Download")
                }
            },
            dismissButton = {
                TextButton(onClick = { showUpdateDialog = false }) {
                    Text("Later")
                }
            }
        )
    }

    if (showWhatsNewDialog) {
        WhatsNewDialog(
            versionName = BuildConfig.VERSION_NAME,
            versionCode = BuildConfig.VERSION_CODE,
            onDismiss = { showWhatsNewDialog = false }
        )
    }
}

@Composable
private fun SettingToggle(
    title: String,
    description: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .frostedCard(12.dp)
            .toggleable(value = checked, role = Role.Switch, onValueChange = tapped(onCheckedChange))
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyLarge,
                color = TextPrimary
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
        }
        Spacer(Modifier.width(16.dp))
        Switch(
            checked = checked,
            onCheckedChange = null,
            colors = SwitchDefaults.colors(
                checkedThumbColor = TextPrimary,
                checkedTrackColor = TextSecondary
            )
        )
    }
}

@Composable
private fun SettingItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    description: String,
    onClick: (() -> Unit)?
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .frostedCard(12.dp)
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier.readAsOne())
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = TextPrimary,
            modifier = Modifier.size(24.dp)
        )
        Spacer(Modifier.width(16.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyLarge,
                color = TextPrimary
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = description,
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
        }
    }
}

@Composable
private fun P3PProtagonistSelector(
    selectedProtagonist: UserPreferences.P3PProtagonist,
    onProtagonistChange: (UserPreferences.P3PProtagonist) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .frostedCard(12.dp)
            .padding(16.dp)
    ) {
        Text(
            text = "P3P Protagonist",
            style = MaterialTheme.typography.bodyLarge,
            color = TextPrimary
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "Choose which protagonist's Social Links to display",
            style = MaterialTheme.typography.bodySmall,
            color = TextSecondary
        )
        Spacer(Modifier.height(12.dp))
        
        Row(
            modifier = Modifier.fillMaxWidth().selectableGroup(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Male MC button
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(8.dp))
                    .background(
                        if (selectedProtagonist == UserPreferences.P3PProtagonist.MALE)
                            TextPrimary.copy(alpha = 0.2f)
                        else
                            Background
                    )
                    .choice(selectedProtagonist == UserPreferences.P3PProtagonist.MALE) {
                        onProtagonistChange(UserPreferences.P3PProtagonist.MALE)
                    }
                    .heightIn(min = 48.dp)
                    .padding(12.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "Male MC",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (selectedProtagonist == UserPreferences.P3PProtagonist.MALE)
                        TextPrimary
                    else
                        TextSecondary
                )
            }

            // FeMC button
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(8.dp))
                    .background(
                        if (selectedProtagonist == UserPreferences.P3PProtagonist.FEMC)
                            TextPrimary.copy(alpha = 0.2f)
                        else
                            Background
                    )
                    .choice(selectedProtagonist == UserPreferences.P3PProtagonist.FEMC) {
                        onProtagonistChange(UserPreferences.P3PProtagonist.FEMC)
                    }
                    .heightIn(min = 48.dp)
                    .padding(12.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "FeMC",
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (selectedProtagonist == UserPreferences.P3PProtagonist.FEMC)
                        TextPrimary
                    else
                        TextSecondary
                )
            }
        }
    }
}

/** Glass or normal, and how strong the glass is. This page changes with every tap, so it is its own preview. */
@Composable
private fun LookSelector() {
    val context = LocalContext.current
    val choose = tapped<() -> Unit> { it() }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .frostedCard(12.dp)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        GameChoiceRow(
            label = "Style",
            options = listOf("normal" to "Normal", "glass" to "Glass"),
            selected = if (Look.glass) "glass" else "normal",
            onSelect = { choose { Look.setGlass(context, it == "glass") } }
        )
        if (Look.glass) GameChoiceRow(
            label = "Glass strength",
            options = GlassStrength.values().map { it.key to it.label },
            selected = Look.strength.key,
            onSelect = { key -> choose { Look.setStrength(context, GlassStrength.values().first { it.key == key }) } }
        )
        val note = when {
            !Look.glass -> "Solid bars and cards"
            android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.S -> "See-through cards. The bars stay solid on this phone, because blur needs Android 12"
            !canBlur(context) -> "See-through cards. The bars stay solid while battery saver is on, or if the phone is short on memory"
            else -> "See-through bars and cards. Hold a tab and drag to slide between tabs"
        }
        Text(text = note, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
    }
}

@Composable
private fun DefaultGameSelector(
    userPrefs: UserPreferences
) {
    var p3Default by remember { mutableStateOf(userPrefs.getDefaultGame("p3")) }
    var p4Default by remember { mutableStateOf(userPrefs.getDefaultGame("p4")) }
    var p5Default by remember { mutableStateOf(userPrefs.getDefaultGame("p5")) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .frostedCard(12.dp)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Preferred Game by Series",
            style = MaterialTheme.typography.bodyLarge,
            color = TextPrimary
        )
        Text(
            text = "Tapping a series card on the Home screen opens this game directly",
            style = MaterialTheme.typography.bodySmall,
            color = TextSecondary
        )

        // Persona 3 series
        GameChoiceRow(
            label = "Persona 3",
            options = listOf("none" to "None", "p3r" to "P3 Reload", "p3p" to "P3 Portable", "p3fes" to "P3 FES"),
            selected = p3Default,
            onSelect = {
                p3Default = it
                userPrefs.setDefaultGame("p3", it)
            }
        )

        // Persona 4 series
        GameChoiceRow(
            label = "Persona 4",
            options = listOf("none" to "None", "p4g" to "P4 Golden", "p4" to "P4 Vanilla"),
            selected = p4Default,
            onSelect = {
                p4Default = it
                userPrefs.setDefaultGame("p4", it)
            }
        )

        // Persona 5 series
        GameChoiceRow(
            label = "Persona 5",
            options = listOf("none" to "None", "p5r" to "P5 Royal", "p5" to "P5 Vanilla"),
            selected = p5Default,
            onSelect = {
                p5Default = it
                userPrefs.setDefaultGame("p5", it)
            }
        )
    }
}

@Composable
private fun GameChoiceRow(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    onSelect: (String) -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = TextSecondary,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(bottom = 8.dp)
        )
        Column(
            modifier = Modifier.selectableGroup(),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            options.chunked(if (isLargeText()) 2 else options.size).forEach { row ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    row.forEach { (id, title) ->
                        val isSelected = selected.equals(id, ignoreCase = true)
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(
                                    if (isSelected) TextPrimary.copy(alpha = 0.2f) else Background
                                )
                                .choice(isSelected) { onSelect(id) }
                                .heightIn(min = 48.dp)
                                .padding(vertical = 12.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.bodySmall,
                                fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (isSelected) TextPrimary else TextSecondary
                            )
                        }
                    }
                }
            }
        }
    }
}
