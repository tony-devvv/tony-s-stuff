package it.tratte.ui.board

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.createSavedStateHandle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import it.tratte.TratteApp
import it.tratte.data.TrainRepository
import it.tratte.data.TripRepository
import it.tratte.data.local.SettingsStore
import it.tratte.data.remote.DepartureDto
import it.tratte.data.remote.StationDto
import it.tratte.domain.titleCase
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class BoardState(
    val stationName: String? = null,
    val stationId: String? = null,
    val isHome: Boolean = false,
    val departures: List<DepartureDto> = emptyList(),
    val loading: Boolean = false,
    val error: Boolean = false,
    val query: String = "",
    val suggestions: List<StationDto> = emptyList(),
    val added: Set<Long> = emptySet(),
)

@OptIn(FlowPreview::class)
class BoardViewModel(
    savedState: SavedStateHandle,
    private val trains: TrainRepository,
    private val trips: TripRepository,
    private val settings: SettingsStore,
) : ViewModel() {

    private val _state = MutableStateFlow(BoardState())
    val state: StateFlow<BoardState> = _state.asStateFlow()
    private val query = MutableStateFlow("")

    init {
        viewModelScope.launch {
            val home = settings.current()
            val station = savedState.get<String>("station") ?: home.homeStationName
            _state.update { it.copy(stationName = station, isHome = station != null && station == home.homeStationName) }
            if (station != null) load()
        }
        query.debounce(250).distinctUntilChanged().onEach { q ->
            val found = runCatching { trains.searchStations(q) }.getOrDefault(emptyList())
            _state.update { it.copy(suggestions = found) }
        }.launchIn(viewModelScope)
    }

    fun onQuery(text: String) {
        _state.update { it.copy(query = text) }
        query.value = text
    }

    fun select(station: StationDto) {
        _state.update { it.copy(stationName = titleCase(station.nome), stationId = station.id, query = "", suggestions = emptyList(), departures = emptyList()) }
        query.value = ""
        viewModelScope.launch {
            val home = settings.current().homeStationName
            _state.update { it.copy(isHome = it.stationName == home) }
        }
        load()
    }

    fun setAsHome() {
        val s = _state.value
        val name = s.stationName ?: return
        val id = s.stationId ?: return
        viewModelScope.launch {
            settings.setHomeStation(name, id)
            _state.update { it.copy(isHome = true) }
        }
    }

    fun load() {
        val name = _state.value.stationName ?: return
        viewModelScope.launch {
            _state.update { it.copy(loading = true, error = false) }
            runCatching { trains.departures(name) }
                .onSuccess { board ->
                    _state.update {
                        it.copy(
                            loading = false,
                            departures = board?.treni.orEmpty(),
                            stationName = board?.stazione?.let(::titleCase) ?: it.stationName,
                            stationId = board?.id ?: it.stationId,
                        )
                    }
                }
                .onFailure { _state.update { it.copy(loading = false, error = true) } }
        }
    }

    fun add(departure: DepartureDto) {
        val s = _state.value
        val name = s.stationName ?: return
        val id = s.stationId ?: return
        viewModelScope.launch {
            trips.addDeparture(name, id, departure)
            _state.update { it.copy(added = it.added + departure.numero) }
        }
    }

    companion object {
        val Factory: ViewModelProvider.Factory = viewModelFactory {
            initializer {
                val app = this[ViewModelProvider.AndroidViewModelFactory.APPLICATION_KEY] as TratteApp
                BoardViewModel(createSavedStateHandle(), app.container.trains, app.container.trips, app.container.settings)
            }
        }
    }
}
