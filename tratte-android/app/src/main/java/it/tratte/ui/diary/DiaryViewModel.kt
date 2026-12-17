package it.tratte.ui.diary

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import it.tratte.TratteApp
import it.tratte.data.TripRepository
import it.tratte.domain.MonthlyStats
import it.tratte.domain.RAIL_ZONE
import it.tratte.domain.Trip
import it.tratte.domain.TripStatus
import it.tratte.domain.TripStatusResolver
import it.tratte.domain.frequentRoutes
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.YearMonth
import java.time.ZonedDateTime

data class TripItem(val trip: Trip, val status: TripStatus)

data class DiaryState(
    val loaded: Boolean = false,
    val items: List<TripItem> = emptyList(),
    val stats: MonthlyStats? = null,
    val next: Trip? = null,
    val frequent: List<Trip> = emptyList(),
    val now: ZonedDateTime = ZonedDateTime.now(RAIL_ZONE),
)

class DiaryViewModel(private val repository: TripRepository) : ViewModel() {

    /** Statuses follow the clock, so the list is worked out again every half minute. */
    private val clock = flow {
        while (true) {
            emit(ZonedDateTime.now(RAIL_ZONE))
            delay(30_000)
        }
    }

    val state: StateFlow<DiaryState> = combine(repository.trips, clock) { trips, now ->
        val today = now.toLocalDate()
        DiaryState(
            loaded = true,
            items = trips.map { TripItem(it, TripStatusResolver.resolve(it, now)) },
            stats = MonthlyStats.of(trips, YearMonth.from(today), today),
            next = TripStatusResolver.next(trips, now),
            frequent = frequentRoutes(trips, today),
            now = now,
        )
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DiaryState())

    private val _refreshing = MutableStateFlow(false)
    val refreshing: StateFlow<Boolean> = _refreshing.asStateFlow()

    private val _error = MutableStateFlow(false)
    val error: StateFlow<Boolean> = _error.asStateFlow()

    fun add(text: String) {
        viewModelScope.launch { repository.addFromText(text) }
    }

    fun repeat(trip: Trip) {
        viewModelScope.launch { repository.repeatToday(trip) }
    }

    fun addReturn(trip: Trip) {
        viewModelScope.launch { repository.addReturn(trip) }
    }

    fun delete(trip: Trip) {
        viewModelScope.launch { repository.delete(trip.id) }
    }

    fun errorShown() {
        _error.update { false }
    }

    fun refresh() {
        viewModelScope.launch {
            _refreshing.value = true
            runCatching { repository.refresh() }.onFailure { _error.value = true }
            _refreshing.value = false
        }
    }

    companion object {
        val Factory: ViewModelProvider.Factory = viewModelFactory {
            initializer {
                val app = this[ViewModelProvider.AndroidViewModelFactory.APPLICATION_KEY] as TratteApp
                DiaryViewModel(app.container.trips)
            }
        }
    }
}
