package com.persona.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.persona.companion.data.SeriesData
import com.persona.companion.models.SearchCategory
import com.persona.companion.models.SearchResultItem
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.choice
import com.persona.companion.ui.components.isLargeText
import com.persona.companion.ui.components.rememberSpoilerGuard
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.GlobalSearchViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlobalSearchScreen(
    navController: NavController,
    vm: GlobalSearchViewModel = viewModel()
) {
    val state by vm.state.collectAsState()
    val revealedSpoilers = remember { mutableStateMapOf<String, Boolean>() }
    val saveReveal = com.persona.companion.ui.components.rememberSpoilerRevealer()
    val spoilerGuard = rememberSpoilerGuard()

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Search Everything", color = TextPrimary, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = { navController.popBackStack() }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                actions = {
                    // Anti-spoiler quick switch button
                    IconToggleButton(
                        checked = state.isNoSpoilersMode,
                        onCheckedChange = { vm.toggleNoSpoilersMode() }
                    ) {
                        Icon(
                            imageVector = if (state.isNoSpoilersMode) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                            contentDescription = "Hide spoilers",
                            tint = if (state.isNoSpoilersMode) Color(0xFFE57373) else TextSecondary
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            // Search Input Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(SurfaceCard)
                    .padding(horizontal = 12.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Default.Search,
                    contentDescription = null,
                    tint = TextSecondary,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(modifier = Modifier.width(8.dp))
                TextField(
                    value = state.query,
                    onValueChange = vm::onQueryChange,
                    placeholder = { Text("Search", color = TextDisabled, fontSize = 14.sp) },
                    modifier = Modifier.weight(1f),
                    colors = TextFieldDefaults.colors(
                        focusedContainerColor = Color.Transparent,
                        unfocusedContainerColor = Color.Transparent,
                        focusedIndicatorColor = Color.Transparent,
                        unfocusedIndicatorColor = Color.Transparent,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    ),
                    singleLine = true
                )
                if (state.query.isNotEmpty()) {
                    IconButton(
                        onClick = { vm.onQueryChange("") }
                    ) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "Clear search",
                            tint = TextSecondary,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }

            // Game Filter Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .selectableGroup()
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChipTag(
                    label = "All Games",
                    selected = state.selectedGameId == null,
                    onClick = { vm.selectGame(null) }
                )
                SeriesData.allSeries.flatMap { it.games }.forEach { game ->
                    FilterChipTag(
                        label = game.title.replace("Persona ", "P"),
                        selected = state.selectedGameId == game.id,
                        onClick = { vm.selectGame(game.id) }
                    )
                }
            }

            // Category Filter Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .selectableGroup()
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChipTag(
                    label = "All Categories",
                    selected = state.selectedCategory == null,
                    onClick = { vm.selectCategory(null) }
                )
                SearchCategory.values().forEach { cat ->
                    FilterChipTag(
                        label = cat.label,
                        selected = state.selectedCategory == cat,
                        onClick = { vm.selectCategory(cat) }
                    )
                }
            }

            // Spoilers banner warning if enabled
            if (state.isNoSpoilersMode) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xFF2A1515))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Default.Lock,
                        contentDescription = null,
                        tint = Color(0xFFEF5350),
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "No spoilers mode is on. Late-game bosses and identities are concealed.",
                        color = Color(0xFFFFCDD2),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier.announceChanges()
                    )
                }
            }

            // Results List
            if (state.query.isBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = null,
                            tint = TextDisabled,
                            modifier = Modifier.size(48.dp)
                        )
                        Spacer(Modifier.height(12.dp))
                        Text(
                            text = "Type a search term to find Personas, bosses, skills, items, class answers and guides",
                            color = TextSecondary,
                            fontSize = 14.sp,
                            textAlign = androidx.compose.ui.text.style.TextAlign.Center
                        )
                    }
                }
            } else if (state.results.isEmpty() && state.isLoading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentBrass)
                }
            } else if (state.results.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("No matching results found", color = TextSecondary, modifier = Modifier.announceChanges())
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(vertical = 12.dp)
                ) {
                    // No key: several enemies share a name
                    items(state.results) { item ->
                        val isBossGuide = item.extraInfo == GlobalSearchViewModel.BOSS_GUIDE
                        val isHidden = when {
                            item.dungeon != null -> spoilerGuard.hidesDungeon(item.gameId, item.dungeon)
                            isBossGuide -> spoilerGuard.hidesBossGuide(item.gameId, item.title)
                            item.category == SearchCategory.ENEMY -> spoilerGuard.hidesBoss(item.gameId, item.title)
                            item.category == SearchCategory.SOCIAL_LINK -> spoilerGuard.hidesLink(item.gameId, item.extraInfo.orEmpty(), item.title)
                            else -> spoilerGuard.hidesFlagged(item.gameId, item.title, item.isSpoiler)
                        }
                        val revealKey = when {
                            item.dungeon != null -> com.persona.companion.utils.SpoilerGuard.dungeonKey(item.gameId, item.title)
                            isBossGuide -> com.persona.companion.utils.SpoilerGuard.guideKey(item.gameId, item.title)
                            item.category == SearchCategory.ENEMY -> com.persona.companion.utils.SpoilerGuard.bossKey(item.gameId, item.title)
                            item.category == SearchCategory.SOCIAL_LINK -> com.persona.companion.utils.SpoilerGuard.linkKey(item.gameId, item.extraInfo.orEmpty())
                            else -> com.persona.companion.utils.SpoilerGuard.itemKey(item.gameId, item.title)
                        }
                        val isConcealed = isHidden && revealedSpoilers[item.title] != true

                        SearchResultCard(
                            item = item,
                            isConcealed = isConcealed,
                            showSpoilerTag = if (spoilerGuard.enabled) isHidden else item.isSpoiler,
                            onReveal = { revealedSpoilers[item.title] = true; saveReveal(revealKey) },
                            onClick = {
                                if (!isConcealed) {
                                    navController.navigate(item.destinationRoute)
                                } else {
                                    revealedSpoilers[item.title] = true
                                    saveReveal(revealKey)
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SearchResultCard(
    item: SearchResultItem,
    isConcealed: Boolean,
    showSpoilerTag: Boolean,
    onReveal: () -> Unit,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(8.dp))
            .background(SurfaceCard)
            .clickable(onClickLabel = if (isConcealed) "Reveal spoiler" else null, role = Role.Button, onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                // Category badge
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(SurfaceRaised)
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = item.category.label,
                        color = TextSecondary,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                // Game badge
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(Surface)
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = item.gameTitle.replace("Persona ", "P"),
                        color = TextSecondary,
                        fontSize = 10.sp
                    )
                }

                if (showSpoilerTag) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(Color(0xFFE53935).copy(alpha = 0.25f))
                            .padding(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "Spoiler",
                            color = Color(0xFFEF5350).readable(),
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            Spacer(Modifier.height(8.dp))

            if (isConcealed) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(vertical = 2.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.Lock,
                        contentDescription = null,
                        tint = Color(0xFFE57373),
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "Concealed Late-Game Spoiler",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = Color(0xFFE57373).readable()
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "(Tap to reveal)",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
                Text(
                    text = "${item.category.label}, ${item.gameTitle}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextDisabled
                )
            } else {
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary
                )
                Text(
                    text = item.subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    maxLines = if (isLargeText()) 4 else 2,
                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
private fun FilterChipTag(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(8.dp))
            .background(if (selected) TextPrimary.copy(alpha = 0.2f) else SurfaceCard)
            .choice(selected, onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp)
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            color = if (selected) TextPrimary else TextSecondary
        )
    }
}
