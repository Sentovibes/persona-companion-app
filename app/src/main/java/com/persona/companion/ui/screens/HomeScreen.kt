package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.border
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.navigation.NavController
import com.persona.companion.R
import com.persona.companion.data.SeriesData
import com.persona.companion.models.PersonaSeries
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.AdaptiveSeriesLayout
import com.persona.companion.ui.components.CastButton
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.spokenAs
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.DeviceType
import com.persona.companion.utils.JsonLoader
import com.persona.companion.utils.rememberContentPadding
import com.persona.companion.utils.rememberDeviceType
import com.persona.companion.utils.rememberTextScaleFactor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

import androidx.compose.material.icons.filled.Search
import androidx.compose.ui.platform.LocalContext
import com.persona.companion.data.UserPreferences
import com.persona.companion.BuildConfig
import com.persona.companion.ui.components.WhatsNewDialog

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(navController: NavController) {
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    val deviceType = rememberDeviceType()
    val contentPadding = rememberContentPadding()
    val textScale = rememberTextScaleFactor()
    var showWhatsNew by remember {
        mutableStateOf(userPrefs.getLastSeenVersionCode() < BuildConfig.VERSION_CODE)
    }

    var favCount by remember { mutableStateOf(0) }
    var recentCount by remember { mutableStateOf(0) }
    var latestContinue by remember { mutableStateOf<Triple<UserPreferences.RecentItem, Boolean, String?>?>(null) }
    var refreshTrigger by remember { mutableStateOf(0) }

    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                refreshTrigger++
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val spoilerGuard = com.persona.companion.ui.components.rememberSpoilerGuard()
    LaunchedEffect(refreshTrigger) {
        val favs = userPrefs.getFavoritePersonas().size + userPrefs.getFavoriteEnemies().size
        val recPersonas = userPrefs.getRecentPersonas()
        val recEnemies = userPrefs.getRecentEnemies()
        favCount = favs
        recentCount = recPersonas.size + recEnemies.size

        val topPersona = recPersonas.firstOrNull()
        val topEnemy = recEnemies.firstOrNull()
        val usePersona = when {
            topPersona != null && topEnemy != null -> topPersona.timestamp >= topEnemy.timestamp
            topPersona != null -> true
            else -> false
        }
        if (topPersona == null && topEnemy == null) {
            latestContinue = null
        } else if (usePersona && topPersona != null) {
            latestContinue = Triple(topPersona, false, null)
        } else if (topEnemy != null) {
            val resolvedArea = withContext(Dispatchers.IO) {
                val game = SeriesData.findGame(topEnemy.seriesId, topEnemy.gameId)
                val base = game?.enemyPath?.let { JsonLoader.loadEnemies(context, it) }.orEmpty()
                val aigis = game?.aigisEnemyPath?.let { JsonLoader.loadEnemies(context, it) }.orEmpty()
                (base + aigis).firstOrNull { it.name == topEnemy.name }?.area
            }
            latestContinue = Triple(topEnemy, true, resolvedArea)
        }
    }
    
    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { },
                actions = {
                    IconButton(onClick = { navController.navigate(Screen.Search.route) }) {
                        Icon(Icons.Default.Search, contentDescription = "Search", tint = TextPrimary)
                    }
                    // Cast button (only on phone/tablet, not TV)
                    if (deviceType != DeviceType.TV) {
                        CastButton()
                    }
                    IconButton(onClick = { navController.navigate(Screen.Settings.route) }) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Background)
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = contentPadding, vertical = 12.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Header
            Text(
                text = "PERSONA",
                style = MaterialTheme.typography.headlineLarge.copy(
                    fontSize = 42.sp,
                    letterSpacing = 2.sp,
                    fontWeight = FontWeight.SemiBold
                ),
                color = TextPrimary,
                modifier = Modifier.asHeading()
            )
            Text(
                text = "COMPANION",
                style = MaterialTheme.typography.labelLarge.copy(
                    letterSpacing = 4.sp
                ),
                color = TextSecondary
            )

            Spacer(modifier = Modifier.height(if (deviceType == DeviceType.TV) 40.dp else 28.dp))
            
            // Quick access buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Search is already in the top bar, so this row only holds what you saved and viewed
                QuickAccessButton(
                    icon = Icons.Default.Favorite,
                    label = "Favorites",
                    badgeCount = favCount,
                    onClick = { navController.navigate(Screen.Favorites.route) },
                    modifier = Modifier.weight(1f)
                )
                QuickAccessButton(
                    icon = Icons.Default.History,
                    label = "Recent",
                    badgeCount = recentCount,
                    onClick = { navController.navigate(Screen.RecentlyViewed.route) },
                    modifier = Modifier.weight(1f)
                )
            }

            val continueData = latestContinue
            if (continueData != null) {
                val (recentItem, isEnemy, enemyArea) = continueData
                val seriesColor = SeriesData.findSeries(recentItem.seriesId)?.color ?: AccentBrass
                val hideName = isEnemy && spoilerGuard.hidesBoss(recentItem.gameId, recentItem.name)
                val shownName = if (hideName) "Concealed Boss" else recentItem.name
                if (!isEnemy || !enemyArea.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(16.dp))
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(8.dp),
                        color = SurfaceCard,
                        border = BorderStroke(1.dp, seriesColor.copy(alpha = 0.4f))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .clickable(role = Role.Button) {
                                    if (isEnemy && !enemyArea.isNullOrBlank()) {
                                        navController.navigate(
                                            Screen.EnemyDetail.createRoute(
                                                recentItem.seriesId,
                                                recentItem.gameId,
                                                recentItem.name,
                                                enemyArea
                                            )
                                        )
                                    } else {
                                        navController.navigate(
                                            Screen.PersonaDetail.createRoute(
                                                recentItem.seriesId,
                                                recentItem.gameId,
                                                recentItem.name
                                            )
                                        )
                                    }
                                }
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.PlayArrow,
                                contentDescription = null,
                                tint = seriesColor,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Continue",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = seriesColor.readable(),
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    text = "$shownName, ${getGameShortTitle(recentItem.gameId)}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Icon(
                                imageVector = Icons.Default.ChevronRight,
                                contentDescription = null,
                                tint = TextSecondary,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(if (deviceType == DeviceType.TV) 40.dp else 24.dp))

            // Series cards - adaptive layout
            AdaptiveSeriesLayout(
                modifier = Modifier.fillMaxWidth()
            ) {
                SeriesData.allSeries.forEach { series ->
                    val defaultGameId = remember(series.id) { userPrefs.getDefaultGame(series.id) }
                    SeriesCard(
                        series = series,
                        deviceType = deviceType,
                        onSeriesClick = {
                            // If default game is configured, navigate straight to its category; otherwise show game picker
                            if (defaultGameId.isNotBlank() && defaultGameId != "none") {
                                navController.navigate(Screen.Category.createRoute(series.id, defaultGameId))
                            } else {
                                navController.navigate(Screen.GameSelection.createRoute(series.id))
                            }
                        },
                        onGameClick = { gameId ->
                            when (gameId) {
                                "__picker__" -> navController.navigate(Screen.GameSelection.createRoute(series.id))
                                "__revival__" -> navController.navigate(Screen.Revival.route)
                                else -> navController.navigate(Screen.Category.createRoute(series.id, gameId))
                            }
                        },
                        modifier = when (deviceType) {
                            DeviceType.PHONE -> Modifier.fillMaxWidth()
                            DeviceType.TABLET -> Modifier.weight(1f)
                            DeviceType.TV, DeviceType.CAST -> Modifier.weight(1f)
                        }
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))
            val puzzleLine = remember(refreshTrigger) {
                val day = com.persona.companion.fusion.DailyPuzzle.dayIndex(java.time.LocalDate.now())
                val save = userPrefs.getPuzzleSave()
                val solved = save.games.orEmpty().values.count { it.day == day && it.done == com.persona.companion.fusion.DailyPuzzle.SOLVED }
                val streak = com.persona.companion.fusion.DailyPuzzle.liveStreak(save.streak, day)
                (if (solved > 1) "Solved today in $solved games" else if (solved == 1) "Solved today" else "Can you fuse it in the fewest steps?") +
                    if (streak > 1) ", $streak day streak" else ""
            }
            Surface(
                onClick = { navController.navigate(Screen.Puzzle.route) },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(8.dp),
                color = SurfaceCard,
                border = BorderStroke(1.dp, Hairline)
            ) {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Daily fusion puzzle", color = TextPrimary, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                        Text(puzzleLine, color = TextSecondary, style = MaterialTheme.typography.labelSmall)
                    }
                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(20.dp))
                }
            }

            Spacer(modifier = Modifier.height(if (deviceType == DeviceType.TV) 40.dp else 24.dp))

            Text(
                text = "Community-driven, open source",
                style = MaterialTheme.typography.labelSmall,
                color = TextDisabled
            )
        }
    }

    if (showWhatsNew) {
        WhatsNewDialog(
            versionName = BuildConfig.VERSION_NAME,
            versionCode = BuildConfig.VERSION_CODE,
            onDismiss = {
                userPrefs.setLastSeenVersionCode(BuildConfig.VERSION_CODE)
                showWhatsNew = false
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SeriesCard(
    series: PersonaSeries,
    deviceType: DeviceType,
    onSeriesClick: () -> Unit,
    onGameClick: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val cardHeight = when (deviceType) {
        DeviceType.PHONE -> 124.dp
        DeviceType.TABLET -> 140.dp
        DeviceType.TV, DeviceType.CAST -> 164.dp
    }

    val logoRes = when (series.id) {
        "p3" -> R.drawable.p3r_logo
        "p4" -> R.drawable.p4g_logo
        "p5" -> R.drawable.p5r_logo
        else -> null
    }

    Box(
        modifier = modifier
            .heightIn(min = cardHeight)
            .clip(RoundedCornerShape(12.dp))
            .background(seriesFill(series))
            .border(1.dp, Hairline, RoundedCornerShape(12.dp))
            .dpadEnter(if (deviceType == DeviceType.PHONE) Key.DirectionRight else Key.DirectionDown)
            .clickable(role = Role.Button, onClick = onSeriesClick),
        contentAlignment = Alignment.CenterStart
    ) {
        // Chevron icon on right edge
        Icon(
            imageVector = Icons.Default.ChevronRight,
            contentDescription = null,
            tint = Color.White.copy(alpha = 0.6f),
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .padding(end = 12.dp)
                .size(28.dp)
        )

        Column(
            modifier = Modifier
                .heightIn(min = cardHeight)
                .padding(start = 16.dp, top = 12.dp, end = 48.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Official Logo Image or Title fallback
            if (logoRes != null) {
                Image(
                    painter = painterResource(id = logoRes),
                    contentDescription = series.title,
                    contentScale = ContentScale.Fit,
                    alignment = Alignment.CenterStart,
                    modifier = Modifier
                        .height(if (deviceType == DeviceType.PHONE) 48.dp else 56.dp)
                        .fillMaxWidth(0.72f)
                )
            } else {
                Text(
                    text = series.title,
                    style = MaterialTheme.typography.titleLarge,
                    color = Color.White,
                    fontWeight = FontWeight.SemiBold
                )
            }

            // Quick-launch game chips
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val chips = series.games.map { Triple(it.id, getGameShortTitle(it.id), it.title) } +
                    if (series.id == "p4") listOf(Triple("__revival__", "Revival", "Persona 4 Revival")) else emptyList()
                chips.forEach { (id, label, title) ->
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color.Black.copy(alpha = 0.45f),
                        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f)),
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clickable(role = Role.Button) {
                                onGameClick(id)
                            }
                    ) {
                        Text(
                            text = label,
                            modifier = Modifier.spokenAs(title).padding(horizontal = 8.dp, vertical = 4.dp),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 11.sp,
                                color = Color.White
                            )
                        )
                    }
                }
                // 'All' button to pick other game editions
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = Color.Black.copy(alpha = 0.45f),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.40f)),
                    modifier = Modifier
                        .minimumInteractiveComponentSize()
                        .clickable(role = Role.Button) {
                            onGameClick("__picker__")
                        }
                ) {
                    Text(
                        text = "All",
                        modifier = Modifier.spokenAs("All ${series.title} games").padding(horizontal = 8.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 11.sp,
                            color = Color.White
                        )
                    )
                }
            }
        }
    }
}

/** Quiet, dark versions of the series colors, for the cards only. */
private fun seriesFill(series: PersonaSeries): Color = when (series.id) {
    "p3" -> Color(0xFF16324F)
    "p4" -> Color(0xFF4A3A0C)
    "p5" -> Color(0xFF4A1216)
    else -> SurfaceCard
}

private fun getGameShortTitle(gameId: String): String = when (gameId) {
    "p3r" -> "P3R"
    "p3fes" -> "P3 FES"
    "p3p" -> "P3P"
    "p4g" -> "P4G"
    "p4" -> "P4"
    "p5r" -> "P5R"
    "p5" -> "P5"
    else -> gameId.uppercase()
}

@Composable
private fun QuickAccessButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    badgeCount: Int = 0,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val textScale = rememberTextScaleFactor()
    
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 56.dp)
                .clickable(role = Role.Button, onClick = onClick),
            contentAlignment = Alignment.Center
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = TextPrimary,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = label,
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextPrimary,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (badgeCount > 0) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = SurfaceRaised
                    ) {
                        Text(
                            text = if (badgeCount > 99) "99+" else "$badgeCount",
                            style = MaterialTheme.typography.labelSmall,
                            color = TextSecondary,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.spokenAs("$badgeCount items").padding(horizontal = 4.dp, vertical = 2.dp)
                        )
                    }
                }
            }
        }
    }
}
