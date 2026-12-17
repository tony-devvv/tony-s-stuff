package it.tratte.ui.board

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import it.tratte.R
import it.tratte.data.remote.DepartureDto
import it.tratte.domain.titleCase

@OptIn(ExperimentalMaterial3Api::class)
@Composable
/** Departures of a station. The station comes from the "station" navigation argument, else the home station. */
fun BoardScreen(
    onBack: () -> Unit,
    viewModel: BoardViewModel = viewModel(factory = BoardViewModel.Factory),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(state.stationName ?: stringResource(R.string.board_title)) },
                navigationIcon = { IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, stringResource(R.string.action_back)) } },
                actions = {
                    if (state.stationName != null) {
                        IconButton(onClick = viewModel::setAsHome, enabled = !state.isHome) {
                            Icon(if (state.isHome) Icons.Filled.Home else Icons.Outlined.Home, stringResource(R.string.settings_home))
                        }
                    }
                },
            )
        },
    ) { padding ->
        Column(Modifier.padding(padding).fillMaxSize()) {
            OutlinedTextField(
                value = state.query,
                onValueChange = viewModel::onQuery,
                placeholder = { Text(stringResource(R.string.board_station_hint)) },
                leadingIcon = { Icon(Icons.Outlined.Search, null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
            )
            if (state.suggestions.isNotEmpty()) {
                LazyColumn {
                    items(state.suggestions, key = { it.id }) { s ->
                        Text(
                            titleCase(s.nome),
                            style = MaterialTheme.typography.bodyLarge,
                            modifier = Modifier.fillMaxWidth().clickable { viewModel.select(s) }.padding(horizontal = 20.dp, vertical = 14.dp),
                        )
                    }
                }
                return@Column
            }
            PullToRefreshBox(isRefreshing = state.loading, onRefresh = viewModel::load, modifier = Modifier.fillMaxSize()) {
                when {
                    state.stationName == null -> Message(stringResource(R.string.board_no_station))
                    state.error -> Message(stringResource(R.string.error_network))
                    !state.loading && state.departures.isEmpty() -> Message(stringResource(R.string.board_empty))
                    else -> LazyColumn {
                        items(state.departures, key = { "${it.numero}-${it.ora}" }) { d ->
                            DepartureRow(d, added = d.numero in state.added, onAdd = { viewModel.add(d) })
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun Message(text: String) {
    LazyColumn(Modifier.fillMaxSize()) {
        item { Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(32.dp)) }
    }
}

@Composable
private fun DepartureRow(d: DepartureDto, added: Boolean, onAdd: () -> Unit) {
    Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 10.dp, bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(d.ora.orEmpty(), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, fontFamily = FontFamily.Monospace)
        Spacer(Modifier.width(16.dp))
        Column(Modifier.weight(1f)) {
            Text(d.destinazione?.let(::titleCase).orEmpty(), style = MaterialTheme.typography.titleMedium)
            val late = d.soppresso || d.ritardo > 5
            Text(
                listOfNotNull(
                    listOfNotNull(d.categoria, d.numero.toString()).joinToString(" "),
                    when {
                        d.soppresso -> stringResource(R.string.status_cancelled)
                        d.ritardo > 0 -> stringResource(R.string.status_delayed, d.ritardo)
                        else -> stringResource(R.string.status_on_time)
                    },
                    d.binario?.let { "bin. $it" },
                ).joinToString(" · "),
                style = MaterialTheme.typography.bodyMedium,
                color = if (late) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        IconButton(onClick = onAdd, enabled = !added && !d.soppresso) {
            Icon(
                if (added) Icons.Filled.Check else Icons.Filled.Add,
                stringResource(R.string.board_add, d.numero.toString()),
                tint = if (added) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.primary,
            )
        }
    }
}
