package com.persona.companion.ui.screens

import android.graphics.Bitmap
import android.util.Log
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.text.style.TextAlign
import com.persona.companion.data.SeriesData
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadStop
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.utils.JsonLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.R
import com.persona.companion.cast.CastManager
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Enemy
import com.persona.companion.ui.components.AdaptiveDetailLayout
import com.persona.companion.ui.components.AffinityGroupedSection
import com.persona.companion.ui.components.FullImageDialog
import com.persona.companion.ui.components.Artwork
import com.persona.companion.utils.ResistanceUtils
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DeviceType
import com.persona.companion.utils.FilterUtils
import com.persona.companion.utils.ImageUtils
import com.persona.companion.utils.rememberContentPadding
import com.persona.companion.utils.rememberDeviceType
import com.persona.companion.utils.rememberShouldLoadImages
import com.persona.companion.utils.rememberTextScaleFactor

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EnemyDetailScreen(
    seriesId: String,
    gameId: String,
    enemyName: String,
    enemyArea: String = "Unknown",
    onBack: () -> Unit
) {
    val context = LocalContext.current
    var enemy by remember { mutableStateOf<Enemy?>(null) }
    var notFound by remember { mutableStateOf(false) }

    LaunchedEffect(seriesId, gameId, enemyName, enemyArea) {
        enemy = withContext(Dispatchers.IO) {
            val game = SeriesData.findGame(seriesId, gameId)
            val enemies = listOfNotNull(game?.enemyPath, game?.aigisEnemyPath)
                .flatMap { JsonLoader.loadEnemies(context, it) }
            enemies.find { it.name == enemyName && it.area == enemyArea } ?: enemies.find { it.name == enemyName }
        }
        notFound = enemy == null
    }

    if (enemy != null) {
        EnemyDetailScreen(enemy = enemy!!, gameId = gameId, onBack = onBack)
    } else if (notFound) {
        Column(
            modifier = androidx.compose.ui.Modifier.fillMaxSize().padding(24.dp),
            horizontalAlignment = androidx.compose.ui.Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text("No data for $enemyName", color = TextPrimary, style = MaterialTheme.typography.titleMedium)
            Spacer(androidx.compose.ui.Modifier.height(16.dp))
            OutlinedButton(onClick = onBack, shape = RoundedCornerShape(8.dp)) {
                Text("Go back", color = TextPrimary)
            }
        }
    } else {
        // Loading state
        Box(modifier = androidx.compose.ui.Modifier.fillMaxSize(), contentAlignment = androidx.compose.ui.Alignment.Center) {
            CircularProgressIndicator()
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EnemyDetailScreen(
    enemy: Enemy,
    gameId: String = "",
    onBack: () -> Unit
) {
    Log.d("EnemyDetailScreen", "========================================")
    Log.d("EnemyDetailScreen", "EnemyDetailScreen COMPOSING")
    Log.d("EnemyDetailScreen", "Enemy: ${enemy.name}")
    Log.d("EnemyDetailScreen", "Game ID: $gameId")
    Log.d("EnemyDetailScreen", "========================================")
    
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    
    // Extract seriesId from gameId (e.g., "p3r" -> "p3")
    val seriesId = when {
        gameId.startsWith("p3") -> "p3"
        gameId.startsWith("p4") -> "p4"
        gameId.startsWith("p5") -> "p5"
        else -> ""
    }
    
    val enemyId = FilterUtils.getEnemyId(seriesId, gameId, enemy)
    var isFavorite by remember { mutableStateOf(userPrefs.isFavoriteEnemy(enemyId)) }
    var showFullImage by remember { mutableStateOf(false) }
    val shouldLoadImages = rememberShouldLoadImages()
    val deviceType = rememberDeviceType()
    val textScale = rememberTextScaleFactor()
    
    LaunchedEffect(enemy) {
        userPrefs.addRecentEnemy(gameId.take(2), gameId, enemy.name)
    }
    
    // Broadcast to cast if connected
    LaunchedEffect(enemy.name, enemy.level, enemy.hp) {
        try {
            Log.d("EnemyDetailScreen", "=== LaunchedEffect START ===")
            Log.d("EnemyDetailScreen", "Enemy: ${enemy.name}")
            Log.d("EnemyDetailScreen", "Is boss: ${enemy.isBoss}")
            Log.d("EnemyDetailScreen", "Is mini boss: ${enemy.isMiniBoss}")
            Log.d("EnemyDetailScreen", "Server running: ${CastManager.isServerRunning()}")
            
            if (CastManager.isServerRunning()) {
                Log.d("EnemyDetailScreen", "Broadcasting enemy to cast...")
                // Add a small delay to ensure the screen is fully composed
                kotlinx.coroutines.delay(100)
                CastManager.broadcastEnemy(enemy, gameId)
                Log.d("EnemyDetailScreen", "Broadcast call complete")
            } else {
                Log.d("EnemyDetailScreen", "Server not running, skipping broadcast")
            }
            Log.d("EnemyDetailScreen", "=== LaunchedEffect END ===")
        } catch (e: Exception) {
            Log.e("EnemyDetailScreen", "=== LaunchedEffect FAILED ===", e)
            Log.e("EnemyDetailScreen", "Error: ${e.message}")
        }
    }
    
    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { 
                    Text(
                        enemy.name, 
                        color = TextPrimary,
                        style = MaterialTheme.typography.titleLarge,
                        modifier = Modifier.asHeading()
                    ) 
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
                    }
                },
                actions = {
                    IconButton(onClick = {
                        val game = com.persona.companion.data.SeriesData.allSeries
                            .flatMap { it.games }
                            .find { it.id == gameId }
                        com.persona.companion.utils.ShareUtils.shareEnemy(
                            context,
                            enemy,
                            game?.title ?: "Persona",
                            gameId
                        )
                    }) {
                        Icon(
                            imageVector = Icons.Default.Share,
                            contentDescription = "Share",
                            tint = TextSecondary
                        )
                    }
                    IconToggleButton(checked = isFavorite, onCheckedChange = {
                        if (isFavorite) {
                            userPrefs.removeFavoriteEnemy(enemyId)
                        } else {
                            userPrefs.addFavoriteEnemy(enemyId)
                        }
                        isFavorite = !isFavorite
                    }) {
                        Icon(
                            imageVector = if (isFavorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                            contentDescription = "Favorite",
                            tint = if (isFavorite) AccentRed else TextSecondary
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        AdaptiveDetailLayout(
            modifier = Modifier.padding(padding),
            statsContent = {
                EnemyStatsContent(
                    enemy = enemy, 
                    gameId = gameId, 
                    textScale = textScale,
                    onImageClick = { showFullImage = true }
                )
            },
            imageContent = {
                if (shouldLoadImages) {
                    EnemyImagePlaceholder(enemy = enemy, gameId = gameId)
                }
            }
        )
        
        // Show full-size image dialog when clicked
        if (showFullImage) {
            FullImageDialog(
                name = enemy.pictureName,
                isEnemy = true,
                gameId = gameId,
                onDismiss = { showFullImage = false }
            )
        }
    }
}

/** A boss's picture, name and health in the middle, like on the website. */
@Composable
private fun BossHero(enemy: Enemy, gameId: String, onImageClick: () -> Unit) {
    val accent = SeriesData.seriesColor(gameId)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .dpadStop()
            .clip(RoundedCornerShape(12.dp))
            .background(accent.copy(alpha = 0.07f))
            .padding(horizontal = 16.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Artwork(
            name = enemy.pictureName,
            isEnemy = true,
            gameId = gameId,
            modifier = Modifier.padding(bottom = 16.dp).size(120.dp),
            onClick = onImageClick
        )
        Text(
            text = enemy.name,
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = accent.readable(),
            textAlign = TextAlign.Center
        )
        Text(
            text = "${enemy.arcana}, Level ${enemy.level}",
            style = MaterialTheme.typography.bodyLarge,
            color = TextSecondary,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 4.dp, bottom = 16.dp)
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            listOf(enemy.displayHp to "HP", enemy.displaySp to "SP").forEach { (value, label) ->
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .readAsOne()
                        .clip(RoundedCornerShape(8.dp))
                        .background(SurfaceCard)
                        .padding(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(text = value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = TextPrimary, textAlign = TextAlign.Center)
                    Text(text = label, style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                }
            }
        }
    }
}

@Composable
private fun EnemyStatsContent(
    enemy: Enemy,
    gameId: String,
    textScale: Float,
    onImageClick: () -> Unit = {}
) {
    val deviceType = rememberDeviceType()
    val shouldLoadImages = rememberShouldLoadImages()
    
    // Tablets and TVs show the picture in its own column
    val showArtwork = deviceType == DeviceType.PHONE && shouldLoadImages
    
    if (showArtwork && (enemy.isBoss || enemy.isMiniBoss)) BossHero(enemy, gameId, onImageClick)
    else Column(
        modifier = Modifier
            .fillMaxWidth()
            .dpadStop()
            .clip(RoundedCornerShape(12.dp))
            .background(SurfaceCard)
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = enemy.arcana,
                    style = MaterialTheme.typography.titleMedium,
                    color = TextSecondary
                )
                Text(
                    text = "Level ${enemy.level}",
                    style = MaterialTheme.typography.bodyLarge,
                    color = TextPrimary
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    text = "${enemy.displayHp} HP",
                    style = MaterialTheme.typography.bodyLarge,
                    color = TextPrimary
                )
                Text(
                    text = "${enemy.displaySp} SP",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextSecondary
                )
            }
        }
        if (showArtwork) {
            Artwork(
                name = enemy.pictureName,
                isEnemy = true,
                gameId = gameId,
                modifier = Modifier.padding(top = 16.dp).fillMaxWidth().height(200.dp),
                onClick = onImageClick
            )
        }
    }
    
    Spacer(modifier = Modifier.height(16.dp))
    
    // Version (for P5 bosses)
    if (!enemy.version.isNullOrEmpty()) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = SurfaceCard)
        ) {
            Text(
                text = enemy.version,
                style = MaterialTheme.typography.bodyMedium,
                color = TextSecondary,
                modifier = Modifier.padding(16.dp)
            )
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
    
    // Stats (if available)
    if (enemy.stats != null) {
        SectionCard(title = "Stats", textScale = textScale) {
            StatRow("Strength", enemy.stats.strength, textScale)
            StatRow("Magic", enemy.stats.magic, textScale)
            StatRow("Endurance", enemy.stats.endurance, textScale)
            StatRow("Agility", enemy.stats.agility, textScale)
            StatRow("Luck", enemy.stats.luck, textScale)
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
    
    // Resistances
    if (enemy.hasOwnResists) {
        SectionCard(title = "Affinities & Resistances", textScale = textScale) {
            val grouped = remember(enemy.resists, gameId) {
                ResistanceUtils.formatResistancesGrouped(enemy.resists, gameId)
            }
            AffinityGroupedSection(
                grouped = grouped,
                gameId = gameId,
                emptyText = "No special resistances"
            )
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
    
    // Skills
    if (enemy.skills.isNotEmpty()) {
        SectionCard(title = "Skills", textScale = textScale) {
            enemy.skills.forEach { skill ->
                Text(
                    text = skill,
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextPrimary,
                    modifier = Modifier.padding(vertical = 2.dp)
                )
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
    }
    
    // Phases (for multi-phase bosses)
    if (!enemy.phases.isNullOrEmpty()) {
        enemy.phases.forEach { phase ->
            SectionCard(title = "Phase: ${phase.name}", textScale = textScale) {
                // Forms that share one HP bar carry no numbers of their own
                if (phase.hp > 0) InfoRow("HP", phase.hp.toString(), textScale)
                if (phase.sp > 0) InfoRow("SP", phase.sp.toString(), textScale)
                
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Affinities & Resistances",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextSecondary,
                    modifier = Modifier.asHeading().padding(bottom = 8.dp)
                )
                val phaseGrouped = remember(phase.resists, gameId) {
                    ResistanceUtils.formatResistancesGrouped(phase.resists, gameId)
                }
                AffinityGroupedSection(
                    grouped = phaseGrouped,
                    gameId = gameId,
                    emptyText = "No special resistances"
                )
                
                if (phase.skills.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Skills",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary,
                        modifier = Modifier.asHeading().padding(bottom = 4.dp)
                    )
                    phase.skills.forEach { skill ->
                        Text(
                            text = skill,
                            style = MaterialTheme.typography.bodySmall.copy(
                            fontSize = MaterialTheme.typography.bodySmall.fontSize,                            ),
                            color = TextPrimary,
                            modifier = Modifier.padding(vertical = 2.dp)
                        )
                    }
                }
                
                // Parts within phase
                if (!phase.parts.isNullOrEmpty()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Parts",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary,
                        modifier = Modifier.asHeading().padding(bottom = 4.dp)
                    )
                    phase.parts.forEach { part ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(Surface)
                                .padding(8.dp)
                        ) {
                            Text(
                                text = part.name,
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary
                            )
                            Text(
                                text = "HP: ${part.hp}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
    
    // Parts (for bosses with parts but no phases)
    if (!enemy.parts.isNullOrEmpty() && enemy.phases.isNullOrEmpty()) {
        enemy.parts.forEach { part ->
            SectionCard(title = "Part: ${part.name}", textScale = textScale) {
                InfoRow("HP", part.hp.toString(), textScale)
                if (part.sp != null) {
                    InfoRow("SP", part.sp.toString(), textScale)
                }
                
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Affinities & Resistances",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextSecondary,
                    modifier = Modifier.asHeading().padding(bottom = 8.dp)
                )
                val partGrouped = remember(part.resists, gameId) {
                    ResistanceUtils.formatResistancesGrouped(part.resists, gameId)
                }
                AffinityGroupedSection(
                    grouped = partGrouped,
                    gameId = gameId,
                    emptyText = "No special resistances"
                )
                
                if (!part.skills.isNullOrEmpty()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Skills",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextSecondary,
                        modifier = Modifier.asHeading().padding(bottom = 4.dp)
                    )
                    part.skills.forEach { skill ->
                        Text(
                            text = skill,
                            style = MaterialTheme.typography.bodySmall.copy(
                            fontSize = MaterialTheme.typography.bodySmall.fontSize,                            ),
                            color = TextPrimary,
                            modifier = Modifier.padding(vertical = 2.dp)
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
    
    // Location & Drops
    if (enemy.drops != null) {
        SectionCard(title = "Location & Drops", textScale = textScale) {
            if (enemy.area.isNotEmpty() && enemy.area != "Unknown") {
                InfoRow("Area", enemy.area, textScale)
            }
            if (enemy.exp > 0) {
                InfoRow("EXP", enemy.exp.toString(), textScale)
            }
            if (enemy.drops.gem != "-") {
                InfoRow("Gem Drop", enemy.drops.gem, textScale)
            }
            if (enemy.drops.item != "-") {
                InfoRow("Item Drop", enemy.drops.item, textScale)
            }
        }
    }
}

@Composable
private fun EnemyImagePlaceholder(enemy: Enemy, gameId: String) {
    val context = LocalContext.current
    var bitmap by remember { mutableStateOf<Bitmap?>(null) }
    
    // Load image on IO dispatcher
    LaunchedEffect(enemy.name, gameId) {
        bitmap = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            val imagePath = ImageUtils.getImagePath(enemy.pictureName, isEnemy = true, gameId = gameId)
            ImageUtils.loadImageFromAssets(context, imagePath)
        }
    }
    
    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap!!.asImageBitmap(),
                contentDescription = "Image of ${enemy.name}",
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Fit
            )
        } else {
            // Fallback if no image
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .clip(RoundedCornerShape(12.dp))
                    .background(SurfaceCard),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = Icons.Default.Person,
                        contentDescription = null,
                        tint = TextSecondary.copy(alpha = 0.3f),
                        modifier = Modifier.size(120.dp)
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Text(
                        text = enemy.name,
                        style = MaterialTheme.typography.headlineMedium,
                        color = TextSecondary
                    )
                }
            }
        }
    }
}

@Composable
fun SectionCard(
    title: String,
    textScale: Float = 1.0f,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .dpadStop()
            .clip(RoundedCornerShape(12.dp))
            .background(SurfaceCard)
            .padding(16.dp)
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            modifier = Modifier.asHeading().padding(bottom = 12.dp)
        )
        content()
    }
}

@Composable
fun StatRow(label: String, value: Int, textScale: Float = 1.0f) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .readAsOne()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary
        )
        Text(
            text = value.toString(),
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary
        )
    }
}

@Composable
fun InfoRow(label: String, value: String, textScale: Float = 1.0f) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .readAsOne()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium,
            color = TextPrimary,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1f).padding(start = 16.dp)
        )
    }
}

fun parseResistances(resists: String, gameId: String = ""): String =
    com.persona.companion.utils.ResistanceUtils.formatResistances(resists, gameId)
        .joinToString("\n")
        .ifEmpty { "No special resistances" }
