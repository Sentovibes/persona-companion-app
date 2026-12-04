package com.persona.companion.ui.components

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.core.content.ContextCompat
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cast
import androidx.compose.material.icons.filled.CastConnected
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.persona.companion.cast.CastManager
import com.persona.companion.utils.QRCodeGenerator

/**
 * Cast button with connection dialog
 */
@Composable
fun CastButton() {
    val context = LocalContext.current
    var showDialog by remember { mutableStateOf(false) }
    var isConnected by remember { mutableStateOf(false) }
    var connectionUrl by remember { mutableStateOf<String?>(null) }
    var qrCodeBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) {
        // Start cast server regardless of whether the user grants optional status notification visibility
        try {
            errorMessage = null
            CastManager.startServer(context)
        } catch (e: Exception) {
            errorMessage = "Failed to start: ${e.message}"
        }
    }
    
    // Set up callbacks
    LaunchedEffect(Unit) {
        CastManager.onServerStarted = { url ->
            if (url.startsWith("Error:")) {
                errorMessage = url
                connectionUrl = null
                qrCodeBitmap = null
            } else {
                connectionUrl = url
                qrCodeBitmap = try {
                    QRCodeGenerator.generateQRCode(url, 512)
                } catch (e: Exception) {
                    null
                }
                errorMessage = null
            }
        }
        
        CastManager.onClientConnected = {
            isConnected = true
        }
        
        CastManager.onClientDisconnected = {
            isConnected = false
        }
    }
    
    IconButton(onClick = { showDialog = true }) {
        Icon(
            imageVector = if (isConnected) Icons.Default.CastConnected else Icons.Default.Cast,
            contentDescription = if (isConnected) "Cast to TV, connected" else "Cast to TV",
            tint = if (isConnected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
        )
    }
    
    if (showDialog) {
        CastDialog(
            isConnected = isConnected,
            connectionUrl = connectionUrl,
            qrCodeBitmap = qrCodeBitmap,
            errorMessage = errorMessage,
            onDismiss = { showDialog = false },
            onStartCasting = {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    try {
                        errorMessage = null
                        CastManager.startServer(context)
                    } catch (e: Exception) {
                        errorMessage = "Failed to start: ${e.message}"
                    }
                }
            },
            onStopCasting = {
                try {
                    CastManager.stopServer()
                    isConnected = false
                    connectionUrl = null
                    qrCodeBitmap = null
                    errorMessage = null
                } catch (e: Exception) {
                    errorMessage = "Failed to stop: ${e.message}"
                }
            }
        )
    }
}

@Composable
private fun CastDialog(
    isConnected: Boolean,
    connectionUrl: String?,
    qrCodeBitmap: Bitmap?,
    errorMessage: String?,
    onDismiss: () -> Unit,
    onStartCasting: () -> Unit,
    onStopCasting: () -> Unit
) {
    val isServerRunning = CastManager.isServerRunning()
    
    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "Cast to TV",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.asHeading()
                )
                
                Spacer(modifier = Modifier.height(16.dp))
                
                // Show error message if any
                errorMessage?.let { error ->
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.errorContainer
                        )
                    ) {
                        Text(
                            text = error,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onErrorContainer,
                            modifier = Modifier.announceChanges().padding(16.dp),
                            textAlign = TextAlign.Center
                        )
                    }
                    Spacer(modifier = Modifier.height(16.dp))
                }
                
                if (!isServerRunning) {
                    // Not started yet
                    Text(
                        text = "Start casting to display content on your TV or browser",
                        style = MaterialTheme.typography.bodyMedium,
                        textAlign = TextAlign.Center
                    )
                    
                    Spacer(modifier = Modifier.height(24.dp))
                    
                    Button(
                        onClick = onStartCasting,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Icon(Icons.Default.Cast, contentDescription = null)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Start Casting")
                    }
                } else {
                    // Server running
                    if (isConnected) {
                        Text(
                            text = "TV connected",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.announceChanges()
                        )
                    } else {
                        Text(
                            text = "Waiting for TV to connect",
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier.announceChanges()
                        )
                    }
                    
                    Spacer(modifier = Modifier.height(16.dp))
                    
                    // Show URL prominently
                    connectionUrl?.let { url ->
                        Card(
                            modifier = Modifier.fillMaxWidth(),
                            colors = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.primaryContainer
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = "On your TV browser, go to:",
                                    style = MaterialTheme.typography.bodyMedium,
                                    textAlign = TextAlign.Center
                                )
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = url,
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.SemiBold,
                                    textAlign = TextAlign.Center,
                                    color = MaterialTheme.colorScheme.primary
                                )
                            }
                        }
                    }
                    
                    Spacer(modifier = Modifier.height(16.dp))
                    
                    // Show QR code for phone scanning
                    qrCodeBitmap?.let { bitmap ->
                        Text(
                            text = "Or scan with another phone:",
                            style = MaterialTheme.typography.bodySmall,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Card(
                            modifier = Modifier.size(200.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            )
                        ) {
                            Image(
                                bitmap = bitmap.asImageBitmap(),
                                contentDescription = "QR code for the cast address",
                                modifier = Modifier.fillMaxSize()
                            )
                        }
                    }
                    
                    Spacer(modifier = Modifier.height(24.dp))
                    
                    Button(
                        onClick = onStopCasting,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.error
                        )
                    ) {
                        Text("Stop Casting")
                    }
                }
                
                Spacer(modifier = Modifier.height(16.dp))
                
                TextButton(onClick = onDismiss) {
                    Text("Close")
                }
            }
        }
    }
}
