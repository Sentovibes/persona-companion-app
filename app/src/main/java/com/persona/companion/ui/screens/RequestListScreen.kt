package com.persona.companion.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.data.SeriesData
import com.persona.companion.models.RequestEntity
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.expandedState
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.components.ExpandEnter
import com.persona.companion.ui.components.ExpandExit
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.RequestViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun RequestListScreen(
    seriesId: String,
    gameId: String,
    gameTitle: String,
    requestPath: String?,
    aigisRequestPath: String? = null,
    initialSearch: String? = null,
    onBack: () -> Unit,
    onEnemyClick: (String) -> Unit
) {
    val series = remember(seriesId) { SeriesData.findSeries(seriesId) }
    val accentColor = series?.color ?: AccentBrass
    
    val viewModel: RequestViewModel = viewModel()
    val requests by viewModel.requests.collectAsState()
    val searchQuery by viewModel.searchQuery.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val hideDone by viewModel.hideDone.collectAsState()
    val progress by viewModel.progress.collectAsState()

    var searched by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(initialSearch) {
        if (!searched && initialSearch != null) viewModel.onSearchQueryChanged(initialSearch)
        searched = true
    }
    LaunchedEffect(gameId, requestPath, aigisRequestPath) {
        viewModel.loadRequests(gameId, requestPath, aigisRequestPath)
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Requests - $gameTitle", color = TextPrimary, style = MaterialTheme.typography.titleMedium, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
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
            // Search Bar
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { viewModel.onSearchQueryChanged(it) },
                placeholder = { Text("Search", color = TextSecondary) },
                leadingIcon = { Icon(Icons.Default.Search, null, tint = TextSecondary) },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = accentColor,
                    unfocusedBorderColor = Divider,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    cursorColor = accentColor
                ),
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { viewModel.onSearchQueryChanged("") }) {
                            Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextSecondary)
                        }
                    }
                },
                shape = RoundedCornerShape(8.dp),
                singleLine = true
            )

            if (isLoading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = accentColor)
                }
            } else {
                val (done, total) = progress
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp)
                ) {
                    Text(
                        text = "$done of $total done" + if (requests.size != total) ", showing ${requests.size}" else "",
                        style = MaterialTheme.typography.labelMedium,
                        color = TextSecondary,
                        modifier = Modifier.weight(1f).announceChanges()
                    )
                    FilterChip(
                        selected = hideDone,
                        onClick = { viewModel.setHideDone(!hideDone) },
                        label = { Text("Hide done", fontSize = 12.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = accentColor.copy(alpha = 0.25f),
                            selectedLabelColor = TextPrimary,
                            labelColor = TextSecondary
                        )
                    )
                }
                if (requests.isEmpty()) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text(
                            when {
                                searchQuery.isNotBlank() && hideDone -> "Nothing left to do matches \"$searchQuery\""
                                searchQuery.isNotBlank() -> "No requests found matching \"$searchQuery\""
                                hideDone && total > 0 -> "Every request is done."
                                // Nothing has arrived yet
                                else -> ""
                            },
                            color = TextSecondary
                        )
                    }
                } else LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    val hasAigis = requests.any { it.episodeAigis == true }
                    itemsIndexed(requests, key = { _, it -> "${it.id ?: ""}_${it.episodeAigis == true}_${it.name}" }) { index, request ->
                        val aigis = request.episodeAigis == true
                        if (hasAigis && (index == 0 || aigis != (requests[index - 1].episodeAigis == true))) {
                            Text(
                                if (aigis) "Episode Aigis" else "Main story",
                                color = TextPrimary, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.asHeading().padding(top = 4.dp, bottom = 8.dp)
                            )
                        }
                        RequestCard(
                            request = request,
                            accentColor = accentColor,
                            onToggleCompletion = { completed ->
                                viewModel.toggleRequestCompletion(request, completed)
                            },
                            onEnemyClick = onEnemyClick
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun RequestCard(
    request: RequestEntity,
    accentColor: Color,
    onToggleCompletion: (Boolean) -> Unit,
    onEnemyClick: (String) -> Unit
) {
    var expanded by remember { mutableStateOf(false) }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .expandedState(expanded)
            .dpadEnter(),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(12.dp),
        onClick = { expanded = !expanded }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            // Header: ID + Name + Checkbox
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (!request.id.isNullOrBlank()) {
                    Surface(
                        color = accentColor.copy(alpha = 0.15f),
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier.padding(end = 8.dp)
                    ) {
                        Text(
                            text = request.id,
                            style = MaterialTheme.typography.labelMedium,
                            color = accentColor.readable(),
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                        )
                    }
                }
                Text(
                    text = request.name,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = if (request.isCompleted) TextSecondary else TextPrimary,
                    textDecoration = if (request.isCompleted) androidx.compose.ui.text.style.TextDecoration.LineThrough else null,
                    modifier = Modifier.weight(1f)
                )

                Checkbox(
                    checked = request.isCompleted,
                    onCheckedChange = { onToggleCompletion(it) },
                    modifier = Modifier.semantics { contentDescription = "${request.name} done" },
                    colors = CheckboxDefaults.colors(
                        checkedColor = accentColor,
                        uncheckedColor = TextSecondary,
                        checkmarkColor = accentColor.onColor()
                    )
                )

                Icon(
                    imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                    contentDescription = null,
                    tint = TextSecondary,
                    modifier = Modifier.size(20.dp)
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            // Subtitle: Available From / Intel Required
            Text(
                text = when {
                    !request.intel_required.isNullOrBlank() -> "Intel: ${request.intel_required}"
                    !request.available.isNullOrBlank() -> "Avail: ${request.available}"
                    else -> "Availability unknown"
                },
                style = MaterialTheme.typography.bodySmall,
                color = TextSecondary
            )

            AnimatedVisibility(visible = expanded, enter = ExpandEnter, exit = ExpandExit) {
            Column {
                Spacer(modifier = Modifier.height(12.dp))
                HorizontalDivider(color = Divider.copy(alpha = 0.5f))
                Spacer(modifier = Modifier.height(12.dp))

                // Rewards
                RequestInfoRow(Icons.Default.CardGiftcard, "Reward", request.reward, accentColor)

                // Common Details
                val giver = request.giver ?: request.quest_giver
                if (!giver.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.Person, "Giver", giver, accentColor)
                }

                if (!request.location.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.LocationOn, "Location", request.location, accentColor)
                }

                if (!request.deadline.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.Event, "Deadline", request.deadline, accentColor)
                }

                if (!request.category.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.Category, "Category", request.category, accentColor)
                }

                if (!request.target_name.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.AdsClick, "Target", request.target_name, accentColor)
                }

                // Some requests have two targets, separated by |
                request.target_enemy?.split("|")?.filter { it.isNotBlank() }?.forEach { enemyName ->
                    RequestInfoRow(
                        Icons.Default.Shield,
                        "Enemy data",
                        enemyName,
                        accentColor,
                        isClickable = true,
                        onClick = { onEnemyClick(enemyName) }
                    )
                }

                if (!request.difficulty.isNullOrBlank()) {
                    RequestInfoRow(Icons.Default.Star, "Difficulty", request.difficulty, accentColor)
                }

                if (!request.remarks.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Notes: ${request.remarks}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
            }
            }
        }
    }
}

@Composable
private fun RequestInfoRow(
    icon: ImageVector,
    label: String,
    value: String,
    accentColor: Color,
    isClickable: Boolean = false,
    onClick: () -> Unit = {}
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (isClickable) {
                    Modifier
                        .heightIn(min = 48.dp)
                        .clickable(onClickLabel = "Open enemy", role = Role.Button, onClick = onClick)
                } else {
                    Modifier.readAsOne()
                }
            )
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = accentColor,
            modifier = Modifier.size(16.dp).padding(top = 2.dp)
        )
        Spacer(modifier = Modifier.width(8.dp))
        Column {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
                fontWeight = FontWeight.SemiBold,
                fontSize = 10.sp
            )
            Text(
                text = value,
                style = MaterialTheme.typography.bodyMedium,
                color = if (isClickable) accentColor.readable() else TextPrimary,
                fontWeight = if (isClickable) FontWeight.SemiBold else FontWeight.Normal
            )
        }
    }
}
