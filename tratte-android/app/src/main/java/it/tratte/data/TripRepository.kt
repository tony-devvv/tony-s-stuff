package it.tratte.data

import it.tratte.data.local.TripDao
import it.tratte.data.local.toDomain
import it.tratte.data.local.toEntity
import it.tratte.data.remote.DepartureDto
import it.tratte.domain.Mode
import it.tratte.domain.RAIL_ZONE
import it.tratte.domain.Trip
import it.tratte.domain.TripParser
import it.tratte.domain.TripStatus
import it.tratte.domain.TripStatusResolver
import it.tratte.domain.titleCase
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import java.time.Clock
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/** A trip before and after a refresh, for change alerts. */
data class TripChange(val before: Trip, val after: Trip)

class TripRepository(
    private val dao: TripDao,
    private val trains: TrainRepository,
    private val clock: Clock = Clock.system(RAIL_ZONE),
    private val onChanged: suspend () -> Unit = {},
) {
    val trips: Flow<List<Trip>> = dao.observeAll().map { rows -> rows.map { it.toDomain() } }

    suspend fun all(): List<Trip> = dao.all().map { it.toDomain() }

    private fun today(): LocalDate = LocalDate.now(clock)
    private fun now(): ZonedDateTime = ZonedDateTime.now(clock)

    /** Saves the trip at once; a train number then fills route, times and today's state when the network allows. */
    suspend fun addFromText(text: String): Long {
        val trip = TripParser.parse(text, today()).toTrip()
        return insertAndEnrich(trip)
    }

    suspend fun addDeparture(stationName: String, stationId: String, departure: DepartureDto): Long {
        val number = departure.numero.toString()
        val trip = Trip(
            date = today(),
            origin = titleCase(stationName),
            destination = departure.destinazione?.let(::titleCase),
            mode = Mode.TRAIN,
            code = listOfNotNull(departure.categoria, number).joinToString(" "),
            trainNumber = number,
            departure = departure.ora?.let { runCatching { LocalTime.parse(it.padStart(5, '0')) }.getOrNull() },
            originStationId = stationId,
            needsLookup = true,
        )
        return insertAndEnrich(trip)
    }

    suspend fun repeatToday(trip: Trip): Long = insertAndEnrich(
        trip.copy(id = 0, date = today(), live = null, finalDelay = null, createdAt = Instant.now(clock), needsLookup = trip.trainNumber != null),
    )

    /** The way back: stations swapped, no times or train, which differ on the return. */
    suspend fun addReturn(trip: Trip): Long = insert(
        Trip(
            date = today(), origin = trip.destination, destination = trip.origin, mode = trip.mode,
            originStationId = trip.destinationStationId, destinationStationId = trip.originStationId,
            km = trip.km, createdAt = Instant.now(clock),
        ),
    )

    suspend fun delete(id: Long) {
        dao.delete(id)
        onChanged()
    }

    /**
     * Refreshes today's trains that are not over, and fills pending lookups of other days.
     * Makes no request when there is nothing to check.
     */
    suspend fun refresh(maxTrains: Int = 6): List<TripChange> {
        val now = now()
        val today = now.toLocalDate()
        val todays = dao.onDay(today.toEpochDay()).map { it.toDomain() }
            .filter { it.trainNumber != null }
            .filter { it.live?.arrived != true && it.live?.notRunning != true && TripStatusResolver.resolve(it, now) != TripStatus.Passed || it.needsLookup }
        val pending = dao.pendingLookups(today.minusDays(7).toEpochDay(), 3).map { it.toDomain() }
        val targets = (todays + pending).distinctBy { it.id }.take(maxTrains)
        if (targets.isEmpty()) return emptyList()

        val changes = targets.map { before -> TripChange(before, enrich(before)) }
            .filter { it.before != it.after }
        changes.forEach { dao.update(it.after.toEntity()) }
        if (changes.isNotEmpty()) onChanged()
        return changes
    }

    fun exportCsv(trips: List<Trip>): String = buildString {
        appendLine("data,partenza,arrivo,origine,destinazione,mezzo,codice,durata_min,km,prezzo_eur,ritardo_arrivo_min")
        trips.sortedWith(compareBy<Trip>({ it.date }, { it.departure })).forEach { t ->
            appendLine(
                listOf(
                    t.date, t.departure, t.arrival, t.origin, t.destination, t.mode.label, t.code, t.durationMinutes, t.km,
                    t.priceCents?.let { "%d.%02d".format(it / 100, it % 100) }, t.finalDelay,
                ).joinToString(",") { csv(it?.toString()) },
            )
        }
    }

    private fun csv(value: String?): String = when {
        value == null -> ""
        value.any { it == ',' || it == '"' || it == '\n' } -> "\"" + value.replace("\"", "\"\"") + "\""
        else -> value
    }

    private suspend fun insert(trip: Trip): Long = dao.insert(trip.toEntity()).also { onChanged() }

    private suspend fun insertAndEnrich(trip: Trip): Long {
        val id = insert(trip)
        if (trip.trainNumber != null && (trip.needsLookup || trip.date == today())) {
            runCatching { enrich(trip.copy(id = id)) }.onSuccess { enriched ->
                dao.update(enriched.toEntity())
                onChanged()
            }
        }
        return id
    }

    private suspend fun enrich(trip: Trip): Trip {
        val number = trip.trainNumber ?: return trip
        val now = Instant.now(clock)
        val train = trains.train(number)
            ?: return if (trip.date == today()) TrainMatcher.notRunning(trip, now) else trip.copy(needsLookup = false, km = trip.km ?: 0)
        var result = TrainMatcher.apply(trip, train, today(), now)
        val from = result.originStationId
        val to = result.destinationStationId
        if (result.km == null && from != null && to != null && from != to) {
            result = result.copy(km = runCatching { trains.distanceKm(from, to) }.getOrNull())
        }
        return result
    }
}
