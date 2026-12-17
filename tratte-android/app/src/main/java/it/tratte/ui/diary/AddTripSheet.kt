package it.tratte.ui.diary

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import it.tratte.R
import it.tratte.domain.ParsedTrip
import it.tratte.domain.RAIL_ZONE
import it.tratte.domain.TripParser
import it.tratte.ui.components.dayLabel
import it.tratte.ui.components.euro
import java.time.LocalDate

/** One line of text, read as the user types; the preview shows what will be saved. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddTripSheet(onDismiss: () -> Unit, onSave: (String) -> Unit) {
    var text by rememberSaveable { mutableStateOf("") }
    val today = remember { LocalDate.now(RAIL_ZONE) }
    val parsed = remember(text) { text.takeIf { it.isNotBlank() }?.let { TripParser.parse(it, today) } }
    val focus = remember { FocusRequester() }
    val save = { if (text.isNotBlank()) onSave(text.trim()) }

    LaunchedEffect(Unit) { focus.requestFocus() }

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp).padding(bottom = 24.dp).imePadding(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(stringResource(R.string.add_title), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            OutlinedTextField(
                value = text,
                onValueChange = { text = it },
                placeholder = { Text(stringResource(R.string.add_hint)) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { save() }),
                modifier = Modifier.fillMaxWidth().focusRequester(focus),
            )
            Text(
                parsed?.let { preview(it, today) } ?: stringResource(R.string.add_examples),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Button(onClick = save, enabled = text.isNotBlank(), modifier = Modifier.fillMaxWidth()) {
                Text(stringResource(R.string.action_save))
            }
        }
    }
}

private fun preview(p: ParsedTrip, today: LocalDate): String {
    val route = when {
        p.origin != null && p.destination != null -> "${p.origin} → ${p.destination}"
        p.origin != null -> p.origin
        p.trainNumber != null -> "Percorso del treno ${p.trainNumber}"
        else -> p.mode.label
    }
    return listOfNotNull(
        route,
        p.code ?: p.mode.label,
        dayLabel(p.date, today),
        p.departure?.let { d -> "$d" + (p.arrival?.let { "–$it" } ?: "") },
        p.priceCents?.let(::euro),
    ).joinToString(" · ")
}
