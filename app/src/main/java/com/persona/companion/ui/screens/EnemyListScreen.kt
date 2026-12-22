package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.persona.companion.models.Enemy
import com.persona.companion.ui.components.EnemyFilterSheet
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.components.WeaknessRow
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.EnemyListViewModel
import com.persona.companion.utils.enemyImage
import com.persona.companion.utils.rememberShouldLoadImages

enum class EnemyTab {
    ENEMIES, MINI_BOSSES, MAIN_BOSSES
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EnemyListScreen(
    seriesId: String,
    gameId: String,
    gameTitle: String,
    enemyPath: String?,
    aigisEnemyPath: String? = null,
    onBack: () -> Unit,
    onEnemyClick: (Enemy) -> Unit,
    onScan: (() -> Unit)? = null,
    viewModel: EnemyListViewModel = viewModel()
) {
    val context = LocalContext.current
    val userPrefs = remember { com.persona.companion.data.UserPreferences(context) }
    val isCompactView = remember { userPrefs.isCompactView() }
    val spoilerGuard = rememberSpoilerGuard()
    val state by viewModel.state.collectAsState()
    var selectedTab by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(EnemyTab.ENEMIES) }
    var searchQuery by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("") }
    var showFilterSheet by remember { mutableStateOf(false) }
    
    LaunchedEffect(enemyPath, aigisEnemyPath) {
        viewModel.loadEnemies(enemyPath, aigisEnemyPath, gameId, seriesId)
    }
    
    // Filter enemies by category and search
    val filteredEnemies = remember(state.filtered, selectedTab, searchQuery) {
        val byCategory = when (selectedTab) {
            EnemyTab.ENEMIES -> state.filtered.filter { !it.isMiniBoss && !it.isBoss }
            EnemyTab.MINI_BOSSES -> state.filtered.filter { it.isMiniBoss }
            EnemyTab.MAIN_BOSSES -> state.filtered.filter { it.isBoss }
        }
        
        if (searchQuery.isBlank()) {
            byCategory
        } else {
            byCategory.filter { 
                com.persona.companion.utils.SearchText.matches(searchQuery, it.name, it.arcana, it.area)
            }
        }
    }
    
    val enemyCount = state.filtered.count { !it.isMiniBoss && !it.isBoss }
    val miniBossCount = state.filtered.count { it.isMiniBoss }
    val mainBossCount = state.filtered.count { it.isBoss }
    
    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("$gameTitle - Enemies", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
                    }
                },
                actions = {
                    com.persona.companion.ui.components.FilterButton(state.filters.activeCount) { showFilterSheet = true }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        when {
            state.isLoading -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator()
                }
            }
            state.errorMessage != null -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = state.errorMessage ?: "",
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
            state.enemies.isEmpty() -> {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No enemies available",
                        color = TextSecondary
                    )
                }
            }
            else -> {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(padding)
                ) {
                    // Search Bar
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        placeholder = { Text("Search", color = TextDisabled) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Default.Search,
                                contentDescription = null,
                                tint = TextSecondary
                            )
                        },
                        trailingIcon = {
                            if (searchQuery.isNotEmpty()) {
                                IconButton(onClick = { searchQuery = "" }) {
                                    Icon(
                                        imageVector = Icons.Default.Close,
                                        contentDescription = "Clear search",
                                        tint = TextSecondary
                                    )
                                }
                            } else if (onScan != null) {
                                IconButton(onClick = onScan) {
                                    Icon(
                                        imageVector = Icons.Default.PhotoCamera,
                                        contentDescription = "Scan an enemy with the camera",
                                        tint = TextSecondary
                                    )
                                }
                            }
                        },
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = TextPrimary,
                            unfocusedTextColor = TextPrimary,
                            focusedBorderColor = TextSecondary,
                            unfocusedBorderColor = TextDisabled,
                            cursorColor = TextPrimary
                        ),
                        singleLine = true
                    )
                    
                    // Tabs
                    TabRow(
                        selectedTabIndex = selectedTab.ordinal,
                        containerColor = Surface,
                        contentColor = TextPrimary
                    ) {
                        Tab(
                            selected = selectedTab == EnemyTab.ENEMIES,
                            onClick = { selectedTab = EnemyTab.ENEMIES },
                            text = {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("Enemies")
                                    Text(
                                        text = "($enemyCount)",
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        )
                        Tab(
                            selected = selectedTab == EnemyTab.MINI_BOSSES,
                            onClick = { selectedTab = EnemyTab.MINI_BOSSES },
                            text = {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("Mini Bosses")
                                    Text(
                                        text = "($miniBossCount)",
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        )
                        Tab(
                            selected = selectedTab == EnemyTab.MAIN_BOSSES,
                            onClick = { selectedTab = EnemyTab.MAIN_BOSSES },
                            text = {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text("Main Bosses")
                                    Text(
                                        text = "($mainBossCount)",
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        )
                    }
                    
                    // Enemy List
                    if (filteredEnemies.isEmpty()) {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (searchQuery.isNotEmpty()) {
                                    "No enemies found matching \"$searchQuery\""
                                } else {
                                    when (selectedTab) {
                                        EnemyTab.ENEMIES -> "No enemies available"
                                        EnemyTab.MINI_BOSSES -> "No mini bosses available"
                                        EnemyTab.MAIN_BOSSES -> "No main bosses available"
                                    }
                                },
                                color = TextSecondary
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize().imePadding(),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(filteredEnemies, key = { "${it.name}_${it.area ?: ""}" }) { enemy ->
                                EnemyCard(
                                    enemy = enemy,
                                    gameId = gameId,
                                    onClick = { onEnemyClick(enemy) },
                                    isCompact = isCompactView,
                                    isSpoiler = spoilerGuard.hidesBoss(gameId, enemy.name)
                                )
                            }
                        }
                    }
                }
            }
        }
        
        // Filter Sheet
        if (showFilterSheet) {
            EnemyFilterSheet(
                filters = state.filters,
                elements = getElementsForGame(gameId),
                showAigis = state.enemies.any { it.episodeAigis == true },
                countWith = viewModel::countWith,
                onFiltersChanged = { filters ->
                    viewModel.setFilters(filters)
                },
                onDismiss = { showFilterSheet = false }
            )
        }
    }
}

// Helper function to get elements based on game
private fun getElementsForGame(gameId: String): List<String> =
    com.persona.companion.utils.ResistanceUtils.getElementNames(gameId)

@Composable
fun EnemyCard(
    enemy: Enemy,
    gameId: String = "",
    onClick: () -> Unit,
    isCompact: Boolean = false,
    isSpoiler: Boolean = false
) {
    val context = LocalContext.current
    val shouldLoadImages = rememberShouldLoadImages()
    var isRevealed by remember(enemy.name) { mutableStateOf(false) }
    val saveReveal = com.persona.companion.ui.components.rememberSpoilerRevealer()
    val isConcealed = isSpoiler && !isRevealed

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(
                    onClickLabel = if (isConcealed) "Reveal spoiler" else null,
                    role = Role.Button
                ) { if (isConcealed) { isRevealed = true; saveReveal(com.persona.companion.utils.SpoilerGuard.bossKey(gameId, enemy.name)) } else { onClick() } }
                .padding(if (isCompact) 12.dp else 16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
        // Enemy image thumbnail (only if images are available)
        if (shouldLoadImages && !isConcealed) {
            com.persona.companion.ui.components.ProfileImage(
                name = enemy.persona_name ?: enemy.name,
                isEnemy = enemy.persona_name == null || enemy.isBoss || enemy.isMiniBoss,
                size = if (isCompact) 36 else 48,
                gameId = gameId
            )
            
            Spacer(Modifier.width(if (isCompact) 8.dp else 12.dp))
        }
        
        Column(modifier = Modifier.weight(1f)) {
            if (isConcealed) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "Concealed Boss (Spoiler)",
                        style = if (isCompact) MaterialTheme.typography.bodyLarge else MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Color(0xFFE57373).readable()
                    )
                    Spacer(Modifier.width(8.dp))
                    Surface(
                        color = Color(0xFFE57373).copy(alpha = 0.2f),
                        shape = RoundedCornerShape(4.dp)
                    ) {
                        Text(
                            text = "Reveal",
                            color = Color(0xFFEF5350).readable(),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                        )
                    }
                }
                Text(
                    text = "Late-game story boss hidden, tap to view",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextDisabled
                )
            } else {
                Text(
                    text = enemy.name,
                    style = if (isCompact) MaterialTheme.typography.bodyLarge else MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${enemy.arcana}, Lv. ${enemy.level}",
                        style = if (isCompact) MaterialTheme.typography.bodySmall else MaterialTheme.typography.bodyMedium,
                        color = TextSecondary,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (enemy.episodeAigis == true) {
                        Spacer(Modifier.width(8.dp))
                        Surface(
                            color = Persona3Blue.copy(alpha = 0.2f),
                            shape = RoundedCornerShape(4.dp)
                        ) {
                            Text(
                                text = "Episode Aigis",
                                color = Persona3Blue.readable(),
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Spacer(Modifier.width(8.dp))
                    WeaknessRow(enemy.getWeaknesses(gameId))
                }
                if (!isCompact && enemy.area.isNotEmpty() && enemy.area != "Unknown") {
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = enemy.area,
                        style = MaterialTheme.typography.bodySmall,
                        color = TextDisabled
                    )
                }
            }
        }
        
        // HP and EXP would give a hidden boss away
        if (!isConcealed) Column(horizontalAlignment = Alignment.End) {
            Text(
                text = "${enemy.displayHp} HP",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
            if (!isCompact) {
                Text(
                    text = "${enemy.exp} EXP",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextDisabled
                )
            }
        }
    }
    }
}
