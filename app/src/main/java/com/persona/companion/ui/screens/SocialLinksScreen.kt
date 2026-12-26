package com.persona.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.PushPin
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.ui.draw.alpha
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.persona.companion.models.SocialLink
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadEnter
import com.persona.companion.ui.components.expandable
import com.persona.companion.ui.components.isLargeText
import com.persona.companion.ui.theme.*
import com.persona.companion.ui.viewmodels.SocialLinkViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SocialLinksScreen(
    gameId: String,
    gameName: String,
    onBack: () -> Unit,
    onSocialLinkClick: (String) -> Unit
) {
    val viewModel: SocialLinkViewModel = viewModel()
    val socialLinksData by viewModel.socialLinksData.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val error by viewModel.error.collectAsState()
    val context = LocalContext.current

    var searchQuery by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf("") }

    val themeColor = when {
        gameId.startsWith("p5") -> Persona5Red
        gameId.startsWith("p4") -> Persona4Yellow
        else -> Persona3Blue
    }

    val isP5 = gameId.startsWith("p5")
    val titlePrefix = if (isP5) "Confidants" else "Social Links"

    // Re-load when gameId changes OR when protagonist preference changes (for P3P)
    val userPrefs = remember { com.persona.companion.data.UserPreferences(context) }
    val spoilerGuard = com.persona.companion.ui.components.rememberSpoilerGuard()
    val pinnedLinks by userPrefs.pinnedSocialLinksFlow.collectAsState(initial = userPrefs.getPinnedSocialLinks())
    val maxedLinks by userPrefs.maxedSocialLinksFlow.collectAsState(initial = userPrefs.getMaxedSocialLinks())
    val socialLinkRanks by userPrefs.socialLinkRanksFlow.collectAsState(initial = userPrefs.getSocialLinkRanks())
    val statCheck = com.persona.companion.ui.components.rememberStatCheck(gameId)
    val revealedSpoilers = remember { mutableStateMapOf<String, Boolean>() }
    val saveReveal = com.persona.companion.ui.components.rememberSpoilerRevealer()

    val protagonist = if (gameId == "p3p") {
        remember { userPrefs.getP3PProtagonist().name }
    } else {
        ""
    }

    LaunchedEffect(gameId, protagonist) {
        viewModel.loadSocialLinks(gameId)
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = titlePrefix,
                            color = TextPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 18.sp,
                            modifier = Modifier.asHeading()
                        )
                        Text(
                            text = gameName,
                            color = TextSecondary,
                            fontSize = 12.sp
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = TextPrimary)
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
                placeholder = {
                    Text(
                        "Search",
                        color = TextSecondary,
                        fontSize = 14.sp
                    )
                },
                leadingIcon = {
                    Icon(Icons.Default.Search, contentDescription = null, tint = TextSecondary)
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(Icons.Default.Clear, contentDescription = "Clear search", tint = TextSecondary)
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = SurfaceCard,
                    unfocusedContainerColor = SurfaceCard,
                    focusedBorderColor = themeColor,
                    unfocusedBorderColor = HairlineStrong,
                    focusedTextColor = TextPrimary,
                    unfocusedTextColor = TextPrimary
                )
            )

            Box(modifier = Modifier.fillMaxSize()) {
                when {
                    isLoading -> {
                        CircularProgressIndicator(
                            modifier = Modifier.align(Alignment.Center),
                            color = themeColor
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
                    socialLinksData != null -> {
                        val allLinks = socialLinksData!!.socialLinks
                        val filteredLinks = remember(allLinks, searchQuery) {
                            if (searchQuery.isBlank()) {
                                allLinks
                            } else {
                                val q = com.persona.companion.utils.SearchText.Query(searchQuery)
                                allLinks.filter { link -> q.finds(link.arcana, link.characterName, link.details?.location) }
                            }
                        }

                        if (filteredLinks.isEmpty()) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "No matching ${if (isP5) "confidants" else "social links"} found",
                                    color = TextSecondary,
                                    fontSize = 14.sp
                                )
                            }
                        } else {
                            SocialLinksList(
                                gameId = gameId,
                                isP5 = isP5,
                                socialLinks = filteredLinks,
                                themeColor = themeColor,
                                spoilerGuard = spoilerGuard,
                                searchActive = searchQuery.isNotBlank(),
                                pinnedLinks = pinnedLinks,
                                maxedLinks = maxedLinks,
                                socialLinkRanks = socialLinkRanks,
                                statCheck = statCheck,
                                getPrefKey = { arcana -> userPrefs.getSocialLinkKey(gameId, arcana) },
                                onTogglePin = { arcana ->
                                    userPrefs.togglePinSocialLink(userPrefs.getSocialLinkKey(gameId, arcana))
                                },
                                onToggleMax = { arcana ->
                                    userPrefs.toggleMaxedSocialLink(userPrefs.getSocialLinkKey(gameId, arcana))
                                },
                                revealedSpoilers = revealedSpoilers,
                                onReveal = { arcana -> revealedSpoilers[arcana] = true; saveReveal(com.persona.companion.utils.SpoilerGuard.linkKey(gameId, arcana)) },
                                onSocialLinkClick = onSocialLinkClick
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SocialLinksList(
    gameId: String,
    isP5: Boolean,
    socialLinks: List<SocialLink>,
    themeColor: Color,
    spoilerGuard: com.persona.companion.utils.SpoilerGuard,
    searchActive: Boolean,
    pinnedLinks: Set<String>,
    maxedLinks: Set<String>,
    socialLinkRanks: Map<String, Int>,
    statCheck: com.persona.companion.utils.StatCheck,
    getPrefKey: (String) -> String,
    onTogglePin: (String) -> Unit,
    onToggleMax: (String) -> Unit,
    revealedSpoilers: Map<String, Boolean>,
    onReveal: (String) -> Unit,
    onSocialLinkClick: (String) -> Unit
) {
    var showMaxedSection by remember { mutableStateOf(true) }

    val pinnedList = remember(socialLinks, pinnedLinks, gameId) {
        socialLinks.filter { pinnedLinks.contains(getPrefKey(it.arcana)) }
    }
    val maxedList = remember(socialLinks, pinnedLinks, maxedLinks, gameId) {
        socialLinks.filter {
            val key = getPrefKey(it.arcana)
            !pinnedLinks.contains(key) && maxedLinks.contains(key)
        }
    }
    val activeList = remember(socialLinks, pinnedLinks, maxedLinks, gameId) {
        socialLinks.filter {
            val key = getPrefKey(it.arcana)
            !pinnedLinks.contains(key) && !maxedLinks.contains(key)
        }
    }

    val hasGroups = pinnedList.isNotEmpty() || maxedList.isNotEmpty()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!searchActive) item(key = "your_stats") { com.persona.companion.ui.components.YourStatsCard(gameId, statCheck) }

        if (pinnedList.isNotEmpty()) {
            item(key = "header_pinned") {
                SocialLinkSectionHeader(
                    title = "Pinned",
                    count = pinnedList.size,
                    accentColor = AccentBrass
                )
            }
            items(pinnedList, key = { "pinned_${it.arcana}" }) { socialLink ->
                val prefKey = getPrefKey(socialLink.arcana)
                val isRevealed = revealedSpoilers[socialLink.arcana] == true
                val isConcealed = !isRevealed && spoilerGuard.hidesLink(gameId, socialLink.arcana, socialLink.characterName)

                SocialLinkCard(
                    gameId = gameId,
                    socialLink = socialLink,
                    themeColor = themeColor,
                    isPinned = true,
                    isMaxed = maxedLinks.contains(prefKey),
                    currentRank = if (maxedLinks.contains(prefKey)) 10 else (socialLinkRanks[prefKey] ?: 0),
                    statNeed = if (maxedLinks.contains(prefKey)) null else statCheck.describe(statCheck.nextUnmet(socialLink.arcana, socialLinkRanks[prefKey] ?: 0)),
                    isConcealed = isConcealed,
                    onTogglePin = { onTogglePin(socialLink.arcana) },
                    onToggleMax = { onToggleMax(socialLink.arcana) },
                    onReveal = { onReveal(socialLink.arcana) },
                    onClick = { onSocialLinkClick(socialLink.arcana) }
                )
            }
        }

        if (activeList.isNotEmpty()) {
            if (hasGroups) {
                item(key = "header_active") {
                    SocialLinkSectionHeader(
                        title = if (isP5) "Confidants" else "Social links",
                        count = activeList.size,
                        accentColor = themeColor
                    )
                }
            }
            items(activeList, key = { "active_${it.arcana}" }) { socialLink ->
                val isRevealed = revealedSpoilers[socialLink.arcana] == true
                val isConcealed = !isRevealed && spoilerGuard.hidesLink(gameId, socialLink.arcana, socialLink.characterName)

                val prefKey = getPrefKey(socialLink.arcana)
                SocialLinkCard(
                    gameId = gameId,
                    socialLink = socialLink,
                    themeColor = themeColor,
                    isPinned = false,
                    isMaxed = false,
                    currentRank = socialLinkRanks[prefKey] ?: 0,
                    statNeed = statCheck.describe(statCheck.nextUnmet(socialLink.arcana, socialLinkRanks[prefKey] ?: 0)),
                    isConcealed = isConcealed,
                    onTogglePin = { onTogglePin(socialLink.arcana) },
                    onToggleMax = { onToggleMax(socialLink.arcana) },
                    onReveal = { onReveal(socialLink.arcana) },
                    onClick = { onSocialLinkClick(socialLink.arcana) }
                )
            }
        }

        if (maxedList.isNotEmpty()) {
            item(key = "header_maxed") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .heightIn(min = 48.dp)
                        .expandable(showMaxedSection || searchActive) { showMaxedSection = !showMaxedSection }
                        .padding(top = 8.dp, bottom = 2.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Maxed (${maxedList.size})",
                            style = MaterialTheme.typography.labelLarge,
                            color = AccentGreen.readable(),
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                    Icon(
                        imageVector = if (showMaxedSection || searchActive) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = null,
                        tint = TextSecondary,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
            if (showMaxedSection || searchActive) {
                items(maxedList, key = { "maxed_${it.arcana}" }) { socialLink ->
                    val isRevealed = revealedSpoilers[socialLink.arcana] == true
                    val isConcealed = !isRevealed && spoilerGuard.hidesLink(gameId, socialLink.arcana, socialLink.characterName)

                    SocialLinkCard(
                        gameId = gameId,
                        socialLink = socialLink,
                        themeColor = themeColor,
                        isPinned = false,
                        isMaxed = true,
                        isConcealed = isConcealed,
                        onTogglePin = { onTogglePin(socialLink.arcana) },
                        onToggleMax = { onToggleMax(socialLink.arcana) },
                        onReveal = { onReveal(socialLink.arcana) },
                        onClick = { onSocialLinkClick(socialLink.arcana) }
                    )
                }
            }
        }
    }
}

@Composable
private fun SocialLinkSectionHeader(
    title: String,
    count: Int,
    accentColor: Color
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 8.dp, bottom = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(
            text = "$title ($count)",
            style = MaterialTheme.typography.labelLarge,
            color = accentColor.readable(),
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.asHeading()
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SocialLinkCard(
    gameId: String,
    socialLink: SocialLink,
    themeColor: Color,
    isPinned: Boolean = false,
    isMaxed: Boolean = false,
    currentRank: Int = 0,
    statNeed: String? = null,
    isConcealed: Boolean = false,
    onTogglePin: () -> Unit = {},
    onToggleMax: () -> Unit = {},
    onReveal: () -> Unit = {},
    onClick: () -> Unit
) {
    val charName = socialLink.characterName
    val hasCharName = !charName.isNullOrBlank()
    val shownName = if (hasCharName) charName!! else socialLink.arcana

    if (isConcealed) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClickLabel = "Reveal spoiler", role = Role.Button, onClick = onReveal),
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
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Concealed Confidant (Spoiler)",
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFFE57373).readable(),
                            fontSize = 15.sp
                        )
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(Color(0xFFE57373).copy(alpha = 0.15f))
                                .border(1.dp, Color(0xFFE57373).copy(alpha = 0.35f), RoundedCornerShape(6.dp))
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = "Spoiler",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFFE57373).readable()
                            )
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Plot-critical confidant hidden, tap to reveal",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextDisabled,
                        fontSize = 12.sp
                    )
                }

                TextButton(onClick = onReveal) {
                    Text("Reveal", color = Color(0xFFE57373).readable(), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        return
    }

    val borderColor = when {
        isPinned -> AccentBrass.copy(alpha = 0.5f)
        isMaxed -> AccentGreen.copy(alpha = 0.25f)
        else -> HairlineSoft
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .alpha(if (isMaxed && !isPinned) 0.82f else 1f)
            .dpadEnter()
            .clickable(role = Role.Button, onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        shape = RoundedCornerShape(8.dp),
        border = androidx.compose.foundation.BorderStroke(1.dp, borderColor)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 12.dp, top = 12.dp, bottom = 12.dp, end = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            com.persona.companion.ui.components.LinkAvatar(gameId, charName)
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = shownName,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimary,
                        fontSize = 16.sp
                    )

                    if (hasCharName) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterVertically)
                                .clip(RoundedCornerShape(6.dp))
                                .background(themeColor.copy(alpha = 0.15f))
                                .border(1.dp, themeColor.copy(alpha = 0.35f), RoundedCornerShape(6.dp))
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = socialLink.arcana,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = themeColor.readable()
                            )
                        }
                    }

                    if (isMaxed) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterVertically)
                                .clip(RoundedCornerShape(6.dp))
                                .background(AccentGreen.copy(alpha = 0.15f))
                                .border(1.dp, AccentGreen.copy(alpha = 0.4f), RoundedCornerShape(6.dp))
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = "Max",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = AccentGreen.readable()
                            )
                        }
                    } else if (currentRank in 1..9) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterVertically)
                                .clip(RoundedCornerShape(6.dp))
                                .background(SurfaceRaised)
                                .border(1.dp, Hairline, RoundedCornerShape(6.dp))
                                .padding(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = "Rank $currentRank/10",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TextSecondary
                            )
                        }
                    }
                }

                val subtitleText = socialLink.details?.location ?: socialLink.details?.schedule
                if (!subtitleText.isNullOrBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        if (socialLink.details?.location != null) {
                            Icon(
                                imageVector = Icons.Default.LocationOn,
                                contentDescription = null,
                                tint = TextDisabled,
                                modifier = Modifier.size(13.dp)
                            )
                        }
                        Text(
                            text = subtitleText,
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary,
                            fontSize = 12.sp,
                            maxLines = if (isLargeText()) 3 else 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (statNeed != null) {
                    Spacer(Modifier.height(4.dp))
                    Text(statNeed, color = AccentBrass, fontSize = 12.sp, lineHeight = 16.sp)
                }
            }

            // Pin, Max, and Chevron controls
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(0.dp)
            ) {
                IconToggleButton(
                    checked = isPinned,
                    onCheckedChange = { onTogglePin() },
                    modifier = Modifier.minimumInteractiveComponentSize().size(36.dp)
                ) {
                    Icon(
                        imageVector = if (isPinned) Icons.Filled.PushPin else Icons.Outlined.PushPin,
                        contentDescription = "$shownName pinned",
                        tint = if (isPinned) AccentBrass else TextDisabled,
                        modifier = Modifier.size(18.dp)
                    )
                }

                IconToggleButton(
                    checked = isMaxed,
                    onCheckedChange = { onToggleMax() },
                    modifier = Modifier.minimumInteractiveComponentSize().size(36.dp)
                ) {
                    Icon(
                        imageVector = if (isMaxed) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
                        contentDescription = "$shownName maxed",
                        tint = if (isMaxed) AccentGreen else TextDisabled,
                        modifier = Modifier.size(18.dp)
                    )
                }

                Icon(
                    imageVector = Icons.Default.ChevronRight,
                    contentDescription = null,
                    tint = TextSecondary.copy(alpha = 0.5f),
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}