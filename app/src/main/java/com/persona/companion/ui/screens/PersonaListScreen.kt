package com.persona.companion.ui.screens

import com.persona.companion.ui.components.springy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.LocalIndication
import com.persona.companion.ui.components.tapped
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavController
import com.persona.companion.ui.components.CardRim
import com.persona.companion.ui.components.GlassScaffold
import com.persona.companion.ui.components.GlassTab
import com.persona.companion.ui.components.GlassTabs
import com.persona.companion.ui.components.GlassTopBar
import com.persona.companion.ui.components.GlassSearchField
import com.persona.companion.ui.components.pagePadding
import com.persona.companion.ui.components.EpisodeSwitch
import com.persona.companion.data.SeriesData
import com.persona.companion.models.Persona
import com.persona.companion.navigation.Screen
import com.persona.companion.ui.components.PersonaFilterSheet
import com.persona.companion.ui.components.WeaknessRow
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.choice
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.LevelAvatar
import com.persona.companion.ui.components.spokenAs
import com.persona.companion.ui.components.ArcanaHeading
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.PersonaListViewModel
import com.persona.companion.utils.rememberShouldLoadImages

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun PersonaListScreen(
    navController: NavController,
    seriesId: String,
    gameId: String,
    vm: PersonaListViewModel = viewModel()
) {
    val context = LocalContext.current
    val userPrefs = remember { com.persona.companion.data.UserPreferences(context) }
    var isCompactView by remember { mutableStateOf(userPrefs.isCompactView()) }
    val series  = SeriesData.findSeries(seriesId) ?: return
    val game    = SeriesData.findGame(seriesId, gameId) ?: return
    val state   by vm.state.collectAsState()
    val ownedPersonas by userPrefs.ownedPersonasFlow.collectAsState(initial = userPrefs.getOwnedPersonas())
    val maxedLinks by userPrefs.maxedSocialLinksFlow.collectAsState(initial = userPrefs.getMaxedSocialLinks())
    var ownershipFilter by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("ALL") } // "ALL", "OWNED", "MISSING", "ULTIMATES"
    var showFilterSheet by remember { mutableStateOf(false) }

    LaunchedEffect(game.dataPath, game.aigisDataPath) {
        vm.load(game.dataPath, game.aigisDataPath, seriesId, gameId)
    }

    GlassScaffold(
        topBar = {
            GlassTopBar(
                title = { Text("${game.title} Personas", color = TextPrimary, modifier = Modifier.asHeading()) },
                onBack = { navController.popBackStack() },
                actions = {
                    com.persona.companion.ui.components.FilterButton(state.filters.activeCount) { showFilterSheet = true }
                }
            )
            GlassSearchField(state.query, vm::onQueryChange)
            EpisodeSwitch(gameId)
        }
    ) { padding ->
        Box(Modifier.fillMaxSize()) {
            // Compendium registration progress & quick filter
            val totalCount = state.personas.size
            val ownedCount = remember(state.personas, ownedPersonas, seriesId, gameId) {
                state.personas.count { p ->
                    ownedPersonas.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name))
                }
            }
            // Episode Aigis has no Social Links, so it has no ultimates.
            val isAigis = gameId == "p3r" && com.persona.companion.data.EpisodeMode.isAigis
            val activeFilter = if (isAigis && ownershipFilter == "ULTIMATES") "ALL" else ownershipFilter
            val displayedPersonas = remember(state.filtered, activeFilter, ownedPersonas, maxedLinks, seriesId, gameId) {
                when (activeFilter) {
                    "OWNED" -> state.filtered.filter { p ->
                        ownedPersonas.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name))
                    }
                    "MISSING" -> state.filtered.filter { p ->
                        !ownedPersonas.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name))
                    }
                    "ULTIMATES" -> state.filtered
                        .filter { p -> com.persona.companion.utils.ArcanaUnlockUtils.getRequiredMaxArcana(p) != null }
                        .sortedWith(
                            compareBy<Persona> { p ->
                                val isOwned = ownedPersonas.contains(com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, p.name))
                                val unlocked = com.persona.companion.utils.ArcanaUnlockUtils.isArcanaUnlocked(p, gameId, maxedLinks, userPrefs)
                                when {
                                    !isOwned && unlocked -> 0
                                    !unlocked -> 1
                                    else -> 2
                                }
                            }.thenBy { it.level ?: 0 }
                        )
                    else -> state.filtered
                }
            }

            // Sorting and the compendium count scroll away with the list
            val controls: @Composable () -> Unit = {
                Column {
                    val sorts = com.persona.companion.ui.viewmodels.SortOption.values()
                    GlassTabs(
                        sorts.map { GlassTab(it.name.lowercase().replaceFirstChar(Char::uppercase)) },
                        if (state.statSort) -1 else state.sortBy.ordinal, { vm.setSortOption(sorts[it]) }, inset = 0.dp
                    )
                    if (totalCount > 0) {
                        FlowRow(
                            modifier = Modifier
                                .fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "$ownedCount / $totalCount Registered",
                                style = MaterialTheme.typography.labelMedium,
                                color = if (ownedCount == totalCount) AccentGreen.readable() else TextSecondary,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.align(Alignment.CenterVertically).announceChanges()
                            )
                            FlowRow(
                                modifier = Modifier.selectableGroup(),
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                listOf("ALL" to "All", "OWNED" to "Owned", "MISSING" to "Missing", "ULTIMATES" to "Ultimates")
                                    .filter { !isAigis || it.first != "ULTIMATES" }.forEach { (key, label) ->
                                    val selected = activeFilter == key
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (selected) series.color.copy(alpha = 0.2f) else CardGlass,
                                        border = BorderStroke(
                                            1.dp,
                                            if (selected) series.color.copy(alpha = 0.6f) else HairlineSoft
                                        ),
                                        modifier = Modifier
                                            .minimumInteractiveComponentSize()
                                            .choice(selected) { ownershipFilter = key }
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (selected) series.color.readable() else TextSecondary,
                                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            when {
                state.isLoading -> {
                    Box(Modifier.fillMaxSize().padding(padding), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = series.color)
                    }
                }
                else -> {
                    // Display personas based on sort option
                    LazyColumn(
                        modifier = Modifier.fillMaxSize().imePadding(),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        contentPadding = pagePadding(top = 4.dp, bottom = 12.dp)
                    ) {
                        item(key = "controls") { controls() }
                        if (displayedPersonas.isEmpty()) item(key = "none") {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth().padding(vertical = 64.dp)) {
                                Text(
                                    text = when {
                                        state.filtered.isEmpty() -> "No Personas found"
                                        activeFilter == "OWNED" -> "No Personas registered yet"
                                        activeFilter == "MISSING" -> "Every Persona here is registered"
                                        else -> "No Personas found"
                                    },
                                    color = TextSecondary
                                )
                                val errorMsg = state.errorMessage
                                if (errorMsg != null) {
                                    Spacer(Modifier.height(8.dp))
                                    Text(errorMsg, color = AccentRed.readable(), style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                        when (if (state.statSort) com.persona.companion.ui.viewmodels.SortOption.LEVEL else state.sortBy) {
                            com.persona.companion.ui.viewmodels.SortOption.ARCANA -> {
                                // Group by arcana
                                val grouped = displayedPersonas.groupBy { it.arcana ?: "Unknown" }.entries.sortedBy { it.key }
                                grouped.forEach { (arcana, personas) ->
                                    item {
                                        ArcanaHeading(arcana)
                                    }
                                    itemsIndexed(personas, key = { index, persona -> "${arcana}_${persona.name}_$index" }) { _, persona ->
                                        val ownedId = com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, persona.name)
                                        val reqArcana = com.persona.companion.utils.ArcanaUnlockUtils.getRequiredMaxArcana(persona)
                                        val isArcanaUnlocked = com.persona.companion.utils.ArcanaUnlockUtils.isArcanaUnlocked(persona, gameId, maxedLinks, userPrefs)
                                        PersonaRow(
                                            persona     = persona,
                                            accentColor = series.color,
                                            gameId      = gameId,
                                            isOwned     = ownedPersonas.contains(ownedId),
                                            requiredMaxArcana = reqArcana,
                                            isArcanaUnlocked = isArcanaUnlocked,
                                            isArcanaTrackable = com.persona.companion.utils.ArcanaUnlockUtils.isArcanaTrackable(persona, gameId),
                                            onToggleOwned = { userPrefs.toggleOwnedPersona(ownedId) },
                                            onClick     = {
                                                navController.navigate(
                                                    Screen.PersonaDetail.createRoute(seriesId, gameId, persona.name)
                                                )
                                            },
                                            isCompact = isCompactView
                                        )
                                    }
                                    item { Spacer(Modifier.height(4.dp)) }
                                }
                            }
                            else -> {
                                // Flat list for level/name sorting
                                itemsIndexed(displayedPersonas, key = { index, persona -> "${persona.name}_$index" }) { _, persona ->
                                    val ownedId = com.persona.companion.data.EpisodeMode.ownedId(seriesId, gameId, persona.name)
                                    val reqArcana = com.persona.companion.utils.ArcanaUnlockUtils.getRequiredMaxArcana(persona)
                                    val isArcanaUnlocked = com.persona.companion.utils.ArcanaUnlockUtils.isArcanaUnlocked(persona, gameId, maxedLinks, userPrefs)
                                    PersonaRow(
                                        persona     = persona,
                                        accentColor = series.color,
                                        gameId      = gameId,
                                        isOwned     = ownedPersonas.contains(ownedId),
                                        requiredMaxArcana = reqArcana,
                                        isArcanaUnlocked = isArcanaUnlocked,
                                        isArcanaTrackable = com.persona.companion.utils.ArcanaUnlockUtils.isArcanaTrackable(persona, gameId),
                                        onToggleOwned = { userPrefs.toggleOwnedPersona(ownedId) },
                                        onClick     = {
                                            navController.navigate(
                                                Screen.PersonaDetail.createRoute(seriesId, gameId, persona.name)
                                            )
                                        },
                                        isCompact = isCompactView
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        
        // Filter Sheet
        if (showFilterSheet) {
            PersonaFilterSheet(
                filters = state.filters,
                gameId = gameId,
                skillElements = remember(state.skillElements) { vm.skillElementChoices() },
                currentSort = state.sortBy,
                countWith = vm::countWith,
                onSortBarChange = vm::setSortOption,
                onFiltersChanged = { filters ->
                    vm.setFilters(filters)
                },
                onDismiss = { showFilterSheet = false }
            )
        }
    }
}

@Composable
private fun PersonaRow(
    persona: Persona,
    accentColor: Color,
    gameId: String = "",
    isOwned: Boolean = false,
    requiredMaxArcana: String? = null,
    isArcanaUnlocked: Boolean = true,
    isArcanaTrackable: Boolean = true,
    onToggleOwned: () -> Unit = {},
    onClick: () -> Unit,
    isCompact: Boolean = false
) {
    val shouldLoadImages = rememberShouldLoadImages()
    
    val touch = remember { MutableInteractionSource() }
    Surface(
        modifier = Modifier.fillMaxWidth().springy(touch),
        shape = RoundedCornerShape(8.dp),
        color = CardGlass,
        border = CardRim
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .dpadEnter()
                .clickable(touch, LocalIndication.current, role = Role.Button, onClick = onClick)
                .padding(horizontal = if (isCompact) 12.dp else 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
        if (shouldLoadImages) {
            LevelAvatar(name = persona.name, isEnemy = false, gameId = gameId, level = persona.level, accentColor = accentColor)
        } else {
            Surface(
                shape = RoundedCornerShape(if (isCompact) 6.dp else 8.dp),
                color = accentColor.copy(alpha = 0.15f)
            ) {
                Text(
                    text  = "${persona.level}",
                    style = if (isCompact) MaterialTheme.typography.labelMedium else MaterialTheme.typography.labelLarge,
                    color = accentColor.readable(),
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.spokenAs("Level ${persona.level}").padding(horizontal = if (isCompact) 8.dp else 12.dp, vertical = if (isCompact) 4.dp else 8.dp)
                )
            }
        }

        Spacer(Modifier.width(if (isCompact) 12.dp else 16.dp))

        Column(modifier = Modifier.weight(1f)) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text  = persona.name,
                    style = if (isCompact) MaterialTheme.typography.bodyLarge else MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (requiredMaxArcana != null) {
                    val badgeColor = when {
                        isArcanaUnlocked -> AccentGreen
                        isArcanaTrackable -> AccentRed
                        else -> TextSecondary
                    }
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = badgeColor.copy(alpha = 0.14f)
                    ) {
                        Text(
                            text = if (isArcanaUnlocked) "Unlocked" else "Max $requiredMaxArcana",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = badgeColor.readable(),
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                        )
                    }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!isCompact) {
                    Text(
                        text  = persona.arcana ?: "Unknown",
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary
                    )
                    Spacer(Modifier.width(8.dp))
                }
                WeaknessRow(persona.weaknesses)
            }
        }

        // Skill count hint & Compendium check toggle
        if (!isCompact) {
            val skillCount = persona.skills?.size ?: 0
            if (skillCount > 0) {
                Text(
                    text  = "$skillCount skills",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextDisabled
                )
                Spacer(Modifier.width(4.dp))
            }
        }
        IconToggleButton(
            checked = isOwned,
            onCheckedChange = tapped { onToggleOwned() },
            modifier = Modifier.minimumInteractiveComponentSize().size(32.dp)
        ) {
            Icon(
                imageVector = if (isOwned) Icons.Default.CheckCircle else Icons.Outlined.CheckCircle,
                contentDescription = "${persona.name} registered in Compendium",
                tint = if (isOwned) AccentGreen else TextDisabled,
                modifier = Modifier.size(20.dp)
            )
        }
    }
    }
}

