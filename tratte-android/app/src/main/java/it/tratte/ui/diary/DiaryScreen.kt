package it.tratte.ui.diary

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.DepartureBoard
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.AssistChip
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import it.tratte.R
import it.tratte.domain.Category
import it.tratte.domain.MonthlyStats
import it.tratte.domain.Trip
import it.tratte.domain.TripStatus
import it.tratte.domain.formatDuration
import it.tratte.ui.components.CategoryDot
import it.tratte.ui.components.categoryColor
import it.tratte.ui.components.dayLabel
import it.tratte.ui.components.euro
import it.tratte.ui.components.statusColor
import it.tratte.ui.components.statusText
import it.tratte.ui.theme.LocalCategoryColors
import java.time.LocalDate
import java.time.format.TextStyle
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun DiaryScreen(
    onOpenBoard: () -> Unit,
    onOpenStats: () -> Unit,
    onOpenSettings: () -> Unit,
    viewModel: DiaryViewModel = viewModel(factory = DiaryViewModel.Factory),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val refreshing by viewModel.refreshing.collectAsStateWithLifecycle()
    val error by viewModel.error.collectAsStateWithLifecycle()
    var adding by rememberSaveable { mutableStateOf(false) }
    val snackbar = remember { SnackbarHostState() }
    val networkError = stringResource(R.string.error_network)

    LaunchedEffect(error) {
        if (error) {
            snackbar.showSnackbar(networkError)
            viewModel.errorShown()
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.diary_title), fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = onOpenBoard) { Icon(Icons.Outlined.DepartureBoard, stringResource(R.string.action_board)) }
                    IconButton(onClick = onOpenStats) { Icon(Icons.Outlined.BarChart, stringResource(R.string.action_stats)) }
                    IconButton(onClick = onOpenSettings) { Icon(Icons.Outlined.Settings, stringResource(R.string.action_settings)) }
                },
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { adding = true },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
            ) { Icon(Icons.Filled.Add, stringResource(R.string.action_add)) }
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = viewModel::refresh,
            modifier = Modifier.padding(padding).fillMaxSize(),
        ) {
            val today = state.now.toLocalDate()
            val groups = state.items.groupBy { it.trip.date }
            LazyColumn(contentPadding = PaddingValues(bottom = 96.dp)) {
                item(key = "summary") {
                    state.stats?.let { MonthSummary(it, state.next, today) }
                }
                if (state.frequent.isNotEmpty()) {
                    item(key = "frequent") { FrequentRoutes(state.frequent, onRepeat = viewModel::repeat) }
                }
                if (state.loaded && state.items.isEmpty()) {
                    item(key = "empty") {
                        Text(
                            stringResource(R.string.empty_diary),
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.fillMaxWidth().padding(32.dp),
                        )
                    }
                }
                groups.forEach { (date, dayItems) ->
                    stickyHeader(key = "day-$date") { DayHeader(date, today) }
                    items(dayItems, key = { it.trip.id }) { item ->
                        TripRow(
                            item = item,
                            onRepeat = { viewModel.repeat(item.trip) },
                            onReturn = { viewModel.addReturn(item.trip) },
                            onDelete = { viewModel.delete(item.trip) },
                            modifier = Modifier.animateItem(),
                        )
                    }
                }
            }
        }
    }

    if (adding) {
        AddTripSheet(
            onDismiss = { adding = false },
            onSave = { text ->
                viewModel.add(text)
                adding = false
            },
        )
    }
}

@Composable
private fun MonthSummary(stats: MonthlyStats, next: Trip?, today: LocalDate) {
    val month = stats.month.month.getDisplayName(TextStyle.FULL_STANDALONE, Locale.ITALIAN)
    Column(Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) {
        Text("Viaggi a $month", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("${stats.trips}", style = MaterialTheme.typography.displayMedium, fontWeight = FontWeight.Bold)
            Spacer(Modifier.width(16.dp))
            Column {
                val lines = listOfNotNull(
                    "${formatDuration(stats.totalMinutes)} in viaggio" + (stats.averageMinutes?.let { " · media ${formatDuration(it)}" } ?: ""),
                    listOfNotNull(stats.km.takeIf { it > 0 }?.let { "$it km" }, stats.spendCents.takeIf { it > 0 }?.let(::euro))
                        .joinToString(" · ").ifEmpty { null },
                    stats.punctualityPercent?.let { "puntuali $it% · +${stats.delayMinutes} min" },
                )
                lines.forEach { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Category.entries.forEach { c -> CategoryCount(c, stats.byCategory[c] ?: 0, Modifier.weight(1f)) }
        }
        Spacer(Modifier.height(12.dp))
        Text(
            next?.let { "Prossimo: ${it.route}, ${dayLabel(it.date, today).lowercase()}" + (it.departure?.let { d -> " $d" } ?: "") }
                ?: stringResource(R.string.next_none),
            style = MaterialTheme.typography.titleSmall,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun CategoryCount(category: Category, count: Int, modifier: Modifier = Modifier) {
    val color = categoryColor(category)
    val colors = LocalCategoryColors.current
    val onColor = when (category) {
        Category.TRAIN -> colors.onTrain
        Category.PLANE -> colors.onPlane
        Category.OTHER -> colors.onOther
    }
    Row(
        modifier.background(color, RoundedCornerShape(12.dp)).padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(category.label, color = onColor, style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f))
        Text("$count", color = onColor, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun FrequentRoutes(trips: List<Trip>, onRepeat: (Trip) -> Unit) {
    Row(
        Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(R.string.frequent), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        trips.forEach { trip ->
            AssistChip(
                onClick = { onRepeat(trip) },
                label = { Text(trip.route + (trip.departure?.let { " $it" } ?: ""), maxLines = 1) },
                leadingIcon = { Icon(Icons.Filled.Add, stringResource(R.string.action_repeat), tint = MaterialTheme.colorScheme.primary) },
            )
        }
    }
}

@Composable
private fun DayHeader(date: LocalDate, today: LocalDate) {
    Text(
        dayLabel(date, today),
        style = MaterialTheme.typography.labelLarge,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.background).padding(horizontal = 20.dp, vertical = 8.dp),
    )
}

@Composable
private fun TripRow(item: TripItem, onRepeat: () -> Unit, onReturn: () -> Unit, onDelete: () -> Unit, modifier: Modifier = Modifier) {
    val trip = item.trip
    val status = item.status
    val passed = status == TripStatus.Passed
    var menu by remember { mutableStateOf(false) }
    Row(
        modifier.fillMaxWidth().padding(start = 20.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CategoryDot(trip.mode.category, upcoming = status.isUpcoming)
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(
                trip.route,
                style = MaterialTheme.typography.titleMedium,
                color = if (passed) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                tripMeta(trip, status),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2,
            )
        }
        Column(horizontalAlignment = Alignment.End, modifier = Modifier.padding(start = 8.dp)) {
            statusText(status)?.let { Text(it, style = MaterialTheme.typography.labelLarge, color = statusColor(status)) }
            secondLine(trip, status)?.let {
                Text(it.first, style = MaterialTheme.typography.bodySmall, color = if (it.second) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Box {
            IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, stringResource(R.string.action_more)) }
            DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                DropdownMenuItem(text = { Text(stringResource(R.string.action_repeat)) }, onClick = { menu = false; onRepeat() })
                if (trip.destination != null) {
                    DropdownMenuItem(text = { Text(stringResource(R.string.action_return)) }, onClick = { menu = false; onReturn() })
                }
                DropdownMenuItem(text = { Text(stringResource(R.string.action_delete)) }, onClick = { menu = false; onDelete() })
            }
        }
    }
}

private fun tripMeta(trip: Trip, status: TripStatus): String = listOfNotNull(
    trip.code ?: trip.mode.label,
    trip.departure?.let { d -> "$d" + (trip.arrival?.let { "–$it" } ?: "") },
    trip.durationMinutes?.let(::formatDuration),
    trip.priceCents?.let(::euro),
    trip.live?.lastSeen?.takeIf { status == TripStatus.Travelling }?.let { "ora a $it" },
).joinToString(" · ")

/** The line under the status, and whether it is a warning. */
private fun secondLine(trip: Trip, status: TripStatus): Pair<String, Boolean>? {
    val live = trip.live
    return when {
        status == TripStatus.Passed && trip.finalDelay != null ->
            (if (trip.finalDelay > 0) "arr. +${trip.finalDelay}" else "puntuale") to (trip.finalDelay > MonthlyStats.ON_TIME_MINUTES)
        status == TripStatus.Travelling && live?.arrivalDelay != null ->
            ("arr. " + (if (live.arrivalDelay > 0) "+${live.arrivalDelay}" else "in orario") + (live.arrivalPlatform?.let { " · bin. $it" } ?: "")) to
                (live.arrivalDelay > MonthlyStats.ON_TIME_MINUTES)
        status != TripStatus.Passed && live?.departurePlatform != null -> "bin. ${live.departurePlatform}" to false
        else -> null
    }
}
