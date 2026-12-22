package com.persona.companion.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.data.SeriesData
import com.persona.companion.models.QuestGuideItem
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.expandable
import com.persona.companion.ui.components.ExpandEnter
import com.persona.companion.ui.components.ExpandExit
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.RequestViewModel
import com.persona.companion.utils.JsonLoader

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuestGuideScreen(
    seriesId: String,
    gameId: String,
    giver: String,
    initialSearch: String? = null,
    onBack: () -> Unit,
    viewModel: RequestViewModel = viewModel()
) {
    val context = LocalContext.current
    val series = remember(seriesId) { SeriesData.findSeries(seriesId) }
    val accentColor = series?.color ?: Persona3Blue

    val questData = remember(gameId, giver) {
        val guides = JsonLoader.loadQuestGuides(context, "data/guides/quest_guides.json")
        guides.find { it.gameId.equals(gameId, ignoreCase = true) && it.giver.equals(giver, ignoreCase = true) }
            ?: guides.find { it.giver.equals(giver, ignoreCase = true) }
    }
    val quests = questData?.quests ?: emptyList()

    // These quests are the request checklist told step by step, so a tick here is a tick there
    val inChecklist = giver in CHECKLIST_GIVERS
    LaunchedEffect(seriesId, gameId, inChecklist) {
        val game = SeriesData.findGame(seriesId, gameId)
        if (inChecklist) viewModel.loadRequests(gameId, game?.requestPath, game?.aigisRequestPath)
    }
    val requests by viewModel.requests.collectAsState()
    val requestOf = remember(requests) { requests.filter { it.episodeAigis != true && it.id != null }.associateBy { it.id } }
    val done = quests.count { requestOf[it.id]?.isCompleted == true }

    val headerTitle = remember(giver) {
        when (giver) {
            "Theodore" -> "Theodore's Requests"
            "Elizabeth" -> "Elizabeth's Requests"
            "Margaret" -> "Margaret's Fusion Guide"
            "The Fox" -> "The Fox's Requests"
            "The Twins" -> "The Twins' Fusion Training"
            "Inaba Residents" -> "Inaba Side-Quests"
            "Mementos Targets" -> "Mementos Target Requests"
            else -> "$giver's Guide"
        }
    }

    var searchQuery by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initialSearch.orEmpty()) }
    val filteredQuests = remember(searchQuery, quests) {
        quests.filter {
            com.persona.companion.utils.SearchText.matches(searchQuery, it.title, it.requirement, it.reward, it.walkthrough)
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(headerTitle, color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading())
                        val title = SeriesData.findGame(seriesId, gameId)?.title.orEmpty()
                        Text(if (requestOf.isEmpty()) title else "$title, $done of ${quests.size} done", color = TextSecondary, fontSize = 12.sp)
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = TextPrimary)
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
                onValueChange = { searchQuery = it },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                placeholder = { Text("Search", color = TextSecondary) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = accentColor,
                    unfocusedBorderColor = Divider,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    cursorColor = accentColor
                )
            )

            if (filteredQuests.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "No matching quests found",
                        color = TextSecondary,
                        fontSize = 16.sp
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .weight(1f)
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(filteredQuests, key = { "${it.id}_${it.title}" }) { quest ->
                        val request = requestOf[quest.id]
                        QuestGuideCard(quest, accentColor, request?.isCompleted, onDone = { if (request != null) viewModel.toggleRequestCompletion(request, it) })
                    }
                    item {
                        Spacer(modifier = Modifier.height(16.dp))
                    }
                }
            }
        }
    }
}

private val CHECKLIST_GIVERS = setOf("Elizabeth", "Theodore", "Inaba Residents", "Mementos Targets")

/** [done] is null for quests that are not in the request checklist. */
@Composable
fun QuestGuideCard(quest: QuestGuideItem, accentColor: Color, done: Boolean? = null, onDone: (Boolean) -> Unit = {}) {
    var expanded by remember { mutableStateOf(false) }

    Card(
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        modifier = Modifier
            .fillMaxWidth()
            .expandable(expanded) { expanded = !expanded }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // Quest ID badge
                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = accentColor.copy(alpha = 0.15f)
                ) {
                    Text(
                        text = quest.id,
                        color = accentColor.readable(),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }

                Spacer(modifier = Modifier.width(12.dp))

                Text(
                    text = quest.title,
                    color = TextPrimary,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.weight(1f)
                )

                if (done != null) Checkbox(
                    checked = done,
                    onCheckedChange = onDone,
                    modifier = Modifier.semantics { contentDescription = "${quest.title} done" },
                    colors = CheckboxDefaults.colors(checkedColor = accentColor, uncheckedColor = TextSecondary, checkmarkColor = accentColor.onColor())
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Requirements
            Text(
                text = "Requirement:",
                color = TextSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = quest.requirement,
                color = TextPrimary,
                fontSize = 14.sp,
                modifier = Modifier.padding(top = 2.dp)
            )

            Spacer(modifier = Modifier.height(8.dp))

            // Rewards
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Reward: ",
                    color = TextSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    text = quest.reward,
                    color = TagAlmighty.readable(),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }

            // Expanded walkthrough
            AnimatedVisibility(visible = expanded, enter = ExpandEnter, exit = ExpandExit) {
                Column(modifier = Modifier.padding(top = 16.dp)) {
                    Divider(color = Divider, thickness = 1.dp)
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "Walkthrough & Strategy:",
                        color = TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = quest.walkthrough,
                        color = TextSecondary,
                        fontSize = 13.sp,
                        lineHeight = 18.sp
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                    contentDescription = null,
                    tint = TextSecondary,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
