package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.models.Skill
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.elementIconRes
import com.persona.companion.ui.components.elementIconTint
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.SkillViewModel

/** Order of the element groups. Each game shows only the elements it has. */
private val ELEMENT_ORDER = listOf(
    "Slash", "Strike", "Pierce", "Phys", "Gun", "Fire", "Ice", "Elec", "Wind", "Psy", "Nuclear",
    "Light", "Bless", "Dark", "Curse", "Almighty", "Ailment", "Recovery", "Support", "Special", "Passive"
)

private fun elementRank(element: String): Int = ELEMENT_ORDER.indexOf(element).let { if (it < 0) ELEMENT_ORDER.size else it }

private fun costText(skill: Skill): String =
    if (skill.cost > 0 && skill.costType.isNotBlank()) "${skill.cost} ${skill.costType}" else ""

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SkillListScreen(
    gameId: String,
    gameName: String,
    skillPath: String?,
    personaPath: String?,
    itemPath: String? = null,
    /** Opens with this skill searched for and shown. */
    initialSearch: String? = null,
    onBack: () -> Unit,
    onPersonaClick: (String) -> Unit = {},
    onFindRoute: (String) -> Unit = {}
) {
    val viewModel: SkillViewModel = viewModel()
    val skills by viewModel.skills.collectAsState()
    val cardSources by viewModel.cardSources.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    var searchQuery by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initialSearch.orEmpty()) }
    var openSkill by remember { mutableStateOf<Skill?>(null) }
    var opened by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initialSearch == null) }
    LaunchedEffect(skills) {
        if (!opened) skills.firstOrNull { it.name == initialSearch }?.let { openSkill = it; opened = true }
    }

    LaunchedEffect(gameId) {
        viewModel.loadSkills(skillPath, itemPath)
    }

    val groups = remember(skills, searchQuery) {
        val query = com.persona.companion.utils.SearchText.Query(searchQuery)
        skills.filter { query.finds(it.name, it.element, it.effect) }.groupBy { it.element }
            .toSortedMap(compareBy<String> { elementRank(it) }.thenBy { it })
            .mapValues { (_, list) -> list.sortedBy { it.name } }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Skills, $gameName", color = TextPrimary, modifier = Modifier.asHeading()) },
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
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search", color = TextSecondary) },
                leadingIcon = { Icon(Icons.Default.Search, null, tint = TextSecondary) },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = AccentBrass,
                    unfocusedBorderColor = Divider,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary,
                    cursorColor = AccentBrass
                ),
                shape = RoundedCornerShape(8.dp),
                singleLine = true
            )

            when {
                isLoading -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentBrass)
                }
                groups.isEmpty() -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No skills found", color = TextSecondary, modifier = Modifier.announceChanges())
                }
                else -> LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    groups.forEach { (element, list) ->
                        item(key = "header_$element") { ElementHeading(element) }
                        items(items = list, key = { "${it.element}_${it.name}_${it.cost}" }) { skill ->
                            SkillRow(skill) { openSkill = skill }
                        }
                    }
                }
            }
        }
    }

    openSkill?.let { skill ->
        SkillDetailSheet(
            skill = skill,
            cardSources = cardSources[skill.name].orEmpty(),
            gameHasCards = cardSources.isNotEmpty(),
            viewModel = viewModel,
            personaPath = personaPath,
            onDismiss = { openSkill = null },
            onPersonaClick = { openSkill = null; onPersonaClick(it) },
            onFindRoute = { openSkill = null; onFindRoute(it) }
        )
    }
}

@Composable
private fun ElementHeading(element: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 16.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        elementIconRes(element)?.let {
            Icon(painterResource(id = it), contentDescription = null, tint = elementIconTint(element), modifier = Modifier.size(16.dp))
        }
        Text(
            text = element,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            modifier = Modifier.asHeading()
        )
        HorizontalDivider(modifier = Modifier.weight(1f), color = Hairline, thickness = 1.dp)
    }
}

@Composable
private fun SkillRow(skill: Skill, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 56.dp)
                .dpadEnter()
                .clickable(onClickLabel = "Open ${skill.name}", role = Role.Button, onClick = onClick)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(skill.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                if (skill.effect.isNotBlank()) {
                    Text(
                        skill.effect,
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            val cost = costText(skill)
            if (cost.isNotEmpty()) {
                Text(
                    cost,
                    style = MaterialTheme.typography.labelMedium,
                    color = if (skill.costType == "HP") AccentRed.readable() else TextSecondary
                )
            }
            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(20.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun SkillDetailSheet(
    skill: Skill,
    cardSources: List<String>,
    gameHasCards: Boolean,
    viewModel: SkillViewModel,
    personaPath: String?,
    onDismiss: () -> Unit,
    onPersonaClick: (String) -> Unit,
    onFindRoute: (String) -> Unit
) {
    val learners = remember(skill.name, personaPath) {
        viewModel.getLearners(personaPath, skill.name)
            .mapNotNull { p -> p.skills?.get(skill.name)?.let { Triple(p.name, p.level ?: 0, it) } }
            .sortedWith(compareBy({ it.second }, { it.first }))
    }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Surface) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                elementIconRes(skill.element)?.let {
                    Icon(painterResource(id = it), contentDescription = null, tint = elementIconTint(skill.element), modifier = Modifier.size(20.dp))
                }
                Column {
                    Text(skill.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
                    Text(skill.element, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                }
            }

            DetailCard {
                InfoRow("Effect", skill.effect.ifBlank { "No effect listed" })
                skill.target.takeIf { it.isNotBlank() && it != "-" }?.let { InfoRow("Target", it) }
                costText(skill).takeIf { it.isNotEmpty() }?.let { InfoRow("Cost", it) }
                if (skill.power > 0) InfoRow("Power", skill.power.toString())
                if (skill.accuracy in 1..100) InfoRow("Accuracy", "${skill.accuracy}%")
                if (skill.rank > 0) InfoRow("Rank", "Rank ${skill.rank}")
            }

            if (gameHasCards) {
                DetailCard {
                    Text("Skill card", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
                    if (cardSources.isEmpty()) {
                        Text("No skill card for this skill", style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                    } else {
                        cardSources.forEach { line ->
                            val place = line.substringBefore(':', "").trim()
                            val detail = line.substringAfter(':').trim()
                            if (place.isNotEmpty()) InfoRow(place, detail) else Text(line, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                        }
                    }
                }
            }

            DetailCard {
                Text(
                    if (learners.isEmpty()) "No Persona learns this by levelling up" else "Learned by",
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )
                learners.forEach { (name, personaLevel, learnLevel) ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .clickable(onClickLabel = "Open $name", role = Role.Button) { onPersonaClick(name) }
                            .readAsOne(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(name, color = TextPrimary, style = MaterialTheme.typography.bodyMedium)
                        Spacer(Modifier.width(8.dp))
                        Text("Lv. $personaLevel", color = TextSecondary, style = MaterialTheme.typography.labelMedium, modifier = Modifier.weight(1f))
                        Text(
                            learnLevelText(learnLevel),
                            color = if (learnLevel < 1) AccentBrass.readable() else TextPrimary,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(16.dp))
                    }
                }
            }

            if (learners.isNotEmpty()) {
                OutlinedButton(
                    onClick = { onFindRoute(skill.name) },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, Hairline)
                ) {
                    Icon(Icons.Default.AutoAwesome, contentDescription = null, tint = AccentBrass, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Find a fusion route", color = TextPrimary)
                }
            }
        }
    }
}

@Composable
private fun DetailCard(content: @Composable ColumnScope.() -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
    }
}

@Composable
private fun InfoRow(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth().readAsOne(), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = TextSecondary, modifier = Modifier.widthIn(max = 160.dp))
        Text(value, style = MaterialTheme.typography.bodyMedium, color = TextPrimary, modifier = Modifier.weight(1f))
    }
}
