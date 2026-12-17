package it.tratte.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import it.tratte.R
import it.tratte.domain.Category
import it.tratte.domain.TripStatus
import it.tratte.ui.theme.LocalCategoryColors
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val ITALIAN = Locale.ITALIAN
private val dayFormat = DateTimeFormatter.ofPattern("EEE d MMM", ITALIAN)
private val dayYearFormat = DateTimeFormatter.ofPattern("d MMM yyyy", ITALIAN)

@Composable
fun categoryColor(category: Category): Color = LocalCategoryColors.current.let {
    when (category) {
        Category.TRAIN -> it.train
        Category.PLANE -> it.plane
        Category.OTHER -> it.other
    }
}

/** A filled dot for travelled trips, a ring for those still to come. */
@Composable
fun CategoryDot(category: Category, upcoming: Boolean, modifier: Modifier = Modifier, size: Dp = 12.dp) {
    val color = categoryColor(category)
    Box(
        modifier
            .size(size)
            .then(if (upcoming) Modifier.border(2.dp, color, CircleShape) else Modifier.background(color, CircleShape)),
    )
}

@Composable
fun statusText(status: TripStatus): String? = when (status) {
    TripStatus.Planned -> stringResource(R.string.status_planned)
    TripStatus.OnTime -> stringResource(R.string.status_on_time)
    is TripStatus.Delayed -> stringResource(R.string.status_delayed, status.minutes)
    TripStatus.Travelling -> stringResource(R.string.status_travelling)
    TripStatus.Passed -> stringResource(R.string.status_passed)
    TripStatus.Cancelled -> stringResource(R.string.status_cancelled)
    TripStatus.None -> null
}

@Composable
fun statusColor(status: TripStatus): Color = when (status) {
    is TripStatus.Delayed, TripStatus.Cancelled -> MaterialTheme.colorScheme.error
    TripStatus.Travelling -> MaterialTheme.colorScheme.onSurface
    else -> MaterialTheme.colorScheme.onSurfaceVariant
}

fun dayLabel(date: LocalDate, today: LocalDate): String = when (date) {
    today -> "Oggi"
    today.minusDays(1) -> "Ieri"
    today.plusDays(1) -> "Domani"
    else -> (if (date.year == today.year) dayFormat else dayYearFormat).format(date).replaceFirstChar { it.titlecase(ITALIAN) }
}

fun euro(cents: Int): String = java.text.NumberFormat.getCurrencyInstance(Locale.ITALY).format(cents / 100.0)
