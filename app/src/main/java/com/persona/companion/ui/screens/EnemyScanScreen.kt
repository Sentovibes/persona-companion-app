package com.persona.companion.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.util.Size
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.models.Enemy
import com.persona.companion.scan.NameReader
import com.persona.companion.ui.components.AffinityElementMatrix
import com.persona.companion.ui.components.ProfileImage
import com.persona.companion.ui.components.asHeading
import com.persona.companion.utils.rememberShouldLoadImages
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.components.rememberSpoilerRevealer
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.EnemyListViewModel
import com.persona.companion.utils.DungeonGuide
import com.persona.companion.utils.EnemyScan
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.ResistanceUtils
import com.persona.companion.utils.SpoilerGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Point the phone at a fight and see what the enemy is weak to. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EnemyScanScreen(
    seriesId: String,
    gameId: String,
    enemyPath: String?,
    aigisEnemyPath: String?,
    onBack: () -> Unit,
    onEnemyClick: (Enemy) -> Unit,
    viewModel: EnemyListViewModel = viewModel()
) {
    val context = LocalContext.current
    val state by viewModel.state.collectAsState()
    LaunchedEffect(enemyPath, aigisEnemyPath) { viewModel.loadEnemies(enemyPath, aigisEnemyPath, gameId, seriesId) }

    val scan by produceState<EnemyScan?>(null, state.enemies) {
        if (state.enemies.isNotEmpty()) value = withContext(Dispatchers.Default) {
            EnemyScan(state.enemies, JsonLoader.loadTeammates(context)[gameId]?.members.orEmpty().map { it.name })
        }
    }
    val talk by produceState(emptyMap<String, String>()) {
        value = withContext(Dispatchers.IO) { JsonLoader.loadNegotiationTips(context, gameId) }
    }

    // Names found so far, newest first; true when read letter for letter
    var found by rememberSaveable(stateSaver = listSaver<Map<String, Boolean>, Any>(
        save = { it.flatMap { (name, exact) -> listOf(name, exact) } },
        restore = { it.chunked(2).associate { (name, exact) -> name as String to exact as Boolean } }
    )) { mutableStateOf(emptyMap()) }
    val tracker = remember { EnemyScan.Tracker(found) }
    var message by rememberSaveable { mutableStateOf<String?>(null) }

    val hasCamera = remember { context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) }
    fun allowed() = ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    var cameraAllowed by remember { mutableStateOf(allowed()) }
    var refused by rememberSaveable { mutableStateOf(false) }
    val askCamera = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        cameraAllowed = it
        refused = !it
    }
    // The permission can also be given in the phone's settings
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_RESUME) cameraAllowed = allowed() }
        owner.lifecycle.addObserver(observer)
        onDispose { owner.lifecycle.removeObserver(observer) }
    }

    var picture by remember { mutableStateOf<Uri?>(null) }
    val pickPicture = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { if (it != null) picture = it }

    // The reader starts only once there is something to read
    val wanted = scan != null && ((hasCamera && cameraAllowed) || picture != null)
    var reader by remember { mutableStateOf<NameReader?>(null) }
    var readerState by remember { mutableStateOf(NameReader.State.GETTING_READY) }
    fun start() {
        try {
            val now = reader ?: NameReader(context).also { reader = it }
            now.prepare { readerState = it }
        } catch (e: Exception) {
            readerState = NameReader.State.UNAVAILABLE
        }
    }
    LaunchedEffect(wanted) { if (wanted && reader == null) start() }
    DisposableEffect(Unit) { onDispose { reader?.close() } }

    LaunchedEffect(reader, scan) {
        val enemies = scan ?: return@LaunchedEffect
        reader?.onLines = { lines ->
            val hits = enemies.hits(lines)
            if (hits.isNotEmpty()) message = null
            found = tracker.frame(hits, System.currentTimeMillis())
        }
    }
    LaunchedEffect(picture, readerState, scan) {
        val uri = picture ?: return@LaunchedEffect
        val enemies = scan ?: return@LaunchedEffect
        if (readerState == NameReader.State.UNAVAILABLE) { picture = null; return@LaunchedEffect }
        if (readerState != NameReader.State.READY) return@LaunchedEffect
        reader?.read(uri) { lines ->
            val hits = lines?.let(enemies::hits).orEmpty()
            message = when {
                lines == null -> "Couldn't open that picture."
                hits.isEmpty() -> "No enemy name found in that picture. The name has to be on screen, in English."
                else -> null
            }
            if (hits.isNotEmpty()) found = tracker.picture(hits, System.currentTimeMillis())
            picture = null
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Scan enemies", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary) } },
                actions = {
                    if (found.isNotEmpty()) TextButton(onClick = { tracker.clear(); found = emptyMap() }) { Text("Clear", color = TextSecondary) }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        val live = hasCamera && cameraAllowed && reader != null && readerState == NameReader.State.READY
        val viewfinder: @Composable (Modifier) -> Unit = { modifier ->
            if (live) CameraView(reader!!, modifier)
            else Notice(modifier) {
                when {
                    readerState == NameReader.State.UNAVAILABLE -> {
                        NoticeText("The text reader isn't available. It comes from Google Play services and needs internet the first time.")
                        TextButton(onClick = { start() }) { Text("Try again") }
                    }
                    wanted || (hasCamera && cameraAllowed) -> {
                        CircularProgressIndicator(Modifier.size(28.dp), color = TextSecondary, strokeWidth = 3.dp)
                        NoticeText("Getting the text reader ready. The first time it is downloaded, after that it works offline.")
                    }
                    !hasCamera -> NoticeText("No camera on this device. Pick a screenshot of the fight instead.")
                    else -> {
                        NoticeText("Point your camera at a fight to see the enemy's weaknesses. Pictures stay on your phone and are not saved.")
                        if (refused && !canAskAgain(context)) TextButton(onClick = { openAppSettings(context) }) { Text("Allow the camera in settings") }
                        else Button(onClick = { askCamera.launch(Manifest.permission.CAMERA) }) { Text("Use camera") }
                    }
                }
            }
        }
        val results: @Composable (Modifier) -> Unit = { modifier ->
            ScanResults(gameId, scan, found, talk, message, live,
                onPick = { pickPicture.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                onEnemyClick = onEnemyClick, modifier = modifier)
        }
        BoxWithConstraints(Modifier.fillMaxSize().padding(padding)) {
            val cameraHeight = maxHeight * 0.38f
            if (maxWidth > maxHeight) Row(Modifier.fillMaxSize()) {
                viewfinder(Modifier.weight(1f).fillMaxHeight())
                results(Modifier.weight(1f).fillMaxHeight())
            } else Column(Modifier.fillMaxSize()) {
                viewfinder(Modifier.fillMaxWidth().height(cameraHeight))
                results(Modifier.fillMaxWidth().weight(1f))
            }
        }
    }
}

private fun Context.activity(): Activity? {
    var at: Context? = this
    while (at is ContextWrapper) { if (at is Activity) return at; at = at.baseContext }
    return null
}

/** False once Android stops showing the permission question, so only the settings page helps. */
private fun canAskAgain(context: Context): Boolean =
    context.activity()?.let { androidx.core.app.ActivityCompat.shouldShowRequestPermissionRationale(it, Manifest.permission.CAMERA) } ?: false

private fun openAppSettings(context: Context) {
    runCatching {
        context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}

@Composable
private fun Notice(modifier: Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.background(SurfaceCard).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically),
        content = content
    )
}

@Composable
private fun NoticeText(text: String) =
    Text(text, color = TextSecondary, style = MaterialTheme.typography.bodyMedium, textAlign = androidx.compose.ui.text.style.TextAlign.Center)

/** The live picture. Pinch zooms and a tap focuses. */
@Composable
private fun CameraView(reader: NameReader, modifier: Modifier) {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val view = LocalView.current
    var failed by remember { mutableStateOf(false) }
    val controller = remember(reader) {
        LifecycleCameraController(context).apply {
            setEnabledUseCases(CameraController.IMAGE_ANALYSIS)
            // The default 640x480 is too coarse for a name on a TV across the room
            imageAnalysisResolutionSelector = ResolutionSelector.Builder()
                .setResolutionStrategy(ResolutionStrategy(Size(1920, 1080), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build()
            setImageAnalysisAnalyzer(reader.executor, reader)
        }
    }
    DisposableEffect(controller, owner) {
        val main = ContextCompat.getMainExecutor(context)
        controller.initializationFuture.addListener({
            runCatching {
                controller.initializationFuture.get()
                if (!controller.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)) controller.cameraSelector = CameraSelector.DEFAULT_FRONT_CAMERA
            }.onFailure { failed = true }
        }, main)
        runCatching { controller.bindToLifecycle(owner) }.onFailure { failed = true }
        view.keepScreenOn = true
        onDispose {
            view.keepScreenOn = false
            controller.clearImageAnalysisAnalyzer()
            controller.unbind()
        }
    }
    if (failed) Notice(modifier) { NoticeText("The camera didn't start. Close other apps that use it, or pick a screenshot instead.") }
    else AndroidView(
        factory = { PreviewView(it).apply { this.controller = controller } },
        modifier = modifier.clip(RoundedCornerShape(0.dp)).semantics { contentDescription = "Camera view" }
    )
}

@Composable
internal fun ScanResults(
    gameId: String,
    scan: EnemyScan?,
    found: Map<String, Boolean>,
    talk: Map<String, String>,
    message: String?,
    live: Boolean,
    onPick: () -> Unit,
    onEnemyClick: (Enemy) -> Unit,
    modifier: Modifier = Modifier
) {
    val guard = rememberSpoilerGuard()
    val reveal = rememberSpoilerRevealer()
    val entries = remember(scan, found) {
        scan?.let { s -> found.flatMap { (name, exact) -> s.entries(name, exact) } }.orEmpty()
            .distinctBy { it.enemy.name to it.places }
    }
    LazyColumn(modifier, contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (message != null) item { Text(message, color = TextPrimary, style = MaterialTheme.typography.bodyMedium) }
        items(entries, key = { "${it.enemy.name}_${it.places}" }) { entry ->
            // The boss is on the player's own screen, so it is no spoiler, unless the name was only guessed
            val hidden = guard.hidesBoss(gameId, entry.enemy.name)
            val sameName = entries.count { it.enemy.name == entry.enemy.name } > 1
            if (hidden && (!entry.exact || sameName)) EnemyCard(entry.enemy, gameId, onClick = { onEnemyClick(entry.enemy) }, isSpoiler = true)
            else {
                if (hidden) LaunchedEffect(entry.enemy.name) { reveal(SpoilerGuard.bossKey(gameId, entry.enemy.name)) }
                ScanCard(gameId, entry, talk[entry.enemy.name]) { onEnemyClick(entry.enemy) }
            }
        }
        if (entries.isEmpty() && live) item {
            Text("Hold the enemy's name in view. If it doesn't show in the fight, open the enemy's analysis screen. Pinch to zoom in.",
                color = TextSecondary, style = MaterialTheme.typography.bodyMedium)
        }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onPick, contentPadding = PaddingValues(horizontal = 0.dp)) { Text("Pick a screenshot instead") }
            }
            Text("Reads English names only. Google's text reader works on your phone and sends Google usage data, never the picture.", color = TextDisabled, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun ScanCard(gameId: String, entry: EnemyScan.Found, talk: String?, onClick: () -> Unit) {
    val enemy = entry.enemy
    val images = rememberShouldLoadImages()
    Surface(shape = RoundedCornerShape(8.dp), color = SurfaceCard, border = BorderStroke(1.dp, HairlineSoft), modifier = Modifier.fillMaxWidth()) {
        Column(
            Modifier.fillMaxWidth().clickable(onClickLabel = "Open details", role = Role.Button, onClick = onClick).padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (images) {
                    ProfileImage(
                        name = enemy.persona_name ?: enemy.name,
                        isEnemy = enemy.persona_name == null || enemy.isBoss || enemy.isMiniBoss, size = 44, gameId = gameId
                    )
                    Spacer(Modifier.width(12.dp))
                }
                Column(Modifier.weight(1f)) {
                    val persona = enemy.persona_name?.takeIf { it.isNotBlank() && it != enemy.name }?.let { " ($it)" }.orEmpty()
                    Text(enemy.name + persona, color = TextPrimary, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Text(DungeonGuide.weakText(gameId, enemy), color = AccentRed.readable(), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                }
            }
            if (enemy.hasOwnResists) Affinities(gameId, enemy.resists)
            // Forms and parts have their own affinities
            (enemy.phases.orEmpty().flatMap { phase -> listOf(phase.name to phase.resists) + phase.parts.orEmpty().map { it.name to it.resists } } +
                enemy.parts.orEmpty().map { it.name to it.resists })
                .filter { (_, resists) -> (resists as String?).orEmpty().isNotBlank() }
                .forEach { (name, resists) ->
                    Text(name, color = TextSecondary, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
                    Affinities(gameId, resists)
                }
            if (talk != null) Text(talk, color = TextPrimary, style = MaterialTheme.typography.bodySmall)
            Text(placesText(entry.places), color = TextSecondary, style = MaterialTheme.typography.bodySmall)
            if (!entry.exact) Text("Some letters were hard to read, so check the name.", color = TextSecondary, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun Affinities(gameId: String, resists: String) =
    AffinityElementMatrix(gameId = gameId, grouped = remember(resists, gameId) { ResistanceUtils.formatResistancesGrouped(resists, gameId) })

private fun placesText(places: List<String>): String =
    if (places.size <= 3) places.joinToString("\n") else places.take(2).joinToString("\n") + "\nand ${places.size - 2} more places"
