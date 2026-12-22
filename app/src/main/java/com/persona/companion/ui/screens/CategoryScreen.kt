package com.persona.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.semantics.Role
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.notSpoken
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.components.spokenAs
import com.persona.companion.ui.viewmodels.CategoryViewModel
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.persona.companion.data.SeriesData
import com.persona.companion.navigation.GameSection
import com.persona.companion.navigation.GameSections
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.PlaythroughsCard
import com.persona.companion.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CategoryScreen(navController: NavController, seriesId: String, gameId: String) {
    val series = SeriesData.findSeries(seriesId) ?: return
    val game   = SeriesData.findGame(seriesId, gameId) ?: return

    val viewModel: CategoryViewModel = viewModel()
    val completedCount by viewModel.completedCount.collectAsState()
    val totalCount by viewModel.totalCount.collectAsState()

    LaunchedEffect(gameId) {
        viewModel.loadGame(gameId)
    }

    val context = androidx.compose.ui.platform.LocalContext.current
    val femc = remember {
        com.persona.companion.data.UserPreferences(context).getP3PProtagonist() ==
            com.persona.companion.data.UserPreferences.P3PProtagonist.FEMC
    }
    // One button per section; screens about the same thing are parts of a section
    val sections = remember(seriesId, gameId, femc) {
        GameSection.values().mapNotNull { section ->
            val parts = GameSections.parts(section, seriesId, gameId, femc)
            if (parts.isEmpty()) null else section to parts
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text(game.title, color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                // The same two as the home screen, so you need not go back for them
                actions = {
                    IconButton(onClick = { navController.navigate(Screen.Search.route) }) {
                        Icon(Icons.Default.Search, contentDescription = "Search", tint = TextPrimary)
                    }
                    IconButton(onClick = { navController.navigate(Screen.Settings.route) }) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (totalCount > 0) {
                item(key = "progress") {
                    CampaignProgressCard(
                        completed = completedCount,
                        total = totalCount,
                        accentColor = series.color
                    )
                }
            }

            // Keyed, so its open dialog survives the progress card appearing above it
            item(key = "playthroughs") { PlaythroughsCard(gameId, game.title) }

            items(sections, key = { it.first.name }) { (section, parts) ->
                SectionButton(
                    section     = section,
                    parts       = parts.joinToString(" · ") { it.label },
                    accentColor = series.color,
                    badgeText   = if (section == GameSection.REQUESTS && totalCount > 0) "$completedCount/$totalCount" else null,
                    onClick     = { navController.navigate(parts.first().route) }
                )
            }
        }
    }
}

@Composable
private fun SectionButton(
    section: GameSection,
    parts: String,
    accentColor: Color,
    badgeText: String?,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button, onClick = onClick)
                .padding(horizontal = 18.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = accentColor.copy(alpha = 0.15f),
                modifier = Modifier.size(44.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(section.icon, contentDescription = null, tint = accentColor, modifier = Modifier.size(24.dp))
                }
            }
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(section.title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                Text(parts, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
            if (badgeText != null) {
                Text(
                    text = badgeText,
                    style = MaterialTheme.typography.labelMedium,
                    color = accentColor.readable(),
                    modifier = Modifier.spokenAs(badgeText.replace("/", " of ") + " done").padding(horizontal = 8.dp)
                )
            }
            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary)
        }
    }
}

@Composable
fun CampaignProgressCard(
    completed: Int,
    total: Int,
    accentColor: Color,
    modifier: Modifier = Modifier
) {
    val progress = if (total > 0) completed.toFloat() / total else 0f
    val percentage = (progress * 100).toInt()

    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        modifier = modifier
            .fillMaxWidth()
            .padding(bottom = 12.dp)
    ) {
        Column(
            modifier = Modifier
                .readAsOne()
                .padding(20.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column {
                    Text(
                        text = "Campaign Progress",
                        style = MaterialTheme.typography.titleMedium,
                        color = TextPrimary,
                        modifier = Modifier.asHeading()
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "$completed of $total Requests Completed",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                }
                
                Text(
                    text = "$percentage%",
                    style = MaterialTheme.typography.headlineMedium,
                    color = accentColor.readable()
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .notSpoken(),
                color = accentColor,
                trackColor = SurfaceRaised
            )
        }
    }
}
