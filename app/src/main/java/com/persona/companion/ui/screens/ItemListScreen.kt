package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.data.SeriesData
import com.persona.companion.models.Item
import com.persona.companion.models.Skill
import com.persona.companion.ui.components.announceChanges
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.dpadStop
import com.persona.companion.ui.components.elementIconRes
import com.persona.companion.ui.components.elementIconTint
import com.persona.companion.ui.components.readAsOne
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.ItemViewModel
import com.persona.companion.utils.MaterialUse
import com.persona.companion.utils.ShopEntry
import com.persona.companion.utils.ShopGuide
import com.persona.companion.utils.Shops

/** Order of the category groups. Categories not listed here follow, sorted by name. */
private val CATEGORY_ORDER = listOf(
    "Consumable", "Weapon", "Armor", "Accessory", "Skill Card", "Material",
    "Valuable", "Gift", "Book & Media", "Key Item", "Outfit"
)

private const val OTHER_CATEGORY = "Other"

private fun categoryOf(item: Item): String = item.category?.takeIf { it.isNotBlank() } ?: OTHER_CATEGORY

private fun categoryRank(category: String): Int =
    CATEGORY_ORDER.indexOf(category).let { if (it < 0) CATEGORY_ORDER.size else it }

/** The first price when an item lists several ("¥800 / ¥1,200"). Empty when there is none. */
private fun shortPrice(item: Item): String {
    val price = item.price?.trim().orEmpty()
    if (price.isEmpty() || price == "0" || price == "-") return ""
    return price.substringBefore(" / ").trim()
}

private fun summaryOf(item: Item): String =
    item.effect?.takeIf { it.isNotBlank() } ?: item.description.orEmpty()

private fun matches(item: Item, query: String): Boolean =
    com.persona.companion.utils.SearchText.matches(query, item.name, item.category, item.effect, item.description, item.location)

private fun locationLines(item: Item): List<String> =
    item.location.orEmpty().split('\n').map { it.trim() }.filter { it.isNotEmpty() }

/** "Black Signature x6 (Dropped by Green Sigil)" for every material a shop entry asks for. */
private fun needsText(entry: ShopEntry): String =
    entry.needs.joinToString(", ") { need ->
        val base = "${need.name} x${need.count}"
        if (need.from.isNotBlank()) "$base (${need.from})" else base
    }

/** The skill a Skill Card teaches: by the card's name, or by "Teaches Agi (Fire)." in its effect. */
private fun skillForCard(item: Item, skills: Map<String, Skill>): Skill? {
    skills[item.name.trim().lowercase()]?.let { return it }
    val effect = item.effect?.takeIf { it.isNotBlank() } ?: item.description.orEmpty()
    if (!effect.startsWith("Teaches ")) return null
    val taught = effect.removePrefix("Teaches ").substringBefore(" (").substringBefore(".").trim()
    return skills[taught.lowercase()]
}

private fun accuracyText(accuracy: String): String =
    if (accuracy.isNotEmpty() && accuracy.all { it.isDigit() }) "$accuracy%" else accuracy

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ItemListScreen(
    seriesId: String,
    gameId: String,
    /** Opens with this item searched for and shown. */
    initialSearch: String? = null,
    onBack: () -> Unit
) {
    val game = remember(seriesId, gameId) { SeriesData.findGame(seriesId, gameId) }

    if (game == null) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Game data not found", color = TextSecondary)
        }
        return
    }

    val viewModel: ItemViewModel = viewModel()
    val loadedItems by viewModel.items.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val skillsByName by viewModel.skillsByName.collectAsState()

    var searchQuery by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initialSearch.orEmpty()) }
    var opened by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initialSearch == null) }
    var showShops by remember(gameId) { mutableStateOf(false) }
    var openItem by remember { mutableStateOf<Item?>(null) }
    var filter by remember(gameId) { mutableStateOf(com.persona.companion.utils.ItemFilter()) }
    var showFilters by remember { mutableStateOf(false) }
    LaunchedEffect(loadedItems) {
        if (!opened) loadedItems.firstOrNull { it.name == initialSearch }?.let { openItem = it; opened = true }
    }
    val hasShops = remember(gameId) { Shops.hasGuide(gameId) }

    LaunchedEffect(gameId, game.itemPath, game.aigisItemPath) {
        viewModel.loadItems(gameId, game.itemPath, game.aigisItemPath)
    }
    LaunchedEffect(game.skillPath) {
        viewModel.loadSkills(game.skillPath)
    }

    // Episode Aigis has its own antique shop trades; the main story never shows them
    val aigis = gameId == "p3r" && com.persona.companion.data.EpisodeMode.isAigis
    val allItems = loadedItems
    val items = remember(allItems, aigis) { Shops.forStory(allItems, aigis) }
    val groups = remember(items, searchQuery, filter) {
        // The filter decides the order inside each category
        com.persona.companion.utils.ItemFilters.apply(items.filter { matches(it, searchQuery) }, filter)
            .groupBy { categoryOf(it) }
            .toSortedMap(compareBy<String> { categoryRank(it) }.thenBy { it })
    }

    val guides = remember(items, gameId, showShops, aigis) {
        if (hasShops && showShops) {
            val guide = Shops.guide(gameId, if (aigis) items.filter { it.episodeAigis == true } else items)
            if (aigis) guide.map { it.copy(note = Shops.AIGIS_NOTE + " " + it.note) } else guide
        } else emptyList()
    }
    val shownGuides = remember(guides, searchQuery) {
        if (searchQuery.isBlank()) guides else guides.mapNotNull { guide ->
            val kept = guide.groups.mapNotNull { group ->
                val entries = group.entries.filter { matches(it.item, searchQuery) }
                if (entries.isEmpty()) null else group.copy(entries = entries)
            }
            if (kept.isEmpty()) null else guide.copy(groups = kept)
        }
    }
    val uses = remember(items, gameId) {
        if (hasShops) Shops.uses(gameId, items) else emptyMap()
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = { Text("Items, ${game.title}", color = TextPrimary, modifier = Modifier.asHeading()) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Default.ArrowBack, "Back", tint = TextPrimary)
                    }
                },
                actions = {
                    if (!showShops) com.persona.companion.ui.components.FilterButton(filter.activeCount) { showFilters = true }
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
            com.persona.companion.ui.components.EpisodeSwitch(gameId, AccentBrass)
            if (hasShops) {
                ModeSwitch(showShops = showShops, onChange = { showShops = it })
            }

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

            val empty = if (showShops && hasShops) shownGuides.isEmpty() else groups.isEmpty()
            when {
                isLoading -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentBrass)
                }
                empty -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No items found", color = TextSecondary, modifier = Modifier.announceChanges())
                }
                else -> LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (showShops && hasShops) {
                        shopItems(shownGuides) { openItem = it }
                    } else {
                        groups.forEach { (category, list) ->
                            item(key = "header_$category") { GroupHeading(category) }
                            itemsIndexed(items = list, key = { index, item -> "item_${category}_${index}_${item.name}" }) { _, item ->
                                ItemRow(item) { openItem = item }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showFilters) {
        com.persona.companion.ui.components.ItemFilterSheet(
            filter = filter,
            items = items,
            onApply = { filter = it },
            onDismiss = { showFilters = false }
        )
    }

    openItem?.let { item ->
        ItemDetailSheet(
            item = item,
            uses = uses[item.name].orEmpty(),
            skill = if (categoryOf(item) == "Skill Card") skillForCard(item, skillsByName) else null,
            viewModel = viewModel,
            personaPath = game.dataPath,
            onDismiss = { openItem = null },
            onOpenItem = { name -> items.firstOrNull { it.name == name }?.let { openItem = it } }
        )
    }
}

private fun LazyListScope.shopItems(guides: List<ShopGuide>, onOpen: (Item) -> Unit) {
    guides.forEach { guide ->
        item(key = "shop_${guide.shop}") {
            Column(modifier = Modifier.fillMaxWidth().padding(top = 16.dp)) {
                Text(
                    guide.title,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = TextPrimary,
                    modifier = Modifier.asHeading()
                )
                if (guide.note.isNotBlank()) {
                    Text(guide.note, style = MaterialTheme.typography.bodySmall, color = TextSecondary)
                }
            }
        }
        guide.groups.forEach { group ->
            item(key = "shop_${guide.shop}_group_${group.title}") { GroupHeading(group.title) }
            itemsIndexed(
                items = group.entries,
                key = { index, entry -> "shop_${guide.shop}_${group.title}_${index}_${entry.item.name}" }
            ) { _, entry ->
                ShopRow(entry) { onOpen(entry.item) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ModeSwitch(showShops: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 16.dp, end = 16.dp, top = 8.dp)
            .selectableGroup(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        listOf("All items" to false, "Shops" to true).forEach { (label, value) ->
            val selected = showShops == value
            Surface(
                selected = selected,
                onClick = { onChange(value) },
                modifier = Modifier
                    .weight(1f)
                    .semantics { role = Role.Tab },
                shape = RoundedCornerShape(8.dp),
                color = if (selected) SurfaceRaised else SurfaceCard,
                border = BorderStroke(1.dp, if (selected) AccentBrass else HairlineSoft)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        label,
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                        color = if (selected) TextPrimary else TextSecondary
                    )
                }
            }
        }
    }
}

@Composable
private fun GroupHeading(title: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 16.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleSmall,
            fontWeight = FontWeight.SemiBold,
            color = TextPrimary,
            modifier = Modifier.asHeading()
        )
        HorizontalDivider(modifier = Modifier.weight(1f), color = Hairline, thickness = 1.dp)
    }
}

@Composable
private fun RowCard(label: String, onClick: () -> Unit, content: @Composable RowScope.() -> Unit) {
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
                .clickable(onClickLabel = "Open $label", role = Role.Button, onClick = onClick)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            content = content
        )
    }
}

@Composable
private fun PriceText(item: Item) {
    val price = shortPrice(item)
    if (price.isNotEmpty()) {
        Text(price, style = MaterialTheme.typography.labelMedium, color = TextSecondary)
    }
}

@Composable
private fun ItemRow(item: Item, onClick: () -> Unit) {
    RowCard(item.name, onClick) {
        Column(modifier = Modifier.weight(1f)) {
            Text(item.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary)
            val summary = summaryOf(item)
            if (summary.isNotBlank()) {
                Text(
                    summary,
                    style = MaterialTheme.typography.bodySmall,
                    color = TextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        PriceText(item)
        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(20.dp))
    }
}

@Composable
private fun ShopRow(entry: ShopEntry, onClick: () -> Unit) {
    val item = entry.item
    RowCard(item.name, onClick) {
        Column(modifier = Modifier.weight(1f)) {
            Text(item.name, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary)
            val meta = listOf(categoryOf(item), entry.note).filter { it.isNotBlank() }.joinToString(", ")
            Text(meta, style = MaterialTheme.typography.bodySmall, color = TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (entry.needs.isNotEmpty()) {
                Text(needsText(entry), style = MaterialTheme.typography.bodySmall, color = TextPrimary)
            }
        }
        PriceText(item)
        Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(20.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ItemDetailSheet(
    item: Item,
    uses: List<MaterialUse>,
    skill: Skill?,
    viewModel: ItemViewModel,
    personaPath: String?,
    onDismiss: () -> Unit,
    onOpenItem: (String) -> Unit
) {
    val sources = remember(item.name, personaPath) {
        viewModel.getItemSources(personaPath, item.name).map { it.name }.distinct().sorted()
    }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Surface) {
        key(item.name, item.category) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(start = 16.dp, end = 16.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Column {
                    Text(item.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
                    Text(categoryOf(item), style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                }

                val effect = item.effect?.trim().orEmpty()
                val description = item.description?.trim().orEmpty()
                val attack = item.attack?.trim().orEmpty()
                val accuracy = item.accuracy?.trim().orEmpty()
                val price = item.price?.trim().orEmpty().takeIf { it.isNotEmpty() && it != "0" && it != "-" }
                val sell = item.sellPrice?.trim().orEmpty().takeIf { it.isNotEmpty() && it != "0" && it != "-" }
                if (effect.isNotEmpty() || description.isNotEmpty() || attack.isNotEmpty() || accuracy.isNotEmpty() || price != null || sell != null) {
                    ItemDetailCard {
                        if (effect.isNotEmpty()) ItemInfoLine("Effect", effect)
                        if (description.isNotEmpty() && description != effect) ItemInfoLine("Description", description)
                        if (attack.isNotEmpty()) ItemInfoLine("Attack", attack)
                        if (accuracy.isNotEmpty()) ItemInfoLine("Accuracy", accuracyText(accuracy))
                        price?.let { ItemInfoLine("Price", it) }
                        sell?.let { ItemInfoLine("Sell price", it) }
                    }
                }

                if (skill != null) {
                    ItemDetailCard {
                        SheetTitle("Skill")
                        Row(
                            modifier = Modifier.readAsOne(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            elementIconRes(skill.element)?.let {
                                Icon(painterResource(id = it), contentDescription = null, tint = elementIconTint(skill.element), modifier = Modifier.size(16.dp))
                            }
                            Text(skill.name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold, color = TextPrimary)
                            Text(skill.element, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                        }
                        if (skill.effect.isNotBlank()) ItemInfoLine("Effect", skill.effect)
                        if (skill.cost > 0 && skill.costType.isNotBlank()) ItemInfoLine("Cost", "${skill.cost} ${skill.costType}")
                        if (skill.power > 0) ItemInfoLine("Power", skill.power.toString())
                    }
                }

                val lines = locationLines(item)
                if (lines.isNotEmpty()) {
                    ItemDetailCard {
                        SheetTitle("How to get it")
                        lines.forEach { line ->
                            Text(line, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                        }
                    }
                }

                if (uses.isNotEmpty()) {
                    ItemDetailCard(stop = false) {
                        SheetTitle("Trade it for")
                        uses.forEach { use ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .clickable(onClickLabel = "Open ${use.item}", role = Role.Button) { onOpenItem(use.item) }
                                    .readAsOne(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "${use.shop}: ${use.count} for ${use.item}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextPrimary,
                                    modifier = Modifier.weight(1f)
                                )
                                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }

                if (sources.isNotEmpty()) {
                    ItemDetailCard {
                        SheetTitle("Persona itemization")
                        sources.forEach { name ->
                            Text(name, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SheetTitle(text: String) {
    Text(text, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.SemiBold, color = TextPrimary, modifier = Modifier.asHeading())
}

/** A card in the detail sheet. [stop] lets a TV remote land on a card that has nothing to press. */
@Composable
private fun ItemDetailCard(stop: Boolean = true, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth().dpadStop(stop),
        shape = RoundedCornerShape(12.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, HairlineSoft)
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp), content = content)
    }
}

@Composable
private fun ItemInfoLine(label: String, value: String) {
    Row(modifier = Modifier.fillMaxWidth().readAsOne(), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = TextSecondary, modifier = Modifier.widthIn(max = 160.dp))
        Text(value, style = MaterialTheme.typography.bodyMedium, color = TextPrimary, modifier = Modifier.weight(1f))
    }
}
