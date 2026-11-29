package com.persona.companion.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.MenuBook
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.School
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.WbSunny
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.data.SeriesData
import com.persona.companion.data.UserPreferences
import com.persona.companion.models.DayGuideDay
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.JsonLoader

private data class DayCategoryStyle(val label: String, val color: Color, val icon: ImageVector)

private fun categoryStyle(category: String, accent: Color): DayCategoryStyle =
    when (category.lowercase()) {
        "deadline" -> DayCategoryStyle("Deadline", AccentRed, Icons.Default.Warning)
        "exam"     -> DayCategoryStyle("Exams", TagElec, Icons.Default.School)
        "unlock"   -> DayCategoryStyle("Unlock", AccentGreen, Icons.Default.LockOpen)
        "event"    -> DayCategoryStyle("Event", TagPsychic, Icons.Default.CalendarMonth)
        "tip"      -> DayCategoryStyle("Tip", AccentBrass, Icons.Default.Lightbulb)
        "free"     -> DayCategoryStyle("Free Day", TagPhys, Icons.Default.WbSunny)
        else       -> DayCategoryStyle("Story", accent, Icons.AutoMirrored.Filled.MenuBook)
    }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DayByDayGuideScreen(
    seriesId: String,
    gameId: String,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val series = remember(seriesId) { SeriesData.findSeries(seriesId) }
    val accentColor = series?.color ?: Persona3Blue

    val months = remember(gameId) {
        JsonLoader.loadDayGuides(context, "data/guides/day_guides.json")
            .find { it.gameId.equals(gameId, ignoreCase = true) }
            ?.months ?: emptyList()
    }

    val userPrefs = remember { UserPreferences(context) }
    val completedTasks by userPrefs.completedDayTasksFlow.collectAsState(initial = userPrefs.getCompletedDayTasks())
    var selectedMonthIndex by remember { mutableIntStateOf(0) }
    var hideCompleted by remember { mutableStateOf(false) }
    val selectedMonth = months.getOrNull(selectedMonthIndex)

    Scaffold(
        containerColor = Background,
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("Day-by-Day Guide", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Text(SeriesData.findGame(seriesId, gameId)?.title ?: "", color = TextSecondary, fontSize = 12.sp)
                    }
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
        if (months.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentAlignment = Alignment.Center
            ) {
                Text("No calendar guide available for this game yet.", color = TextSecondary, fontSize = 15.sp)
            }
            return@Scaffold
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            // Month selector
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                months.forEachIndexed { index, month ->
                    val selected = index == selectedMonthIndex
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (selected) accentColor.copy(alpha = 0.2f) else SurfaceCard,
                        border = BorderStroke(1.dp, if (selected) accentColor else HairlineSoft),
                        modifier = Modifier.clickable { selectedMonthIndex = index }
                    ) {
                        Text(
                            text = month.month,
                            color = if (selected) accentColor else TextSecondary,
                            fontSize = 13.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                        )
                    }
                }
            }

            selectedMonth?.let { month ->
                val dayKeys = remember(gameId, month) {
                    month.days.associateWith { d -> "${gameId}_${month.month}_${d.date}_${d.title}" }
                }
                val completedInMonth = month.days.count { completedTasks.contains(dayKeys[it]) }
                val totalInMonth = month.days.size.coerceAtLeast(1)
                val visibleDays = remember(month, completedTasks, hideCompleted) {
                    if (hideCompleted) month.days.filterNot { completedTasks.contains(dayKeys[it]) }
                    else month.days
                }

                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Month overview + progress
                    item {
                        Card(
                            shape = RoundedCornerShape(8.dp),
                            colors = CardDefaults.cardColors(containerColor = SurfaceCard),
                            border = BorderStroke(1.dp, Hairline),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${month.month} at a glance",
                                        color = accentColor,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = if (hideCompleted) accentColor.copy(alpha = 0.18f) else SurfaceRaised,
                                        border = BorderStroke(1.dp, if (hideCompleted) accentColor else HairlineSoft),
                                        modifier = Modifier.clickable { hideCompleted = !hideCompleted }
                                    ) {
                                        Text(
                                            text = if (hideCompleted) "Show All" else "Hide Done",
                                            color = if (hideCompleted) accentColor else TextSecondary,
                                            fontSize = 11.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = month.overview,
                                    color = TextPrimary,
                                    fontSize = 14.sp,
                                    lineHeight = 20.sp
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "$completedInMonth / ${month.days.size} Completed",
                                        color = if (completedInMonth == month.days.size && month.days.isNotEmpty()) AccentGreen else TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    Text(
                                        text = "${(completedInMonth * 100) / totalInMonth}%",
                                        color = TextSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                LinearProgressIndicator(
                                    progress = { completedInMonth.toFloat() / totalInMonth.toFloat() },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(6.dp),
                                    color = if (completedInMonth == month.days.size) AccentGreen else accentColor,
                                    trackColor = SurfaceRaised
                                )
                            }
                        }
                    }

                    items(visibleDays) { day ->
                        val key = dayKeys[day] ?: "${gameId}_${month.month}_${day.date}_${day.title}"
                        DayGuideCard(
                            day = day,
                            accentColor = accentColor,
                            isCompleted = completedTasks.contains(key),
                            onToggleComplete = { userPrefs.toggleDayTask(key) }
                        )
                    }

                    item { Spacer(modifier = Modifier.height(16.dp)) }
                }
            }
        }
    }
}

@Composable
private fun DayGuideCard(
    day: DayGuideDay,
    accentColor: Color,
    isCompleted: Boolean,
    onToggleComplete: () -> Unit
) {
    val style = categoryStyle(day.category, accentColor)

    Card(
        shape = RoundedCornerShape(8.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceCard),
        border = BorderStroke(1.dp, if (isCompleted) AccentGreen.copy(alpha = 0.25f) else HairlineSoft),
        modifier = Modifier
            .fillMaxWidth()
            .alpha(if (isCompleted) 0.62f else 1f)
            .clickable(onClick = onToggleComplete)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.Top
        ) {
            // Date badge
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = style.color.copy(alpha = 0.14f),
                modifier = Modifier.width(56.dp)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(vertical = 8.dp)
                ) {
                    Icon(
                        imageVector = style.icon,
                        contentDescription = null,
                        tint = style.color,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = day.date,
                        color = style.color,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Spacer(modifier = Modifier.width(12.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = day.title,
                        color = TextPrimary,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        textDecoration = if (isCompleted) TextDecoration.LineThrough else TextDecoration.None,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = style.color.copy(alpha = 0.14f)
                    ) {
                        Text(
                            text = style.label.uppercase(),
                            color = style.color,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = day.description,
                    color = TextSecondary,
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )
            }

            IconButton(
                onClick = onToggleComplete,
                modifier = Modifier.size(32.dp)
            ) {
                Icon(
                    imageVector = if (isCompleted) Icons.Filled.CheckCircle else Icons.Outlined.CheckCircle,
                    contentDescription = if (isCompleted) "Mark incomplete" else "Mark completed",
                    tint = if (isCompleted) AccentGreen else TextDisabled,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
