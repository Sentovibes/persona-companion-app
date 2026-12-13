package com.persona.companion.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.MilitaryTech
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.SeriesData
import com.persona.companion.models.BossGuideItem
import com.persona.companion.ui.components.AffinityTextChips
import com.persona.companion.ui.components.asHeading
import com.persona.companion.ui.components.dpadStop
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BossDetailScreen(
    seriesId: String,
    gameId: String,
    bossName: String,
    onBack: () -> Unit,
    onPersonaClick: (String) -> Unit = {}
) {
    val context = LocalContext.current
    val series = remember(seriesId) { SeriesData.findSeries(seriesId) }
    val accentColor = series?.color ?: Persona3Blue

    val boss = remember(gameId, bossName) {
        JsonLoader.loadBossGuides(context, "data/guides/boss_guides.json")
            .find { it.gameId.equals(gameId, ignoreCase = true) }
            ?.bosses
            ?.find { it.name.equals(bossName, ignoreCase = true) }
    }

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = bossName,
                        color = TextPrimary,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.asHeading()
                    )
                },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = TextPrimary)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Surface)
            )
        }
    ) { padding ->
        if (boss == null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("Boss guide not found", color = TextSecondary, fontSize = 16.sp)
            }
        } else {
            val scrollState = rememberScrollState()
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .background(Background)
                    .verticalScroll(scrollState)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Main Header Info Card
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    modifier = Modifier.fillMaxWidth().dpadStop()
                    ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = boss.name,
                                color = TextPrimary,
                                fontSize = 22.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.weight(1f)
                            )
                            if (boss.level > 0) {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = TagAlmighty.copy(alpha = 0.15f)
                                ) {
                                    Text(
                                        text = "Lv ${boss.level}",
                                        color = TagAlmighty.readable(),
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(8.dp))

                        Text(
                            text = "Location: ${boss.location}",
                            color = TextSecondary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                // Weaknesses and Resistances Section
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Card(
                        modifier = Modifier.weight(1f).dpadStop(),
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceCard)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Info, contentDescription = null, tint = TagIce, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "Weaknesses",
                                    color = TextSecondary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.asHeading()
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            AffinityTextChips(
                                rawText = boss.weaknesses,
                                isWeakness = true
                            )
                        }
                    }

                    Card(
                        modifier = Modifier.weight(1f).dpadStop(),
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceCard)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Shield, contentDescription = null, tint = TagFire, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "Resistances",
                                    color = TextSecondary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.asHeading()
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            AffinityTextChips(
                                rawText = boss.resistances,
                                isWeakness = false
                            )
                        }
                    }
                }

                com.persona.companion.ui.components.BossTeamPlanner(
                    seriesId = seriesId,
                    gameId = gameId,
                    boss = boss,
                    accentColor = accentColor,
                    onPersonaClick = onPersonaClick
                )

                // Recommended Party Card
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    modifier = Modifier.fillMaxWidth().dpadStop()
                    ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.MilitaryTech, contentDescription = null, tint = accentColor, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Recommended Party Setup",
                                color = TextPrimary,
                                fontSize = 16.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.asHeading()
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        HorizontalDivider(color = Divider, thickness = 1.dp)
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = boss.party,
                            color = TextSecondary,
                            fontSize = 14.sp,
                            lineHeight = 20.sp
                        )
                    }
                }

                // Strategy Card (The Article Content)
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    modifier = Modifier.fillMaxWidth().dpadStop()
                    ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = "Walkthrough & Fight Strategy",
                            color = TextPrimary,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.asHeading()
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        HorizontalDivider(color = Divider, thickness = 1.dp)
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = boss.strategy,
                            color = TextSecondary,
                            fontSize = 14.sp,
                            lineHeight = 22.sp
                        )
                    }
                }

                // Build Preparation Card
                Card(
                    shape = RoundedCornerShape(12.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                    modifier = Modifier.fillMaxWidth().dpadStop()
                    ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = "Build & Equipment Prep",
                            color = accentColor.readable(),
                            fontSize = 16.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.asHeading()
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        HorizontalDivider(color = Divider, thickness = 1.dp)
                        Spacer(modifier = Modifier.height(12.dp))
                        val prep = boss.prep
                        val sections = prep?.sections().orEmpty()
                        if (prep?.recommendedLevel != null) {
                            Text(
                                text = "Aim for level ${prep.recommendedLevel}" +
                                    if (boss.level > 0) " (boss is level ${boss.level})" else "",
                                color = TextPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                        }
                        if (sections.isEmpty()) {
                            Text(
                                text = boss.buildPrep,
                                color = TextSecondary,
                                fontSize = 14.sp,
                                lineHeight = 22.sp
                            )
                        }
                        sections.forEachIndexed { i, (title, items) ->
                            if (i > 0) Spacer(modifier = Modifier.height(12.dp))
                            Text(
                                text = title,
                                color = accentColor.readable(),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.asHeading()
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            items.forEach { item ->
                                Row(modifier = Modifier.padding(vertical = 2.dp)) {
                                    Text("•", color = accentColor.readable(), fontSize = 14.sp, modifier = Modifier.padding(end = 8.dp))
                                    Text(item, color = TextSecondary, fontSize = 14.sp, lineHeight = 21.sp)
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(24.dp))
            }
        }
    }
}
