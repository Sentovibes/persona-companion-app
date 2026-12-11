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
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.PlaythroughsCard
import com.persona.companion.ui.theme.*

data class CategoryItem(
    val label: String,
    val icon: ImageVector,
    val available: Boolean,
    val route: String? = null,
    val section: CategorySection = CategorySection.COMPENDIUM
)

/** The game menu is grouped so it reads as three short lists instead of one long one. */
enum class CategorySection(val title: String) {
    PLAYTHROUGH("Your playthrough"),
    COMPENDIUM("Compendium"),
    GUIDES("Guides")
}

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

    val categories = mutableListOf<CategoryItem>()
    categories.addAll(listOf(
        CategoryItem(
            label     = "Today",
            icon      = Icons.Default.Event,
            available = true,
            route     = Screen.DayGuide.createRoute(seriesId, gameId),
            section   = CategorySection.PLAYTHROUGH
        ),
        CategoryItem(
            label     = "Personas",
            icon      = Icons.AutoMirrored.Filled.MenuBook,
            available = game.dataPath != null,
            route     = if (game.dataPath != null) Screen.PersonaList.createRoute(seriesId, gameId) else null
        ),
        CategoryItem(
            label     = "Fusion",
            icon      = Icons.Default.AutoAwesome,
            available = true,
            route     = Screen.Fusion.createRoute(seriesId, gameId)
        ),
        CategoryItem(
            label     = "Enemies",
            icon      = Icons.Default.Shield,
            available = game.enemyPath != null,
            route     = if (game.enemyPath != null) Screen.EnemyList.createRoute(seriesId, gameId) else null
        ),
        CategoryItem(
            label     = if (seriesId == "p5") "Confidants" else "Social Links",
            icon      = Icons.Default.Groups,
            available = game.socialLinkPath != null,
            route     = if (game.socialLinkPath != null) Screen.SocialLinks.createRoute(seriesId, gameId) else null,
            section   = CategorySection.PLAYTHROUGH
        ),
        CategoryItem(
            label     = if (gameId == "p5" || gameId == "p5r") "Classroom & TV Quiz" else "Classroom Answers",
            icon      = Icons.Default.School,
            available = gameId in listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r"),
            route     = if (gameId in listOf("p3fes", "p3p", "p3r", "p4", "p4g", "p5", "p5r")) Screen.ClassroomAnswers.createRoute(seriesId, gameId) else null,
            section   = CategorySection.PLAYTHROUGH
        ),
        CategoryItem(
            label     = "Skills",
            icon      = Icons.Default.AutoAwesome,
            available = game.skillPath != null,
            route     = if (game.skillPath != null) Screen.SkillList.createRoute(seriesId, gameId) else null
        ),
        CategoryItem(
            label     = "Items",
            icon      = Icons.Default.Inventory2,
            available = game.itemPath != null,
            route     = if (game.itemPath != null) Screen.ItemList.createRoute(seriesId, gameId) else null
        ),
        CategoryItem(
            label     = "Requests",
            icon      = Icons.AutoMirrored.Filled.Assignment,
            available = game.requestPath != null,
            route     = if (game.requestPath != null) Screen.RequestList.createRoute(seriesId, gameId) else null,
            section   = CategorySection.PLAYTHROUGH
        ),
        // Shadow Negotiation / Shuffle Time lives inside the Guides hub, so it is not repeated here
        CategoryItem(
            label     = "Guides & Walkthroughs",
            icon      = Icons.AutoMirrored.Filled.MenuBook,
            available = true,
            route     = Screen.GuidesHub.createRoute(seriesId, gameId),
            section   = CategorySection.GUIDES
        )
    ))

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
                item {
                    CampaignProgressCard(
                        completed = completedCount,
                        total = totalCount,
                        accentColor = series.color
                    )
                }
            }

            item { PlaythroughsCard(gameId, game.title) }

            CategorySection.values().forEach { section ->
                val inSection = categories.filter { it.section == section }
                if (inSection.isEmpty()) return@forEach
                item(key = "header_${section.name}") {
                    Text(
                        text = section.title,
                        style = MaterialTheme.typography.labelLarge,
                        color = TextSecondary,
                        modifier = Modifier.asHeading().padding(top = 4.dp)
                    )
                }
                // Two tiles per row halves the number of rows on the menu
                items(inSection.chunked(2), key = { row -> "row_${row.first().label}" }) { row ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        row.forEach { category ->
                            val badgeText = if (category.label == "Requests" && totalCount > 0) {
                                "$completedCount/$totalCount"
                            } else null
                            CategoryTile(
                                item        = category,
                                accentColor = series.color,
                                badgeText   = badgeText,
                                modifier    = Modifier.weight(1f),
                                onClick     = {
                                    if (category.available && category.route != null) {
                                        navController.navigate(category.route)
                                    }
                                }
                            )
                        }
                        if (row.size == 1 && section != CategorySection.GUIDES) Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun CategoryTile(
    item: CategoryItem,
    accentColor: Color,
    badgeText: String?,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        modifier = modifier
            .heightIn(min = 88.dp)
            .alpha(if (item.available) 1f else 0.45f),
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(enabled = item.available, role = Role.Button, onClick = onClick)
                .padding(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = if (item.available) item.icon else Icons.Default.Lock,
                    contentDescription = null,
                    tint = if (item.available) accentColor else TextDisabled,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(Modifier.weight(1f))
                if (badgeText != null) {
                    Text(
                        text = badgeText,
                        style = MaterialTheme.typography.labelMedium,
                        color = accentColor.readable(),
                        modifier = Modifier.spokenAs(badgeText.replace("/", " of ") + " done")
                    )
                } else if (!item.available) {
                    Text("Soon", style = MaterialTheme.typography.labelSmall, color = TextDisabled)
                }
            }
            Text(
                text = item.label,
                style = MaterialTheme.typography.titleMedium,
                color = if (item.available) TextPrimary else TextSecondary,
                maxLines = 2
            )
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
