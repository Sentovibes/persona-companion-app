package com.persona.companion

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.navigation.compose.rememberNavController
import com.persona.companion.data.AppPreferences
import com.persona.companion.debug.DebugErrorHandler
import com.persona.companion.debug.DebugLogger
import com.persona.companion.debug.DebugOverlay
import com.persona.companion.navigation.NavGraph
import com.persona.companion.navigation.Screen
import com.persona.companion.today.TodayIntents
import com.persona.companion.today.TodayUpdates
import com.persona.companion.ui.theme.PersonaCompanionTheme
import com.persona.companion.utils.UpdateChecker
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    /** Game whose Today screen the widget or reminder asked for, until it has been opened. */
    private val requestedTodayGame = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        com.persona.companion.data.EpisodeMode.load(this)
        com.persona.companion.ui.theme.Look.load(this)
        try {
            com.persona.companion.data.PlaythroughStore(this).recover()
        } catch (_: Exception) {
            // Storage is full. The next change or start tries again.
        }
        TodayUpdates.start(this)
        if (savedInstanceState == null) {
            // Quiet background sync with the cloud vault; failures wait for the next launch or a manual sync
            lifecycleScope.launch {
                com.persona.companion.data.cloud.CloudSyncManager(this@MainActivity).syncIfDue()
            }
        }
        if (savedInstanceState == null) requestedTodayGame.value = TodayIntents.gameId(intent)
        addOnNewIntentListener { requestedTodayGame.value = TodayIntents.gameId(it) }
        
        // Initialize debug error handler
        if (BuildConfig.ENABLE_DEBUG_FEATURES) {
            DebugErrorHandler.install(application)
            DebugLogger.i("MainActivity", "Debug mode enabled - version ${BuildConfig.VERSION_NAME}")
        }
        
        enableEdgeToEdge()
        setContent {
            PersonaCompanionTheme {
                var showDebugOverlay by remember { mutableStateOf(false) }
                var lastError by remember { mutableStateOf<Throwable?>(null) }
                
                // Listen for errors in debug mode
                DisposableEffect(Unit) {
                    val callback: (Throwable) -> Unit = { throwable ->
                        lastError = throwable
                        showDebugOverlay = true
                    }
                    if (BuildConfig.ENABLE_DEBUG_FEATURES) {
                        DebugErrorHandler.addErrorCallback(callback)
                    }
                    onDispose {
                        if (BuildConfig.ENABLE_DEBUG_FEATURES) {
                            DebugErrorHandler.removeErrorCallback(callback)
                        }
                    }
                }
                
                Box(modifier = Modifier.fillMaxSize()) {
                    Surface(modifier = Modifier.fillMaxSize()) {
                        val navController = rememberNavController()
                        
                        var showUpdateDialog by remember { mutableStateOf(false) }
                        var updateInfo by remember { mutableStateOf<com.persona.companion.utils.UpdateInfo?>(null) }
                        val scope = rememberCoroutineScope()
                        
                        LaunchedEffect(Unit) {
                            val prefs = AppPreferences(this@MainActivity)
                            if (!UpdateChecker.isPlayInstall(this@MainActivity) && prefs.shouldCheckForUpdates()) {
                                scope.launch {
                                    val result = UpdateChecker.checkForUpdates()
                                    result.onSuccess { info ->
                                        prefs.setLastUpdateCheck(System.currentTimeMillis())
                                        if (info.isUpdateAvailable) {
                                            updateInfo = info
                                            showUpdateDialog = true
                                        }
                                    }.onFailure { e ->
                                        if (e.message == "Rate limit exceeded") {
                                            android.widget.Toast.makeText(
                                                this@MainActivity, 
                                                "Unable to check for updates: Rate limit exceeded", 
                                                android.widget.Toast.LENGTH_LONG
                                            ).show()
                                        }
                                    }
                                }
                            }
                        }
                        
                        NavGraph(navController = navController)

                        val todayGame = requestedTodayGame.value
                        LaunchedEffect(todayGame) {
                            val route = todayGame?.let { TodayIntents.route(it) } ?: return@LaunchedEffect
                            val current = navController.currentBackStackEntry
                            val alreadyOpen = current?.destination?.route == Screen.DayGuide.route &&
                                current.arguments?.getString("gameId") == todayGame
                            if (!alreadyOpen) navController.navigate(route)
                            requestedTodayGame.value = null
                        }
                        
                        if (showUpdateDialog && updateInfo != null) {
                            AlertDialog(
                                onDismissRequest = { showUpdateDialog = false },
                                title = { Text("Update Available") },
                                text = { Text("Version ${updateInfo!!.latestVersion} is now available! Would you like to download it?") },
                                confirmButton = {
                                    TextButton(
                                        onClick = {
                                            UpdateChecker.openLink(this@MainActivity, updateInfo!!.downloadUrl)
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
                    }
                    
                    // Debug floating button (only in debug builds)
                    if (BuildConfig.ENABLE_DEBUG_FEATURES) {
                        FloatingActionButton(
                            onClick = { showDebugOverlay = !showDebugOverlay },
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(16.dp),
                            containerColor = MaterialTheme.colorScheme.error
                        ) {
                            Icon(Icons.Default.BugReport, "Debug Console")
                        }
                    }
                    
                    // Debug overlay
                    DebugOverlay(
                        visible = showDebugOverlay,
                        onDismiss = { showDebugOverlay = false }
                    )
                    
                    // Show error toast in debug mode
                    lastError?.let { error ->
                        LaunchedEffect(error) {
                            DebugLogger.e("MainActivity", "Caught error: ${error.message}", error)
                        }
                    }
                }
            }
        }
    }
}
