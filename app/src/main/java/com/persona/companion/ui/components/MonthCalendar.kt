package com.persona.companion.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.persona.companion.ui.theme.*
import com.persona.companion.utils.CalendarCell

data class CalendarMarker(val label: String, val color: Color, val icon: ImageVector)

private val WEEKDAYS = listOf("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat")

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MonthCalendar(
    month: String,
    cells: List<CalendarCell?>,
    accentColor: Color,
    todayDate: String?,
    viewedDate: String?,
    isCompleted: (String) -> Boolean,
    markerFor: (CalendarCell) -> CalendarMarker?,
    onOpenDay: (String) -> Unit,
    isDimmed: (CalendarCell) -> Boolean = { false }
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = SurfaceCard,
        border = BorderStroke(1.dp, Hairline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(modifier = Modifier.fillMaxWidth().clearAndSetSemantics {}) {
                WEEKDAYS.forEach { name ->
                    Text(
                        text = name,
                        color = TextSecondary,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.weight(1f).padding(vertical = 4.dp)
                    )
                }
            }

            cells.chunked(WEEKDAYS.size).forEach { week ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    WEEKDAYS.indices.forEach { column ->
                        val cell = week.getOrNull(column)
                        if (cell == null) {
                            Spacer(Modifier.weight(1f))
                        } else {
                            DayCell(
                                month = month,
                                cell = cell,
                                marker = markerFor(cell),
                                accentColor = accentColor,
                                isToday = cell.date == todayDate,
                                isViewed = cell.date == viewedDate,
                                isDone = isCompleted(cell.date),
                                isDimmed = isDimmed(cell),
                                onOpenDay = onOpenDay,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            val legend = cells.filterNotNull().mapNotNull(markerFor).distinctBy { it.label }
            val hasAnswers = cells.any { it?.hasAnswers == true }
            if (legend.isNotEmpty() || hasAnswers) {
                FlowRow(
                    modifier = Modifier.padding(start = 4.dp, top = 8.dp, end = 4.dp, bottom = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    legend.forEach { marker ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(marker.icon, null, tint = marker.color, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(marker.label, color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                    if (hasAnswers) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            AnswerDot()
                            Spacer(Modifier.width(4.dp))
                            Text("Answers", color = TextSecondary, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DayCell(
    month: String,
    cell: CalendarCell,
    marker: CalendarMarker?,
    accentColor: Color,
    isToday: Boolean,
    isViewed: Boolean,
    isDone: Boolean,
    onOpenDay: (String) -> Unit,
    modifier: Modifier,
    isDimmed: Boolean = false
) {
    val description = buildList {
        add("$month ${cell.day}")
        marker?.let { add(it.label) }
        if (cell.hasAnswers) add("Answers")
        if (isDone) add("Completed")
        if (isToday) add("Today")
        if (cell.planned == null) add("No guide entry")
    }.joinToString(", ")

    Surface(
        onClick = { onOpenDay(cell.date) },
        enabled = cell.planned != null,
        shape = RoundedCornerShape(4.dp),
        color = when {
            isToday -> accentColor.copy(alpha = 0.22f)
            cell.planned != null && !isDimmed -> SurfaceRaised
            else -> SurfaceCard
        },
        border = when {
            isToday -> BorderStroke(2.dp, accentColor)
            isViewed -> BorderStroke(1.dp, TextPrimary)
            else -> null
        },
        modifier = modifier
            .heightIn(min = 56.dp)
            .semantics {
                contentDescription = description
                selected = isViewed
                role = Role.Button
            }
    ) {
        Column(
            modifier = Modifier
                .padding(4.dp)
                .clearAndSetSemantics {},
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = cell.day.toString(),
                color = when {
                    cell.planned == null || isDimmed -> TextDisabled
                    isDone -> TextSecondary
                    else -> TextPrimary
                },
                fontSize = 13.sp,
                fontWeight = if (isToday) FontWeight.SemiBold else FontWeight.Medium
            )
            Row(
                modifier = Modifier.height(16.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (isDone) {
                    Icon(Icons.Default.Check, null, tint = AccentGreen, modifier = Modifier.size(14.dp))
                } else if (marker != null) {
                    Icon(marker.icon, null, tint = marker.color, modifier = Modifier.size(14.dp))
                }
                if (cell.hasAnswers && !isDone) AnswerDot()
            }
        }
    }
}

@Composable
private fun AnswerDot() {
    Box(
        Modifier
            .size(6.dp)
            .background(TextPrimary, RoundedCornerShape(2.dp))
    )
}
