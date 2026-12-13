package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.ui.components.EpisodeSwitch
import com.persona.companion.data.EpisodeMode
import com.persona.companion.data.UserPreferences
import com.persona.companion.fusion.ForwardFusionOption
import com.persona.companion.fusion.FusionRecipe
import com.persona.companion.fusion.FusionTreeNode
import com.persona.companion.models.Persona
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.isLargeText
import com.persona.companion.ui.components.notSpoken
import com.persona.companion.ui.components.spokenAs
import com.persona.companion.ui.components.spokenStat
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.ArcanaUnlockUtils
import androidx.compose.foundation.lazy.LazyRow
import com.persona.companion.ui.viewmodels.CalculatorMode
import com.persona.companion.ui.viewmodels.ForwardSubTab
import com.persona.companion.ui.viewmodels.FusionType
import com.persona.companion.ui.viewmodels.FusionViewModel
import com.persona.companion.ui.viewmodels.RecipeSortOrder

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FusionScreen(
    seriesId: String,
    gameId: String,
    dataPath: String,
    initialPersonaName: String? = null,
    initialSkill: String? = null,
    onBack: () -> Unit,
    onPersonaClick: (String) -> Unit = {},
    viewModel: FusionViewModel = viewModel()
) {
    val context = LocalContext.current
    val state by viewModel.state.collectAsState()

    LaunchedEffect(dataPath, initialPersonaName) {
        viewModel.loadData(context, seriesId, gameId, dataPath, initialPersonaName)
    }

    // Opened from a skill: start the skill planner with that skill, once
    var skillHandled by androidx.compose.runtime.saveable.rememberSaveable(initialSkill) { mutableStateOf(initialSkill == null) }
    LaunchedEffect(skillHandled, state.allAvailableSkills) {
        if (!skillHandled && initialSkill != null && state.allAvailableSkills.isNotEmpty()) {
            viewModel.setCalculatorMode(CalculatorMode.SKILL_ROUTES)
            // One skill, or several from the Build Planner joined by '|', for that Persona
            val skills = initialSkill.split('|').filter { it in state.allAvailableSkills }
            if (initialPersonaName != null) {
                state.personas.firstOrNull { it.name == initialPersonaName }?.let { viewModel.setSkillRouteTarget(it) }
            }
            skills.take(com.persona.companion.fusion.SkillRouteRanker.MAX_PLANNED_SKILLS).forEach { viewModel.addSkillRouteSkill(it) }
            skillHandled = true
        }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            Column {
                TopAppBar(
                    title = { Text("Fusion Calculator", color = TextPrimary, modifier = Modifier.asHeading()) },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = TextPrimary)
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
                )

                EpisodeSwitch(gameId, com.persona.companion.data.SeriesData.findSeries(seriesId)?.color ?: AccentBrass)

                val tabs: @Composable () -> Unit = {
                    Tab(
                        selected = state.calculatorMode == CalculatorMode.REVERSE,
                        onClick = { viewModel.setCalculatorMode(CalculatorMode.REVERSE) },
                        text = { Text("Reverse", fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    )
                    Tab(
                        selected = state.calculatorMode == CalculatorMode.FORWARD,
                        onClick = { viewModel.setCalculatorMode(CalculatorMode.FORWARD) },
                        text = { Text("Forward", fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    )
                    Tab(
                        selected = state.calculatorMode == CalculatorMode.SKILL_ROUTES,
                        onClick = { viewModel.setCalculatorMode(CalculatorMode.SKILL_ROUTES) },
                        text = { Text("Skills", fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    )
                    Tab(
                        selected = state.calculatorMode == CalculatorMode.FUSION_TREE,
                        onClick = { viewModel.setCalculatorMode(CalculatorMode.FUSION_TREE) },
                        text = { Text("Tree", fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                    )
                }
                if (isLargeText()) {
                    ScrollableTabRow(
                        selectedTabIndex = state.calculatorMode.ordinal,
                        containerColor = Surface,
                        contentColor = MaterialTheme.colorScheme.primary,
                        edgePadding = 0.dp,
                        tabs = tabs
                    )
                } else {
                    TabRow(
                        selectedTabIndex = state.calculatorMode.ordinal,
                        containerColor = Surface,
                        contentColor = MaterialTheme.colorScheme.primary,
                        tabs = tabs
                    )
                }
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when {
                state.isLoading -> {
                    CircularProgressIndicator(
                        modifier = Modifier.align(Alignment.Center)
                    )
                }
                state.errorMessage != null -> {
                    Text(
                        text = state.errorMessage ?: "",
                        modifier = Modifier
                            .align(Alignment.Center)
                            .padding(16.dp),
                        color = MaterialTheme.colorScheme.error
                    )
                }
                state.calculatorMode == CalculatorMode.FUSION_TREE -> {
                    FusionTreeView(
                        state = state,
                        viewModel = viewModel,
                        seriesId = seriesId,
                        gameId = gameId,
                        onPersonaDetailClick = onPersonaClick
                    )
                }
                state.calculatorMode == CalculatorMode.SKILL_ROUTES -> {
                    SkillRoutesView(
                        state = state,
                        viewModel = viewModel,
                        seriesId = seriesId,
                        gameId = gameId,
                        onPersonaDetailClick = onPersonaClick
                    )
                }
                state.calculatorMode == CalculatorMode.FORWARD -> {
                    ForwardFusionView(
                        state = state,
                        viewModel = viewModel,
                        onPersonaDetailClick = onPersonaClick
                    )
                }
                state.selectedPersona != null -> {
                    if (state.fusionType == null) {
                        FusionTypeSelectionView(
                            persona = state.selectedPersona!!,
                            onTypeSelected = { viewModel.selectFusionType(it) },
                            onBack = { viewModel.clearSelection() }
                        )
                    } else {
                        FusionResultsView(
                            viewModel = viewModel,
                            state = state,
                            seriesId = seriesId,
                            gameId = gameId,
                            onPersonaClick = onPersonaClick
                        )
                    }
                }
                else -> {
                    PersonaSelectionView(
                        personas = state.personas,
                        onPersonaSelected = { viewModel.selectPersona(it) }
                    )
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Skill Routes View
// ---------------------------------------------------------------------------

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SkillRoutesView(
    state: com.persona.companion.ui.viewmodels.FusionState,
    viewModel: FusionViewModel,
    seriesId: String,
    gameId: String,
    onPersonaDetailClick: (String) -> Unit
) {
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    val ownedPersonaIds by userPrefs.ownedPersonasFlow.collectAsState(initial = userPrefs.getOwnedPersonas())
    val levelKey = EpisodeMode.levelKey(gameId)
    var myLevel by remember(levelKey) { mutableStateOf(userPrefs.getSkillPlannerLevel(levelKey)) }
    var routesShown by remember(state.skillPlan, state.skillOwnedOnly) { mutableStateOf(SKILL_ROUTE_PAGE) }
    val skillAccent = MaterialTheme.colorScheme.primary
    val prefix = EpisodeMode.ownedPrefix(seriesId, gameId)
    val ownedNames = remember(ownedPersonaIds, prefix) {
        ownedPersonaIds.filter { it.startsWith(prefix) }.map { it.removePrefix(prefix) }.toSet()
    }
    LaunchedEffect(ownedNames, myLevel) {
        viewModel.setSkillPlannerInputs(ownedNames, myLevel)
    }

    var showTargetPicker by remember { mutableStateOf(false) }
    var skillSearchQuery by remember { mutableStateOf("") }
    var showSkillSuggestions by remember { mutableStateOf(false) }

    val popularSkills = listOf(
        "Spell Master", "Victory Cry", "Megidolaon", "Debilitate",
        "Heat Riser", "Ali Dance", "Drain Phys", "Charge",
        "Concentrate", "Enduring Soul", "Insta-Heal", "Arms Master"
    )

    val matchingSkills = remember(skillSearchQuery, state.allAvailableSkills) {
        if (skillSearchQuery.isBlank()) emptyList()
        else state.allAvailableSkills.filter {
            it.contains(skillSearchQuery, ignoreCase = true) && !state.skillRouteSkills.contains(it)
        }.take(8)
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // 1. Target Persona (Optional)
        item {
            Text(
                text = "Target Persona (Optional):",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary,
                modifier = Modifier.asHeading()
            )
        }

        item {
            val target = state.skillRouteTarget
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .dpadEnter()
                    .clickable(onClickLabel = "Choose Persona", role = Role.Button) { showTargetPicker = true },
                colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                shape = RoundedCornerShape(12.dp),
                border = androidx.compose.foundation.BorderStroke(
                    1.dp,
                    if (target != null) MaterialTheme.colorScheme.primary else Hairline
                )
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (target != null) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(target.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("${target.arcana}, Lv. ${target.level}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            TextButton(onClick = { showTargetPicker = true }) {
                                Text("Change")
                            }
                            IconButton(onClick = { viewModel.setSkillRouteTarget(null) }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear ${target.name}", tint = TextSecondary)
                            }
                        }
                    } else {
                        Text("+ Select Target Persona (or leave empty)", style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                        TextButton(onClick = { showTargetPicker = true }) {
                            Text("Browse")
                        }
                    }
                }
            }
        }

        item {
            SkillPlannerControls(
                gameId = levelKey,
                level = myLevel,
                onLevelChange = {
                    myLevel = it
                    userPrefs.setSkillPlannerLevel(levelKey, it)
                },
                ownedOnly = state.skillOwnedOnly,
                onOwnedOnlyChange = { viewModel.setSkillOwnedOnly(it) }
            )
        }

        // 2. Target Skills Selection
        item {
            Text(
                text = "Target Skills:",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary,
                modifier = Modifier.asHeading()
            )
        }

        // Selected Skills Chips
        if (state.skillRouteSkills.isNotEmpty()) {
            item {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    state.skillRouteSkills.forEach { skill ->
                        InputChip(
                            selected = true,
                            onClick = { viewModel.removeSkillRouteSkill(skill) },
                            label = { Text(skill, fontWeight = FontWeight.SemiBold) },
                            trailingIcon = {
                                Icon(Icons.Default.Close, contentDescription = "remove", modifier = Modifier.size(16.dp))
                            },
                            colors = InputChipDefaults.inputChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.2f),
                                selectedLabelColor = MaterialTheme.colorScheme.primary
                            )
                        )
                    }
                    TextButton(onClick = { viewModel.clearSkillRouteSkills() }) {
                        Text("Clear All", fontSize = 12.sp)
                    }
                }
            }
        }

        // Search Skill Input
        item {
            OutlinedTextField(
                value = skillSearchQuery,
                onValueChange = {
                    skillSearchQuery = it
                    showSkillSuggestions = it.isNotBlank()
                },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("Add a skill", color = TextSecondary) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
                trailingIcon = {
                    if (skillSearchQuery.isNotEmpty()) {
                        IconButton(onClick = {
                            skillSearchQuery = ""
                            showSkillSuggestions = false
                        }) {
                            Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextSecondary)
                        }
                    }
                },
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = SurfaceCard,
                    unfocusedContainerColor = SurfaceCard,
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = HairlineStrong
                ),
                shape = RoundedCornerShape(8.dp),
                singleLine = true
            )
        }

        // Skill Autocomplete Suggestions
        if (showSkillSuggestions && matchingSkills.isNotEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = SurfaceRaised),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(8.dp)) {
                        matchingSkills.forEach { sk ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .clickable(onClickLabel = "Add skill", role = Role.Button) {
                                        viewModel.addSkillRouteSkill(sk)
                                        skillSearchQuery = ""
                                        showSkillSuggestions = false
                                    }
                                    .padding(horizontal = 12.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(sk, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                                Text("Add", color = MaterialTheme.colorScheme.primary, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }

        // Quick Suggestions Bar
        item {
            Column {
                Text("Popular Skills:", style = MaterialTheme.typography.labelSmall, color = TextSecondary, modifier = Modifier.asHeading().padding(bottom = 8.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    popularSkills.filter { it in state.allAvailableSkills }.forEach { sk ->
                        val isAdded = state.skillRouteSkills.contains(sk)
                        AssistChip(
                            onClick = {
                                if (isAdded) viewModel.removeSkillRouteSkill(sk)
                                    else viewModel.addSkillRouteSkill(sk)
                            },
                                modifier = Modifier.semantics { selected = isAdded },
                            label = { Text(sk, fontSize = 12.sp) },
                            leadingIcon = if (isAdded) {
                                { Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(14.dp)) }
                            } else null,
                            colors = AssistChipDefaults.assistChipColors(
                                containerColor = if (isAdded) MaterialTheme.colorScheme.primary.copy(alpha = 0.2f) else SurfaceCard,
                                labelColor = if (isAdded) MaterialTheme.colorScheme.primary else TextSecondary
                            )
                        )
                    }
                }
            }
        }

        // 3. Results Section
        if (state.skillRouteSkills.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Box(modifier = Modifier.padding(28.dp), contentAlignment = Alignment.Center) {
                        Text(
                            "Select 1 or more target skills above to compute inheritance fusion routes and direct learners",
                            color = TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }
        } else {
            // Ranked fusion routes
            state.skillPlan?.let { plan ->
                skillRouteResults(
                    plan = plan,
                    personas = state.personas,
                    ownedOnly = state.skillOwnedOnly,
                    shown = routesShown,
                    accent = skillAccent,
                    onShowMore = { routesShown += SKILL_ROUTE_PAGE },
                    onPersonaClick = onPersonaDetailClick
                )
            }

            // Section A: Direct Learners
            item {
                Text(
                    text = "Direct Learners (${state.skillLearners.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )
            }

            if (state.skillLearners.isEmpty()) {
                item {
                    Text("No personas naturally learn these skills", color = TextSecondary, fontSize = 13.sp)
                }
            } else {
                items(state.skillLearners) { learner ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(role = Role.Button) { onPersonaDetailClick(learner.personaName) },
                        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                        shape = RoundedCornerShape(8.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Hairline)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(learner.personaName, color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                                Text("${learner.arcana}, Base Lv. ${learner.level}", color = TextSecondary, fontSize = 12.sp)
                            }
                            Surface(
                                color = Color(0xFF81C784).copy(alpha = 0.15f),
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = "${learner.skillName} (${learnLevelText(learner.skillLevel.toDouble())})",
                                    color = Color(0xFF81C784),
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Section B: Itemization / Skill Cards
            if (state.skillItemizers.isNotEmpty()) {
                item {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Electric Chair / Itemization (${state.skillItemizers.size})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        modifier = Modifier.asHeading()
                    )
                }

                items(state.skillItemizers) { itemizer ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(role = Role.Button) { onPersonaDetailClick(itemizer.personaName) },
                        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                        shape = RoundedCornerShape(8.dp),
                        border = androidx.compose.foundation.BorderStroke(1.dp, Hairline)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(itemizer.personaName, color = TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                                Text("${itemizer.arcana}, Base Lv. ${itemizer.level}", color = TextSecondary, fontSize = 12.sp)
                            }
                            Surface(
                                color = AccentBrass.copy(alpha = 0.15f),
                                shape = RoundedCornerShape(6.dp)
                            ) {
                                Text(
                                    text = itemizer.itemDescription,
                                    color = AccentBrass,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }

        }
    }

    // Persona picker for Target Persona
    if (showTargetPicker) {
        PersonaPickerDialog(
            title = "Select Target Persona",
            personas = state.personas,
            onDismiss = { showTargetPicker = false },
            onPersonaSelected = { persona ->
                viewModel.setSkillRouteTarget(persona)
                showTargetPicker = false
            }
        )
    }
}

// ---------------------------------------------------------------------------
// Forward Fusion View
// ---------------------------------------------------------------------------

@Composable
fun ForwardFusionView(
    state: com.persona.companion.ui.viewmodels.FusionState,
    viewModel: FusionViewModel,
    onPersonaDetailClick: (String) -> Unit
) {
    var activePickerSlot by remember { mutableStateOf<Int?>(null) }
    var showSourcePicker by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        // Sub-mode tabs
        TabRow(
            selectedTabIndex = state.forwardSubTab.ordinal,
            containerColor = SurfaceCard,
            contentColor = MaterialTheme.colorScheme.primary,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
        ) {
            Tab(
                selected = state.forwardSubTab == ForwardSubTab.CALCULATOR,
                onClick = { viewModel.setForwardSubTab(ForwardSubTab.CALCULATOR) },
                text = { Text("Fusion Chamber", fontWeight = FontWeight.SemiBold) }
            )
            Tab(
                selected = state.forwardSubTab == ForwardSubTab.FROM_PERSONA,
                onClick = { viewModel.setForwardSubTab(ForwardSubTab.FROM_PERSONA) },
                text = { Text("Recipes from Persona", fontWeight = FontWeight.SemiBold) }
            )
        }

        Spacer(modifier = Modifier.height(16.dp))

        when (state.forwardSubTab) {
            ForwardSubTab.CALCULATOR -> {
                ForwardCalculatorTab(
                    state = state,
                    viewModel = viewModel,
                    onOpenPicker = { slotIndex -> activePickerSlot = slotIndex },
                    onPersonaDetailClick = onPersonaDetailClick
                )
            }
            ForwardSubTab.FROM_PERSONA -> {
                ForwardFromPersonaTab(
                    state = state,
                    viewModel = viewModel,
                    onOpenPicker = { showSourcePicker = true },
                    onPersonaDetailClick = onPersonaDetailClick
                )
            }
        }
    }

    // Persona picker for Chamber slots (0, 1, 2)
    activePickerSlot?.let { slotIndex ->
        PersonaPickerDialog(
            title = when (slotIndex) {
                0 -> "Select 1st Ingredient"
                1 -> "Select 2nd Ingredient"
                else -> "Select 3rd Ingredient"
            },
            personas = state.personas,
            onDismiss = { activePickerSlot = null },
            onPersonaSelected = { persona ->
                viewModel.setIngredient(slotIndex, persona)
                activePickerSlot = null
            }
        )
    }

    // Persona picker for "From Persona" tab
    if (showSourcePicker) {
        PersonaPickerDialog(
            title = "Select Source Persona",
            personas = state.personas,
            onDismiss = { showSourcePicker = false },
            onPersonaSelected = { persona ->
                viewModel.setForwardSourcePersona(persona)
                showSourcePicker = false
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ForwardCalculatorTab(
    state: com.persona.companion.ui.viewmodels.FusionState,
    viewModel: FusionViewModel,
    onOpenPicker: (Int) -> Unit,
    onPersonaDetailClick: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Select Ingredients:",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TextButton(
                        onClick = { viewModel.swapIngredients() },
                        enabled = state.selectedIngredients[0] != null || state.selectedIngredients[1] != null
                    ) {
                        Text("Swap")
                    }
                    TextButton(
                        onClick = { viewModel.clearIngredients() },
                        enabled = state.selectedIngredients.any { it != null }
                    ) {
                        Text("Clear All")
                    }
                }
            }
        }

        // Slot 1
        item {
            IngredientSlotCard(
                label = "1st Ingredient",
                persona = state.selectedIngredients.getOrNull(0),
                isRequired = true,
                onSelectClick = { onOpenPicker(0) },
                onClearClick = { viewModel.setIngredient(0, null) }
            )
        }

        // Slot 2
        item {
            IngredientSlotCard(
                label = "2nd Ingredient",
                persona = state.selectedIngredients.getOrNull(1),
                isRequired = true,
                onSelectClick = { onOpenPicker(1) },
                onClearClick = { viewModel.setIngredient(1, null) }
            )
        }

        // Slot 3 (Optional)
        item {
            IngredientSlotCard(
                label = if (state.supportsTriangle) "3rd Ingredient (Optional / Triangle)" else "3rd Ingredient (Special Recipes Only)",
                persona = state.selectedIngredients.getOrNull(2),
                isRequired = false,
                onSelectClick = { onOpenPicker(2) },
                onClearClick = { viewModel.setIngredient(2, null) }
            )
        }

        item {
            Spacer(modifier = Modifier.height(8.dp))
            val chosen = state.selectedIngredients.filterNotNull().size
            val spoken = when {
                chosen < 2 -> "Fusion result"
                state.forwardResult != null -> "Fusion result, ${state.forwardResult.name}, level ${state.forwardResult.level ?: 0}"
                else -> "Fusion result, invalid combination"
            }
            Text(
                text = "Fusion Result (Compendium Profile)",
                modifier = Modifier
                    .semantics { contentDescription = spoken }
                    .asHeading()
                    .announceChanges(),
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary
            )
        }

        item {
            val activeCount = state.selectedIngredients.filterNotNull().size
            if (activeCount < 2) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(28.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Select at least 2 ingredients above to fuse",
                            color = TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            } else {
                val result = state.forwardResult
                if (result != null) {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClickLabel = "Open compendium entry", role = Role.Button) { onPersonaDetailClick(result.name) },
                        colors = CardDefaults.cardColors(
                            containerColor = SurfaceCard
                        ),
                        shape = RoundedCornerShape(12.dp),
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            MaterialTheme.colorScheme.primary.copy(alpha = 0.6f)
                        )
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            // 1. Hero Header
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    if (viewModel.isSpecialFusion(result.name)) {
                                        Surface(
                                            color = MaterialTheme.colorScheme.tertiary.copy(alpha = 0.2f),
                                            shape = RoundedCornerShape(4.dp),
                                            modifier = Modifier.padding(bottom = 4.dp)
                                        ) {
                                            Text(
                                                text = "Special fusion",
                                                style = MaterialTheme.typography.labelSmall,
                                                fontWeight = FontWeight.SemiBold,
                                                color = MaterialTheme.colorScheme.tertiary,
                                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                            )
                                        }
                                    }
                                    Text(
                                        text = result.name,
                                        style = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TextPrimary
                                    )
                                    Text(
                                        text = "${result.arcana ?: "Unknown"} Arcana",
                                        style = MaterialTheme.typography.titleMedium,
                                        color = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.padding(top = 2.dp)
                                    )
                                    if (!result.trait.isNullOrBlank()) {
                                        Text(
                                            text = "Trait: ${result.trait}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.tertiary,
                                            modifier = Modifier.padding(top = 2.dp)
                                        )
                                    }
                                }
                                Surface(
                                    color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f),
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Text(
                                        text = "Lv. ${result.level ?: 0}",
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    )
                                }
                            }

                            // 2. Lore / Description
                            if (!result.description.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(12.dp))
                                Text(
                                    text = result.description,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary
                                )
                            }

                            // 3. Itemization / Transmutes
                            if (!result.item.isNullOrBlank() || !result.itemr.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(12.dp))
                                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    if (!result.item.isNullOrBlank()) {
                                        Row {
                                            Text("Electric Chair: ", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                            Text(result.item, style = MaterialTheme.typography.labelSmall, color = AccentBrass, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                    if (!result.itemr.isNullOrBlank()) {
                                        Row {
                                            Text("Fusion Alarm: ", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                                            Text(result.itemr, style = MaterialTheme.typography.labelSmall, color = AccentBrass, fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }

                            // 4. Base Stats Bars
                            if (result.stats != null && result.stats.size >= 5) {
                                Spacer(modifier = Modifier.height(12.dp))
                                Text("Base Stats", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                Spacer(modifier = Modifier.height(8.dp))
                                val statLabels = listOf("STR", "MAG", "END", "AGI", "LUK")
                                val maxStat = result.stats.maxOrNull()?.coerceAtLeast(1) ?: 1
                                statLabels.forEachIndexed { i, label ->
                                    val v = result.stats[i]
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.spokenAs("${spokenStat(label)} $v").padding(vertical = 2.dp)
                                    ) {
                                        Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary, modifier = Modifier.widthIn(min = 32.dp))
                                        LinearProgressIndicator(
                                            progress = { v.toFloat() / maxStat.toFloat() },
                                            modifier = Modifier
                                                .weight(1f)
                                                .height(8.dp)
                                                .clip(RoundedCornerShape(4.dp)),
                                            color = MaterialTheme.colorScheme.primary,
                                            trackColor = SurfaceRaised
                                        )
                                        Text("$v", style = MaterialTheme.typography.labelSmall, color = TextPrimary, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(start = 8.dp).widthIn(min = 20.dp))
                                    }
                                }
                            }

                            // 5. Affinities
                            Spacer(modifier = Modifier.height(12.dp))
                            Text("Affinities", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Spacer(modifier = Modifier.height(8.dp))
                            PersonaResistancesRow(persona = result)

                            // 6. Skills Table
                            if (!result.skills.isNullOrEmpty()) {
                                Spacer(modifier = Modifier.height(12.dp))
                                Text("Skills (${result.skills.size})", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                                Spacer(modifier = Modifier.height(8.dp))
                                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    result.skills.forEach { (skName, skLvl) ->
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(SurfaceRaised)
                                                .padding(horizontal = 12.dp, vertical = 8.dp),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(skName, style = MaterialTheme.typography.bodySmall, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                                            val badge = when {
                                                skLvl < 1.0 -> "Innate"
                                                skLvl >= 100.0 -> "Special"
                                                else -> "Lv. ${skLvl.toInt()}"
                                            }
                                            val badgeColor = when {
                                                skLvl < 1.0 -> Color(0xFF81C784)
                                                skLvl >= 100.0 -> AccentBrass
                                                else -> TextSecondary
                                            }
                                            Text(badge, style = MaterialTheme.typography.labelSmall, color = badgeColor.readable(), fontWeight = FontWeight.SemiBold)
                                        }
                                    }
                                }
                            }

                            // 7. Estimated Summon Cost
                            val cost = viewModel.getPersonaCost(result)
                            Spacer(modifier = Modifier.height(16.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Estimated Summon Cost:",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TextSecondary
                                )
                                Text(
                                    text = "¥ " + String.format("%,d", cost),
                                    style = MaterialTheme.typography.bodyMedium,
                                    fontWeight = FontWeight.SemiBold,
                                    color = AccentBrass
                                )
                            }

                            // 8. Action button
                            Spacer(modifier = Modifier.height(16.dp))
                            Button(
                                onClick = { onPersonaDetailClick(result.name) },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text("Open Full Compendium Entry")
                                Spacer(modifier = Modifier.width(4.dp))
                                Icon(Icons.Default.ChevronRight, contentDescription = null, modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                } else {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(28.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "Invalid Fusion Combination",
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodyLarge,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ForwardFromPersonaTab(
    state: com.persona.companion.ui.viewmodels.FusionState,
    viewModel: FusionViewModel,
    onOpenPicker: () -> Unit,
    onPersonaDetailClick: (String) -> Unit
) {
    val source = state.forwardSourcePersona
    var searchQuery by remember { mutableStateOf("") }

    val filteredOptions = remember(state.forwardOptions, searchQuery) {
        if (searchQuery.isBlank()) {
            state.forwardOptions
        } else {
            state.forwardOptions.filter {
                it.result.name.contains(searchQuery, ignoreCase = true) ||
                it.result.arcana?.contains(searchQuery, ignoreCase = true) == true ||
                it.otherIngredient.name.contains(searchQuery, ignoreCase = true)
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = "Source Persona:",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary,
                modifier = Modifier.asHeading()
            )
        }

        item {
            if (source == null) {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(onClickLabel = "Choose Persona", role = Role.Button) { onOpenPicker() },
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(12.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.5f))
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "+ Select Source Persona",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = "See every Persona you can fuse from your stock",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    }
                }
            } else {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(12.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.primary)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = source.name,
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = TextPrimary
                            )
                            Text(
                                text = "${source.arcana}, Lv. ${source.level}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TextSecondary
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            TextButton(onClick = { onOpenPicker() }) {
                                Text("Change")
                            }
                            IconButton(onClick = { viewModel.setForwardSourcePersona(null) }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear ${source.name}", tint = TextSecondary)
                            }
                        }
                    }
                }
            }
        }

        if (source != null) {
            item {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Filter results", color = TextSecondary) },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextSecondary)
                            }
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SurfaceCard,
                        unfocusedContainerColor = SurfaceCard,
                        focusedBorderColor = MaterialTheme.colorScheme.primary,
                        unfocusedBorderColor = HairlineStrong
                    ),
                    shape = RoundedCornerShape(8.dp),
                    singleLine = true
                )
            }

            item {
                Text(
                    text = "Possible Fusion Outputs (${filteredOptions.size})",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )
            }

            items(filteredOptions) { option ->
                ForwardOptionCard(
                    option = option,
                    onPersonaClick = { onPersonaDetailClick(option.result.name) }
                )
            }
        }
    }
}

@Composable
fun ForwardOptionCard(
    option: ForwardFusionOption,
    onPersonaClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button) { onPersonaClick() },
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(8.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, Hairline)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = option.result.name,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    if (option.isSpecial) {
                        Surface(
                            color = MaterialTheme.colorScheme.tertiary.copy(alpha = 0.2f),
                            shape = RoundedCornerShape(4.dp),
                            modifier = Modifier.padding(start = 8.dp)
                        ) {
                            Text(
                                text = "Special",
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.tertiary,
                                modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
                Text(
                    text = "${option.result.arcana}, Lv. ${option.result.level}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Fuse with: ${option.otherIngredient.name} (${option.otherIngredient.arcana} Lv. ${option.otherIngredient.level})",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary
                )
            }
            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary)
        }
    }
}

@Composable
fun IngredientSlotCard(
    label: String,
    persona: Persona?,
    isRequired: Boolean,
    onSelectClick: () -> Unit,
    onClearClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .dpadEnter()
            .clickable(onClickLabel = "Choose Persona", role = Role.Button) { onSelectClick() },
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(12.dp),
        border = androidx.compose.foundation.BorderStroke(
            1.dp,
            if (persona != null) MaterialTheme.colorScheme.primary else Hairline
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (persona != null) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Text(
                        text = persona.name,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary
                    )
                    Text(
                        text = "${persona.arcana}, Lv. ${persona.level}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    TextButton(onClick = onSelectClick) {
                        Text("Change", modifier = Modifier.spokenAs("Change $label"))
                    }
                    IconButton(onClick = onClearClick) {
                        Icon(Icons.Default.Close, contentDescription = "Clear ${persona.name}", tint = TextSecondary)
                    }
                }
            } else {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary
                    )
                    Text(
                        text = if (isRequired) "+ Select Ingredient" else "+ Select Ingredient (Optional)",
                        style = MaterialTheme.typography.bodyMedium,
                        color = if (isRequired) MaterialTheme.colorScheme.primary else TextSecondary
                    )
                }
                TextButton(onClick = onSelectClick) {
                    Text("Browse", modifier = Modifier.spokenAs("Browse $label"))
                }
            }
        }
    }
}

@Composable
fun PersonaResistancesRow(persona: Persona) {
    val elements = listOf("Phys", "Fire", "Ice", "Elec", "Wind", "Light", "Dark")
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        elements.forEach { elem ->
            val isWeak = persona.weaknesses.any { it.equals(elem, ignoreCase = true) }
            val isResist = persona.resistances.any { it.equals(elem, ignoreCase = true) }
            val isNull = persona.nullifies.any { it.equals(elem, ignoreCase = true) }
            val isRepel = persona.repels.any { it.equals(elem, ignoreCase = true) }
            val isDrain = persona.absorbs.any { it.equals(elem, ignoreCase = true) }

            val label = when {
                isWeak -> "Wk"
                isResist -> "Str"
                isNull -> "Nul"
                isRepel -> "Rpl"
                isDrain -> "Dr"
                else -> "-"
            }
            val color = when {
                isWeak -> Color(0xFFE57373)
                isResist -> Color(0xFF81C784)
                isNull -> Color(0xFFB0BEC5)
                isRepel -> Color(0xFF64B5F6)
                isDrain -> Color(0xFFFFD54F)
                else -> TextDisabled
            }

            val spoken = when {
                isWeak -> "weak"
                isResist -> "resists"
                isNull -> "nullifies"
                isRepel -> "repels"
                isDrain -> "drains"
                else -> "normal"
            }
            Column(
                modifier = Modifier.spokenAs("$elem, $spoken"),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(elem, style = MaterialTheme.typography.labelSmall, color = TextSecondary, fontSize = 10.sp)
                Text(label, style = MaterialTheme.typography.labelSmall, color = color.readable(), fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Reverse Lookup Views
// ---------------------------------------------------------------------------

@Composable
fun PersonaSelectionView(
    personas: List<Persona>,
    onPersonaSelected: (Persona) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedArcana by remember { mutableStateOf<String?>(null) }

    val allArcana = remember(personas) {
        listOf("All") + personas.mapNotNull { it.arcana }.distinct().sorted()
    }

    val filteredPersonas = remember(personas, searchQuery, selectedArcana) {
        personas.filter { p ->
            val matchesQuery = searchQuery.isBlank() ||
                p.name.contains(searchQuery, ignoreCase = true) ||
                p.arcana?.contains(searchQuery, ignoreCase = true) == true
            val matchesArcana = selectedArcana == null || selectedArcana == "All" || p.arcana == selectedArcana
            matchesQuery && matchesArcana
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text("Search", color = TextSecondary) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextSecondary)
                    }
                }
            },
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = SurfaceCard,
                unfocusedContainerColor = SurfaceCard,
                focusedBorderColor = MaterialTheme.colorScheme.primary,
                unfocusedBorderColor = HairlineStrong
            ),
            shape = RoundedCornerShape(8.dp),
            singleLine = true
        )

        Spacer(modifier = Modifier.height(12.dp))

        androidx.compose.foundation.lazy.LazyRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            items(allArcana) { arcana ->
                val isSelected = (selectedArcana == null && arcana == "All") || selectedArcana == arcana
                FilterChip(
                    selected = isSelected,
                    onClick = { selectedArcana = if (arcana == "All") null else arcana },
                    label = { Text(arcana, style = MaterialTheme.typography.labelSmall) }
                )
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        LazyColumn(
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            items(filteredPersonas) { persona ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(role = Role.Button) { onPersonaSelected(persona) },
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(8.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Hairline)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(persona.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text("${persona.arcana}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f),
                            shape = RoundedCornerShape(6.dp)
                        ) {
                            Text(
                                "Lv. ${persona.level ?: 0}",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun FusionTypeSelectionView(
    persona: Persona,
    onTypeSelected: (FusionType) -> Unit,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
            }
            Text("Fusion Recipes for ${persona.name}", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
        }

        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button) { onTypeSelected(FusionType.NORMAL) },
            colors = CardDefaults.cardColors(containerColor = SurfaceCard),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.4f))
        ) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("Normal 2-Way Fusion", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                Text("Find all 2-Persona recipe combinations to fuse ${persona.name}", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
        }

        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(role = Role.Button) { onTypeSelected(FusionType.TRIPLE) },
            colors = CardDefaults.cardColors(containerColor = SurfaceCard),
            shape = RoundedCornerShape(12.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, Hairline)
        ) {
            Column(modifier = Modifier.padding(20.dp)) {
                Text("Triangle / Triple Fusion", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                Text("Find 3-Persona triangle fusion recipes", style = MaterialTheme.typography.bodySmall, color = TextSecondary)
            }
        }
    }
}

@Composable
fun FusionResultsView(
    viewModel: FusionViewModel,
    state: com.persona.companion.ui.viewmodels.FusionState,
    seriesId: String,
    gameId: String,
    onPersonaClick: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val userPrefs = remember { com.persona.companion.data.UserPreferences(context) }
    val ownedPersonaIds by userPrefs.ownedPersonasFlow.collectAsState(initial = userPrefs.getOwnedPersonas())
    val target = state.selectedPersona ?: return
    val totalCount = state.fusionRecipes.size
    val displayedRecipes = remember(state.fusionRecipes, state.recipeSearchQuery, state.recipeSortOrder, state.ownedOnlyFilter, ownedPersonaIds) {
        viewModel.getFilteredAndSortedRecipes(ownedPersonaIds, seriesId, gameId)
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Recipes for ${target.name}",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        modifier = Modifier.asHeading()
                    )
                    Text(
                        text = if (displayedRecipes.size == totalCount) {
                            "$totalCount combinations found"
                        } else {
                            "Showing ${displayedRecipes.size} of $totalCount combinations"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        modifier = Modifier.announceChanges()
                    )
                }
                Row {
                    TextButton(onClick = {
                        viewModel.selectTreeTarget(target, ownedPersonaIds, seriesId, gameId)
                    }) {
                        Text("Tree")
                    }
                    TextButton(onClick = { viewModel.clearSelection() }) {
                        Text("Change")
                    }
                }
            }
        }

        if (totalCount > 0) {
            item {
                OutlinedTextField(
                    value = state.recipeSearchQuery,
                    onValueChange = { viewModel.setRecipeSearchQuery(it) },
                    placeholder = { Text("Filter by ingredient", color = TextSecondary) },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary) },
                    trailingIcon = {
                        if (state.recipeSearchQuery.isNotEmpty()) {
                            IconButton(onClick = { viewModel.setRecipeSearchQuery("") }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TextSecondary)
                            }
                        }
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth(),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = MaterialTheme.colorScheme.primary,
                        unfocusedBorderColor = Hairline,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary
                    )
                )
            }

            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    item {
                        FilterChip(
                            selected = state.ownedOnlyFilter,
                            onClick = { viewModel.toggleOwnedOnlyFilter() },
                            label = {
                                Text(
                                    "Owned Only",
                                    fontWeight = if (state.ownedOnlyFilter) FontWeight.SemiBold else FontWeight.Normal,
                                    fontSize = 12.sp
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AccentGreen.copy(alpha = 0.2f),
                                selectedLabelColor = AccentGreen.readable()
                            )
                        )
                    }
                    items(RecipeSortOrder.values()) { order ->
                        val selected = state.recipeSortOrder == order
                        FilterChip(
                            selected = selected,
                            onClick = { viewModel.setRecipeSortOrder(order) },
                            label = {
                                Text(
                                    order.label,
                                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                    fontSize = 12.sp
                                )
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.2f),
                                selectedLabelColor = MaterialTheme.colorScheme.primary
                            )
                        )
                    }
                }
            }
        }

        if (displayedRecipes.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Box(modifier = Modifier.padding(28.dp), contentAlignment = Alignment.Center) {
                        Text(
                            text = when {
                                totalCount == 0 -> "No fusion combinations available"
                                state.ownedOnlyFilter -> "No recipes using only your registered Compendium personas"
                                else -> "No recipes match \"${state.recipeSearchQuery}\""
                            },
                            color = TextSecondary,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }
        } else {
            itemsIndexed(displayedRecipes) { index, recipe ->
                val isCheapest = (index == 0 && state.recipeSortOrder == RecipeSortOrder.CHEAPEST)
                FusionRecipeCard(
                    recipe = recipe,
                    viewModel = viewModel,
                    isCheapest = isCheapest,
                    seriesId = seriesId,
                    gameId = gameId,
                    ownedPersonaIds = ownedPersonaIds,
                    onPersonaClick = onPersonaClick
                )
            }
        }
    }
}

@Composable
fun FusionRecipeCard(
    recipe: FusionRecipe,
    viewModel: FusionViewModel,
    isCheapest: Boolean = false,
    seriesId: String = "",
    gameId: String = "",
    ownedPersonaIds: Set<String> = emptySet(),
    onPersonaClick: (String) -> Unit = {}
) {
    val cost = viewModel.getRecipeCost(recipe)
    Card(
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(8.dp),
        border = androidx.compose.foundation.BorderStroke(
            1.dp,
            if (isCheapest) AccentGreen.copy(alpha = 0.7f) else Hairline
        ),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            if (isCheapest) {
                Surface(
                    color = AccentGreen.copy(alpha = 0.15f),
                    shape = RoundedCornerShape(4.dp),
                    modifier = Modifier.padding(bottom = 8.dp)
                ) {
                    Text(
                        text = "Cheapest option",
                        color = AccentGreen.readable(),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                    )
                }
            }
            recipe.personas.forEachIndexed { i, p ->
                if (i > 0) {
                    Text("+", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold, modifier = Modifier.notSpoken().padding(vertical = 2.dp))
                }
                val isOwned = seriesId.isNotBlank() && gameId.isNotBlank() &&
                    ownedPersonaIds.contains(EpisodeMode.ownedId(seriesId, gameId, p.name))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(6.dp))
                        .clickable(role = Role.Button) { onPersonaClick(p.name) }
                        .padding(vertical = 4.dp, horizontal = 2.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(p.name, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                        if (isOwned) {
                            Surface(
                                color = AccentGreen.copy(alpha = 0.16f),
                                shape = RoundedCornerShape(4.dp)
                            ) {
                                Text(
                                    text = "Owned",
                                    color = AccentGreen.readable(),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("${p.arcana} Lv. ${p.level}", color = TextSecondary, fontSize = 12.sp)
                        Icon(
                            Icons.Default.ChevronRight,
                            contentDescription = null,
                            tint = TextSecondary,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End
            ) {
                Text(
                    text = "Total Cost: ¥ " + String.format("%,d", cost),
                    color = if (isCheapest) AccentGreen.readable() else AccentBrass,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Persona Picker Dialog
// ---------------------------------------------------------------------------

@Composable
fun PersonaPickerDialog(
    title: String,
    personas: List<Persona>,
    onDismiss: () -> Unit,
    onPersonaSelected: (Persona) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }

    val filtered = remember(personas, searchQuery) {
        if (searchQuery.isBlank()) personas
        else personas.filter {
            it.name.contains(searchQuery, ignoreCase = true) ||
            it.arcana?.contains(searchQuery, ignoreCase = true) == true
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title, color = TextPrimary, fontWeight = FontWeight.SemiBold, modifier = Modifier.asHeading()) },
        text = {
            Column(modifier = Modifier.height(400.dp)) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Search") },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                    trailingIcon = {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { searchQuery = "" }) {
                                Icon(Icons.Default.Close, contentDescription = "Clear search")
                            }
                        }
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp)
                )

                Spacer(modifier = Modifier.height(12.dp))

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(filtered) { persona ->
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(role = Role.Button) { onPersonaSelected(persona) },
                            colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(persona.name, color = TextPrimary, fontWeight = FontWeight.SemiBold)
                                    Text("${persona.arcana}", color = TextSecondary, fontSize = 12.sp)
                                }
                                Text("Lv. ${persona.level ?: 0}", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}

// ---------------------------------------------------------------------------
// Recursive Owned-Aware Fusion Tree View
// ---------------------------------------------------------------------------

private data class FlattenedTreeNode(
    val node: FusionTreeNode,
    val depth: Int
)

private fun flattenTree(node: FusionTreeNode, depth: Int = 0): List<FlattenedTreeNode> {
    val result = mutableListOf(FlattenedTreeNode(node, depth))
    node.children.forEach { child ->
        result.addAll(flattenTree(child, depth + 1))
    }
    return result
}

@Composable
fun FusionTreeView(
    state: com.persona.companion.ui.viewmodels.FusionState,
    viewModel: FusionViewModel,
    seriesId: String,
    gameId: String,
    onPersonaDetailClick: (String) -> Unit
) {
    val context = LocalContext.current
    val userPrefs = remember { UserPreferences(context) }
    val ownedPersonaIds by userPrefs.ownedPersonasFlow.collectAsState(initial = userPrefs.getOwnedPersonas())
    val maxedLinks by userPrefs.maxedSocialLinksFlow.collectAsState(initial = userPrefs.getMaxedSocialLinks())

    LaunchedEffect(ownedPersonaIds, state.treeTarget) {
        if (state.treeTarget != null) {
            viewModel.rebuildFusionTree(ownedPersonaIds, seriesId, gameId)
        }
    }

    val target = state.treeTarget
    if (target == null) {
        PersonaSelectionView(
            personas = state.personas,
            onPersonaSelected = { selected ->
                viewModel.selectTreeTarget(selected, ownedPersonaIds, seriesId, gameId)
            }
        )
        return
    }

    val root = state.fusionTreeRoot
    val flattened = remember(root) { root?.let { flattenTree(it) } ?: emptyList() }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(8.dp),
                color = SurfaceCard,
                border = BorderStroke(1.dp, Hairline)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Fusion Tree: ${target.name}",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = TextPrimary,
                            modifier = Modifier.asHeading()
                        )
                        val totalCost = root?.summonCost ?: 0
                        Text(
                            text = "Remaining Summon Cost: ¥ " + String.format("%,d", totalCost),
                            style = MaterialTheme.typography.bodySmall,
                            color = AccentBrass,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.announceChanges()
                        )
                    }
                    TextButton(onClick = { viewModel.clearTreeTarget() }) {
                        Text("Change")
                    }
                }
            }
        }

        items(flattened) { entry ->
            val node = entry.node
            val requiredArcana = ArcanaUnlockUtils.getRequiredMaxArcana(node.persona)
            val isUnlocked = ArcanaUnlockUtils.isArcanaUnlocked(node.persona, gameId, maxedLinks, userPrefs)
            val lockColor = if (ArcanaUnlockUtils.isArcanaTrackable(node.persona, gameId)) AccentRed else TextSecondary
            val indentDp = (entry.depth * 14).dp

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = indentDp)
                    .height(IntrinsicSize.Min),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (entry.depth > 0) {
                    Box(
                        modifier = Modifier
                            .width(2.dp)
                            .heightIn(min = 44.dp)
                            .fillMaxHeight()
                            .background(if (node.isOwned) AccentGreen else MaterialTheme.colorScheme.primary.copy(alpha = 0.5f))
                    )
                    Spacer(Modifier.width(8.dp))
                }

                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .dpadEnter()
                        .clickable(role = Role.Button) { onPersonaDetailClick(node.persona.name) }
                        .semantics { if (entry.depth > 0) stateDescription = "Ingredient, step ${entry.depth} below the target" },
                    shape = RoundedCornerShape(8.dp),
                    color = SurfaceCard,
                    border = BorderStroke(
                        1.dp,
                        when {
                            node.isOwned -> AccentGreen.copy(alpha = 0.45f)
                            !isUnlocked -> lockColor.copy(alpha = 0.45f)
                            else -> HairlineSoft
                        }
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = node.persona.name,
                                    color = TextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 14.sp
                                )
                                if (node.isOwned) {
                                    Surface(
                                        color = AccentGreen.copy(alpha = 0.16f),
                                        shape = RoundedCornerShape(4.dp)
                                    ) {
                                        Text(
                                            text = "Owned",
                                            color = AccentGreen.readable(),
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                        )
                                    }
                                } else if (!isUnlocked && requiredArcana != null) {
                                    Surface(
                                        color = lockColor.copy(alpha = 0.16f),
                                        shape = RoundedCornerShape(4.dp)
                                    ) {
                                        Text(
                                            text = "Max $requiredArcana",
                                            color = lockColor.readable(),
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(horizontal = 4.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                            }
                            Text(
                                text = "${node.persona.arcana ?: ""}, Lv. ${node.persona.level ?: 0}" +
                                    if (!node.isOwned && node.children.isEmpty()) ", ¥ ${String.format("%,d", node.summonCost)}" else "",
                                color = TextSecondary,
                                fontSize = 12.sp
                            )
                        }

                        if (!node.isOwned && node.totalRecipes > 1) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = SurfaceRaised,
                                border = BorderStroke(1.dp, Hairline),
                                modifier = Modifier
                                    .minimumInteractiveComponentSize()
                                    .clickable(onClickLabel = "Use another recipe", role = Role.Button) {
                                        viewModel.cycleTreeNodeRecipe(node.persona.name, ownedPersonaIds, seriesId, gameId)
                                    }
                            ) {
                                Text(
                                    text = "Swap ${node.recipeIndex + 1}/${node.totalRecipes}",
                                    color = MaterialTheme.colorScheme.primary,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.spokenAs("Swap recipe for ${node.persona.name}, ${node.recipeIndex + 1} of ${node.totalRecipes}").padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
