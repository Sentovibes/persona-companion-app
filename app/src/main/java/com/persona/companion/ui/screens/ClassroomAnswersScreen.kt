package com.persona.companion.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.persona.companion.models.ClassroomQuestion
import com.persona.companion.models.QuestionType
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.ClassroomAnswerViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class CrosswordSubClue(
    val clue: String = "",
    val answer: String = ""
)

data class CrosswordPuzzle(
    val number: Int = 0,
    val date: String = "",
    val clue: String = "",
    val answer: String = "",
    val subClues: List<CrosswordSubClue> = emptyList()
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClassroomAnswersScreen(
    gameId: String,
    gameName: String,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val viewModel: ClassroomAnswerViewModel = viewModel()
    val classroomData by viewModel.classroomData.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val error by viewModel.error.collectAsState()
    val supportsCrosswords = gameId == "p5" || gameId == "p5r"
    var selectedTab by remember(gameId) { mutableIntStateOf(0) }
    var crosswords by remember(gameId) { mutableStateOf<List<CrosswordPuzzle>>(emptyList()) }

    LaunchedEffect(gameId) {
        viewModel.loadClassroomAnswers(gameId)
        if (supportsCrosswords) {
            crosswords = withContext(Dispatchers.IO) {
                try {
                    val json = context.assets.open("data/classroom/p5_crossword_answers.json")
                        .bufferedReader().use { it.readText() }
                    val type = TypeToken.getParameterized(List::class.java, CrosswordPuzzle::class.java).type
                    Gson().fromJson<List<CrosswordPuzzle>>(json, type) ?: emptyList()
                } catch (_: Exception) {
                    emptyList()
                }
            }
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Text(
                            "Classroom Answers - $gameName",
                            color = TextPrimary
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
                )
                if (supportsCrosswords) {
                    TabRow(
                        selectedTabIndex = selectedTab,
                        containerColor = Surface,
                        contentColor = Persona5Red
                    ) {
                        Tab(
                            selected = selectedTab == 0,
                            onClick = { selectedTab = 0 },
                            text = { Text("Classroom", fontWeight = FontWeight.SemiBold) }
                        )
                        Tab(
                            selected = selectedTab == 1,
                            onClick = { selectedTab = 1 },
                            text = { Text("Crosswords (${crosswords.size})", fontWeight = FontWeight.SemiBold) }
                        )
                    }
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            if (supportsCrosswords && selectedTab == 1) {
                CrosswordPuzzlesList(puzzles = crosswords)
            } else {
                when {
                    isLoading -> {
                        CircularProgressIndicator(
                            modifier = Modifier.align(Alignment.Center),
                            color = AccentBlue
                        )
                    }
                    error != null -> {
                        Column(
                            modifier = Modifier
                                .align(Alignment.Center)
                                .padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = error ?: "Unknown error",
                                color = TextSecondary,
                                style = MaterialTheme.typography.bodyLarge
                            )
                        }
                    }
                    classroomData != null -> {
                        ClassroomQuestionsList(
                            questions = classroomData!!.questions
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CrosswordPuzzlesList(puzzles: List<CrosswordPuzzle>) {
    var searchQuery by remember { mutableStateOf("") }
    val filtered = remember(puzzles, searchQuery) {
        val q = searchQuery.trim()
        if (q.isEmpty()) puzzles
        else puzzles.filter { p ->
            p.clue.contains(q, ignoreCase = true) ||
            p.answer.contains(q, ignoreCase = true) ||
            p.date.contains(q, ignoreCase = true) ||
            "#${p.number}".contains(q) ||
            p.subClues.any { sc ->
                sc.clue.contains(q, ignoreCase = true) || sc.answer.contains(q, ignoreCase = true)
            }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Search crossword clue, answer, or date (e.g. 4/18)...", color = TextSecondary) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear", tint = TextSecondary)
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Persona5Red,
                unfocusedBorderColor = Divider,
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary
            )
        )

        if (filtered.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("No matching crossword puzzles.", color = TextSecondary, style = MaterialTheme.typography.bodyMedium)
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(filtered, key = { it.number }) { puzzle ->
                    CrosswordPuzzleCard(puzzle = puzzle)
                }
            }
        }
    }
}

@Composable
private fun CrosswordPuzzleCard(puzzle: CrosswordPuzzle) {
    var showHelpers by remember(puzzle.number) { mutableStateOf(false) }

    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, HairlineSoft),
        shape = RoundedCornerShape(8.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "#${puzzle.number} · ${puzzle.date}",
                    style = MaterialTheme.typography.labelLarge,
                    color = Persona5Red,
                    fontWeight = FontWeight.Bold
                )
                Surface(
                    shape = RoundedCornerShape(4.dp),
                    color = Persona5Red.copy(alpha = 0.14f)
                ) {
                    Text(
                        text = puzzle.answer.uppercase(),
                        style = MaterialTheme.typography.labelMedium,
                        color = TextPrimary,
                        fontWeight = FontWeight.ExtraBold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }

            Spacer(Modifier.height(8.dp))
            Text(
                text = puzzle.clue,
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary,
                fontWeight = FontWeight.Medium
            )

            if (puzzle.subClues.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showHelpers = !showHelpers }
                        .padding(vertical = 2.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Helper clues (${puzzle.subClues.size})",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary,
                        fontWeight = FontWeight.SemiBold
                    )
                    Icon(
                        imageVector = if (showHelpers) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = null,
                        tint = TextSecondary,
                        modifier = Modifier.size(16.dp)
                    )
                }

                AnimatedVisibility(visible = showHelpers) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        puzzle.subClues.forEach { sub ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(SurfaceRaised, RoundedCornerShape(6.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = sub.clue,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary,
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = sub.answer,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextPrimary,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

private val CLASSROOM_MONTHS = listOf(
    "Apr" to listOf("4/", "Apr"),
    "May" to listOf("5/", "May"),
    "Jun" to listOf("6/", "Jun"),
    "Jul" to listOf("7/", "Jul"),
    "Aug" to listOf("8/", "Aug"),
    "Sep" to listOf("9/", "Sep"),
    "Oct" to listOf("10/", "Oct"),
    "Nov" to listOf("11/", "Nov"),
    "Dec" to listOf("12/", "Dec"),
    "Jan" to listOf("1/", "Jan"),
    "Feb" to listOf("2/", "Feb")
)

private fun matchesMonthFilter(question: ClassroomQuestion, filter: String): Boolean {
    if (filter == "All") return true
    if (filter == "Exams") return question.type != QuestionType.CLASS
    val tokens = CLASSROOM_MONTHS.firstOrNull { it.first == filter }?.second ?: return true
    return tokens.any { token ->
        if (token.endsWith("/")) {
            question.date.trim().startsWith(token)
        } else {
            question.date.contains(token, ignoreCase = true)
        }
    }
}

@Composable
private fun ClassroomQuestionsList(
    questions: List<ClassroomQuestion>
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("All") }

    val availableFilters = remember(questions) {
        buildList {
            add("All")
            if (questions.any { it.type != QuestionType.CLASS }) add("Exams")
            CLASSROOM_MONTHS.forEach { (label, _) ->
                if (questions.any { matchesMonthFilter(it, label) }) {
                    add(label)
                }
            }
        }
    }

    val filteredQuestions = remember(questions, searchQuery, selectedFilter) {
        val q = searchQuery.trim()
        questions.filter { item ->
            matchesMonthFilter(item, selectedFilter) && (
                q.isEmpty() ||
                item.question.contains(q, ignoreCase = true) ||
                item.answer.contains(q, ignoreCase = true) ||
                item.date.contains(q, ignoreCase = true) ||
                (item.subject?.contains(q, ignoreCase = true) == true)
            )
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Search question, answer, or date (e.g. 4/18)...", color = TextSecondary) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear", tint = TextSecondary)
                    }
                }
            },
            singleLine = true,
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = AccentBlue,
                unfocusedBorderColor = Divider,
                focusedTextColor = TextPrimary,
                unfocusedTextColor = TextPrimary
            )
        )

        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(availableFilters) { filter ->
                val selected = selectedFilter == filter
                FilterChip(
                    selected = selected,
                    onClick = { selectedFilter = filter },
                    label = {
                        Text(
                            text = filter,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                            fontSize = 12.sp
                        )
                    },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = AccentBlue.copy(alpha = 0.2f),
                        selectedLabelColor = AccentBlue
                    )
                )
            }
        }

        if (filteredQuestions.isEmpty()) {
            Box(
                modifier = Modifier.fillMaxSize(),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "No matching classroom questions.",
                    color = TextSecondary,
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(filteredQuestions) { question ->
                    ClassroomQuestionCard(question = question)
                }
            }
        }
    }
}

@Composable
private fun ClassroomQuestionCard(
    question: ClassroomQuestion
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            // Date and type header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = question.date,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = AccentBlue
                )
                
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // Exclusive badge
                    if (question.isExclusive) {
                        Box(
                            modifier = Modifier
                                .background(
                                    Persona5Red.copy(alpha = 0.2f),
                                    RoundedCornerShape(6.dp)
                                )
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = "EXCLUSIVE",
                                style = MaterialTheme.typography.labelSmall,
                                color = Persona5Red,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                    
                    // Type badge
                    if (question.type != QuestionType.CLASS) {
                        Box(
                            modifier = Modifier
                                .background(
                                    when (question.type) {
                                        QuestionType.EXAM -> AccentGreen.copy(alpha = 0.2f)
                                        QuestionType.MIDTERM -> AccentBlue.copy(alpha = 0.2f)
                                        QuestionType.FINAL -> AccentRed.copy(alpha = 0.2f)
                                        else -> AccentBlue.copy(alpha = 0.2f)
                                    },
                                    RoundedCornerShape(6.dp)
                                )
                                .padding(horizontal = 8.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = question.type.name,
                                style = MaterialTheme.typography.labelSmall,
                                color = when (question.type) {
                                    QuestionType.EXAM -> AccentGreen
                                    QuestionType.MIDTERM -> AccentBlue
                                    QuestionType.FINAL -> AccentRed
                                    else -> AccentBlue
                                },
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
            
            Spacer(modifier = Modifier.height(12.dp))
            
            // Question
            Text(
                text = question.question,
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary
            )
            
            Spacer(modifier = Modifier.height(8.dp))
            
            // Answer
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(AccentBlue.copy(alpha = 0.1f), RoundedCornerShape(8.dp))
                    .padding(12.dp)
            ) {
                Column {
                    Text(
                        text = "Answer:",
                        style = MaterialTheme.typography.labelMedium,
                        color = AccentBlue,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = question.answer,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextPrimary,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
            
            // Subject (if exam)
            if (question.subject != null) {
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Subject: ${question.subject}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
            }
        }
    }
}
