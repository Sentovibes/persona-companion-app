package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.FilterList
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.persona.companion.models.*
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.SortOption
import com.persona.companion.utils.ResistanceUtils

/** Filter button for a list's top bar, showing how many filters are on. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FilterButton(activeCount: Int, onClick: () -> Unit) {
    IconButton(onClick = onClick) {
        BadgedBox(badge = {
            if (activeCount > 0) Badge(containerColor = AccentBrass, contentColor = Background) { Text("$activeCount") }
        }) {
            Icon(
                Icons.Default.FilterList,
                contentDescription = if (activeCount > 0) "Filters, $activeCount on" else "Filters",
                tint = if (activeCount > 0) AccentBrass else TextPrimary
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FilterSheetFrame(
    title: String,
    resultLabel: String,
    onReset: () -> Unit,
    onApply: () -> Unit,
    onDismiss: () -> Unit,
    content: @Composable ColumnScope.() -> Unit
) {
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Surface) {
        Column(Modifier.fillMaxWidth()) {
            Text(
                title,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimary,
                modifier = Modifier.padding(horizontal = 16.dp).asHeading()
            )
            Column(
                modifier = Modifier
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp),
                content = content
            )
            HorizontalDivider(color = Hairline)
            Row(
                modifier = Modifier.fillMaxWidth().padding(16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedButton(
                    onClick = onReset,
                    modifier = Modifier.weight(1f).heightIn(min = 48.dp),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, Hairline)
                ) { Text("Reset", color = TextPrimary) }
                Button(
                    onClick = onApply,
                    modifier = Modifier.weight(2f).heightIn(min = 48.dp),
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = AccentBrass, contentColor = Background)
                ) { Text(resultLabel, fontWeight = FontWeight.SemiBold) }
            }
        }
    }
}

@Composable
internal fun FilterSection(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
        content()
    }
}

/** One choice from a set of chips; [selected] null means the first "Any" chip. */
@OptIn(ExperimentalLayoutApi::class, ExperimentalMaterial3Api::class)
@Composable
private fun <T> ChoiceChips(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    FlowRow(
        modifier = Modifier.selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        options.forEach { (value, label) ->
            val isSelected = value == selected
            FilterChip(
                selected = isSelected,
                onClick = { onSelect(value) },
                label = { Text(label) },
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier.heightIn(min = 40.dp),
                colors = FilterChipDefaults.filterChipColors(
                    containerColor = SurfaceCard,
                    labelColor = TextSecondary,
                    selectedContainerColor = AccentBrass.copy(alpha = 0.18f),
                    selectedLabelColor = AccentBrass.readable()
                ),
                border = FilterChipDefaults.filterChipBorder(
                    enabled = true,
                    selected = isSelected,
                    borderColor = Hairline,
                    selectedBorderColor = AccentBrass.copy(alpha = 0.6f)
                )
            )
        }
    }
}

/** Min and max level; empty means no limit. */
@Composable
private fun LevelRange(min: Int?, max: Int?, onChange: (Int?, Int?) -> Unit) {
    var minText by remember { mutableStateOf(min?.toString().orEmpty()) }
    var maxText by remember { mutableStateOf(max?.toString().orEmpty()) }
    fun clean(text: String) = text.filter { it.isDigit() }.take(2)
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
            value = minText,
            onValueChange = { minText = clean(it); onChange(minText.toIntOrNull(), maxText.toIntOrNull()) },
            label = { Text("From") },
            placeholder = { Text("1", color = TextSecondary) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f)
        )
        OutlinedTextField(
            value = maxText,
            onValueChange = { maxText = clean(it); onChange(minText.toIntOrNull(), maxText.toIntOrNull()) },
            label = { Text("To") },
            placeholder = { Text("99", color = TextSecondary) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier.weight(1f)
        )
    }
}

/** Element plus the affinity wanted on it, such as "Fire: Weak". */
@Composable
private fun AffinityChoice(elements: List<String>, element: String?, affinity: AffinityFilter, onChange: (String?, AffinityFilter) -> Unit) {
    ChoiceChips(listOf<Pair<String?, String>>(null to "Any") + elements.map { it to it }, element) { onChange(it, affinity) }
    if (element != null) {
        ChoiceChips(AffinityFilter.entries.map { it to it.label }, affinity) { onChange(element, it) }
    }
}

@Composable
private fun ToggleRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    SwitchRow(label, checked, onChange)
}

private fun showLabel(count: Int, noun: String) = if (count == 1) "Show 1 $noun" else "Show $count ${noun}s"

@Composable
fun PersonaFilterSheet(
    filters: PersonaFilters,
    gameId: String,
    skillElements: List<String>,
    currentSort: SortOption,
    countWith: (PersonaFilters) -> Int,
    onSortBarChange: (SortOption) -> Unit,
    onFiltersChanged: (PersonaFilters) -> Unit,
    onDismiss: () -> Unit
) {
    var current by remember { mutableStateOf(filters) }
    // Arcana, Level and Name belong to the sort bar; stats live only here
    var sort by remember {
        mutableStateOf(
            if (filters.sortOption.ordinal > PersonaSortOption.NAME_ASC.ordinal) filters.sortOption
            else when (currentSort) {
                SortOption.ARCANA -> PersonaSortOption.ARCANA
                SortOption.LEVEL -> PersonaSortOption.LEVEL_ASC
                SortOption.NAME -> PersonaSortOption.NAME_ASC
            }
        )
    }
    val elements = remember(gameId) { ResistanceUtils.getElementNames(gameId) }
    val count = remember(current) { countWith(current) }

    FilterSheetFrame(
        title = "Filter and sort",
        resultLabel = showLabel(count, "Persona"),
        onReset = { current = PersonaFilters(); sort = PersonaSortOption.ARCANA },
        onApply = {
            val isStat = sort.ordinal > PersonaSortOption.NAME_ASC.ordinal
            if (!isStat) {
                onSortBarChange(
                    when (sort) {
                        PersonaSortOption.LEVEL_ASC -> SortOption.LEVEL
                        PersonaSortOption.NAME_ASC -> SortOption.NAME
                        else -> SortOption.ARCANA
                    }
                )
            }
            onFiltersChanged(current.copy(sortOption = if (isStat) sort else PersonaSortOption.LEVEL_ASC))
            onDismiss()
        },
        onDismiss = onDismiss
    ) {
        FilterSection("Sort by") {
            ChoiceChips(PersonaSortOption.entries.map { it to it.label }, sort) { sort = it }
        }
        FilterSection("Level") {
            LevelRange(current.minLevel, current.maxLevel) { min, max -> current = current.copy(minLevel = min, maxLevel = max) }
        }
        FilterSection("Affinity") {
            AffinityChoice(elements, current.affinityElement, current.affinity) { e, a -> current = current.copy(affinityElement = e, affinity = a) }
        }
        if (skillElements.isNotEmpty()) {
            FilterSection("Learns a skill of type") {
                ChoiceChips(listOf<Pair<String?, String>>(null to "Any") + skillElements.map { it to it }, current.skillElement) {
                    current = current.copy(skillElement = it)
                }
            }
        }
        FilterSection("DLC") {
            ChoiceChips(DlcFilter.entries.map { it to it.label }, current.dlc) { current = current.copy(dlc = it) }
        }
        ToggleRow("Favorites only", current.showFavoritesOnly) { current = current.copy(showFavoritesOnly = it) }
    }
}

@Composable
fun EnemyFilterSheet(
    filters: EnemyFilters,
    elements: List<String>,
    showAigis: Boolean,
    countWith: (EnemyFilters) -> Int,
    onFiltersChanged: (EnemyFilters) -> Unit,
    onDismiss: () -> Unit
) {
    var current by remember { mutableStateOf(filters) }
    val count = remember(current) { countWith(current) }

    FilterSheetFrame(
        title = "Filter and sort",
        resultLabel = showLabel(count, "enemy").replace("enemys", "enemies"),
        onReset = { current = EnemyFilters() },
        onApply = { onFiltersChanged(current); onDismiss() },
        onDismiss = onDismiss
    ) {
        FilterSection("Sort by") {
            ChoiceChips(EnemySortOption.entries.map { it to it.label }, current.sortOption) { current = current.copy(sortOption = it) }
        }
        FilterSection("Type") {
            ChoiceChips(EnemyKind.entries.map { it to it.label }, current.kind) { current = current.copy(kind = it) }
        }
        FilterSection("Level") {
            LevelRange(current.minLevel, current.maxLevel) { min, max -> current = current.copy(minLevel = min, maxLevel = max) }
        }
        FilterSection("Affinity") {
            AffinityChoice(elements, current.affinityElement, current.affinity) { e, a -> current = current.copy(affinityElement = e, affinity = a) }
        }
        ToggleRow("Favorites only", current.showFavoritesOnly) { current = current.copy(showFavoritesOnly = it) }
        if (showAigis) {
            ToggleRow("Episode Aigis only", current.episodeAigisOnly) { current = current.copy(episodeAigisOnly = it) }
        }
    }
}

@Composable
fun ItemFilterSheet(
    filter: com.persona.companion.utils.ItemFilter,
    items: List<com.persona.companion.models.Item>,
    onApply: (com.persona.companion.utils.ItemFilter) -> Unit,
    onDismiss: () -> Unit
) {
    var current by remember { mutableStateOf(filter) }
    val categories = remember(items) {
        val order = listOf("Consumable", "Weapon", "Armor", "Accessory", "Skill Card", "Material", "Valuable", "Gift", "Book & Media", "Key Item", "Outfit")
        val present = items.mapNotNull { it.category }.toSet()
        order.filter { it in present } + (present - order.toSet()).sorted()
    }
    val equips = remember(items) { com.persona.companion.utils.ItemFilters.equipChoices(items) }
    val sources = remember(items) { com.persona.companion.utils.ItemFilters.sourceChoices(items) }
    val count = remember(current, items) { com.persona.companion.utils.ItemFilters.apply(items, current).size }

    FilterSheetFrame(
        title = "Filter and sort",
        resultLabel = if (count == 1) "Show 1 item" else "Show $count items",
        onReset = { current = com.persona.companion.utils.ItemFilter() },
        onApply = { onApply(current); onDismiss() },
        onDismiss = onDismiss
    ) {
        FilterSection("Sort by") {
            ChoiceChips(com.persona.companion.utils.ItemSort.entries.map { it to it.label }, current.sort) { current = current.copy(sort = it) }
        }
        FilterSection("Category") {
            ChoiceChips(listOf<Pair<String?, String>>(null to "All") + categories.map { it to it }, current.category) { current = current.copy(category = it) }
        }
        if (equips.isNotEmpty()) {
            FilterSection("Equippable by") {
                ChoiceChips(listOf<Pair<String?, String>>(null to "Anyone") + equips.map { it to it }, current.equip) { current = current.copy(equip = it) }
            }
        }
        FilterSection("How to get it") {
            ChoiceChips(listOf<Pair<String?, String>>(null to "Any") + sources.map { (k, label) -> k to label }, current.source) { current = current.copy(source = it) }
        }
    }
}
