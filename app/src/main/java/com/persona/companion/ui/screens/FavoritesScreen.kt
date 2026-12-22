package com.persona.companion.ui.screens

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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.persona.companion.data.PersonaRepository
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.Enemy
import com.persona.companion.models.Persona
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FavoritesScreen(navController: NavController) {
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    val personaRepo = remember { PersonaRepository(context) }
    
    val spoilerGuard = rememberSpoilerGuard()
    val revealed = remember { mutableStateMapOf<String, Boolean>() }
    val saveReveal = com.persona.companion.ui.components.rememberSpoilerRevealer()
    var selectedTab by remember { mutableStateOf(0) }
    val tabs = listOf("Personas", "Enemies")
    
    // Load favorite personas async
    var favoritePersonas by remember { mutableStateOf<List<Triple<String, String, Persona>>?>(null) }
    LaunchedEffect(Unit) {
        val ids = userPrefs.getFavoritePersonas()
        favoritePersonas = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            ids.mapNotNull { id ->
                val parts = id.split("_", limit = 3)
                if (parts.size == 3) {
                    val (seriesId, gameId, name) = parts
                    val game = SeriesData.findGame(seriesId, gameId)
                    game?.let {
                        personaRepo.getPersonaByName(it.dataPath, name)?.let { persona ->
                            Triple(seriesId, gameId, persona)
                        }
                    }
                } else null
            }
        }
    }

    // Load favorite enemies async
    var favoriteEnemies by remember { mutableStateOf<List<Triple<String, String, Enemy>>?>(null) }
    LaunchedEffect(Unit) {
        val ids = userPrefs.getFavoriteEnemies()
        favoriteEnemies = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            ids.mapNotNull { id ->
                val parts = id.split("_", limit = 3)
                if (parts.size == 3) {
                    val (seriesId, gameId, name) = parts
                    val game = SeriesData.findGame(seriesId, gameId)
                    game?.enemyPath?.let { enemyPath ->
                        val enemies = JsonLoader.loadEnemies(context, enemyPath)
                        enemies.find { it.name == name }?.let { enemy ->
                            Triple(seriesId, gameId, enemy)
                        }
                    }
                } else null
            }
        }
    }
    
    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Favorites", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            TabRow(
                selectedTabIndex = selectedTab,
                containerColor = Surface,
                contentColor = TextPrimary
            ) {
                tabs.forEachIndexed { index, title ->
                    Tab(
                        selected = selectedTab == index,
                        onClick = { selectedTab = index },
                        text = { Text(title) }
                    )
                }
            }
            
            when (selectedTab) {
                0 -> {
                    val shown = favoritePersonas
                    if (shown == null) {
                        // Still loading, and too quick for a spinner
                    } else if (shown.isEmpty()) {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "No favorite personas yet",
                                color = TextSecondary,
                                style = MaterialTheme.typography.bodyLarge
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(shown) { (seriesId, gameId, persona) ->
                                val series = SeriesData.findSeries(seriesId)
                                if (series != null) {
                                    PersonaRow(
                                        persona = persona,
                                        accentColor = series.color,
                                        onClick = {
                                            navController.navigate(
                                                Screen.PersonaDetail.createRoute(seriesId, gameId, persona.name)
                                            )
                                        }
                                    )
                                }
                            }
                        }
                    }
                }
                1 -> {
                    val shown = favoriteEnemies
                    if (shown == null) {
                        // Still loading, and too quick for a spinner
                    } else if (shown.isEmpty()) {
                        Box(
                            modifier = Modifier.fillMaxSize(),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "No favorite enemies yet",
                                color = TextSecondary,
                                style = MaterialTheme.typography.bodyLarge
                            )
                        }
                    } else {
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(shown) { (seriesId, gameId, enemy) ->
                                val revealKey = "${gameId}_${enemy.name}"
                                val concealed = revealed[revealKey] != true && spoilerGuard.hidesBoss(gameId, enemy.name)
                                EnemyRow(
                                    enemy = enemy,
                                    isConcealed = concealed,
                                    onClick = {
                                        if (concealed) {
                                            revealed[revealKey] = true
                                            saveReveal(com.persona.companion.utils.SpoilerGuard.bossKey(gameId, enemy.name))
                                        } else {
                                            navController.navigate(
                                                Screen.EnemyDetail.createRoute(seriesId, gameId, enemy.name, enemy.area)
                                            )
                                        }
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}


@Composable
private fun PersonaRow(persona: Persona, accentColor: androidx.compose.ui.graphics.Color, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(SurfaceCard)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = accentColor.copy(alpha = 0.15f)
        ) {
            Text(
                text = "${persona.level}",
                style = MaterialTheme.typography.labelLarge,
                color = accentColor.readable(),
                fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
            )
        }
        Spacer(Modifier.width(16.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = persona.name,
                style = MaterialTheme.typography.bodyLarge,
                color = TextPrimary,
                fontWeight = androidx.compose.ui.text.font.FontWeight.Medium
            )
            Text(
                text = persona.arcana ?: "Unknown",
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
        }
    }
}

@Composable
private fun EnemyRow(enemy: Enemy, isConcealed: Boolean = false, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(SurfaceCard)
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = AccentRed.copy(alpha = 0.15f)
        ) {
            Text(
                text = if (isConcealed) "?" else "${enemy.level}",
                style = MaterialTheme.typography.labelLarge,
                color = AccentRed.readable(),
                fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
            )
        }
        Spacer(Modifier.width(16.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = if (isConcealed) "Concealed Boss (Spoiler)" else enemy.name,
                style = MaterialTheme.typography.bodyLarge,
                color = TextPrimary,
                fontWeight = androidx.compose.ui.text.font.FontWeight.Medium
            )
            Text(
                text = if (isConcealed) "Tap to reveal" else enemy.arcana,
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )
        }
    }
}
