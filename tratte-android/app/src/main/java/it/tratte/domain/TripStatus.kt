package it.tratte.domain

import java.time.LocalDate
import java.time.ZonedDateTime

sealed interface TripStatus {
    data object Planned : TripStatus
    data object OnTime : TripStatus
    data class Delayed(val minutes: Int) : TripStatus
    data object Travelling : TripStatus
    data object Passed : TripStatus
    data object Cancelled : TripStatus
    /** A past day, or a trip of today with no time to go by. */
    data object None : TripStatus

    /** Still to come: worth showing as "next". */
    val isUpcoming: Boolean get() = this is Planned || this is OnTime || this is Delayed
}

object TripStatusResolver {

    /**
     * Today's trips follow the clock and the live data: delayed departure and arrival times shift with the
     * delay, an arrival past midnight counts on the next day, and a train that has arrived or no longer runs
     * today is passed.
     */
    fun resolve(trip: Trip, now: ZonedDateTime): TripStatus {
        val railNow = now.withZoneSameInstant(RAIL_ZONE)
        val today: LocalDate = railNow.toLocalDate()
        if (trip.date.isAfter(today)) return TripStatus.Planned
        if (trip.date.isBefore(today)) return TripStatus.None

        val live = trip.live
        if (live?.cancelled == true) return TripStatus.Cancelled
        if (live?.arrived == true || live?.notRunning == true) return TripStatus.Passed

        val nowMin = railNow.hour * 60 + railNow.minute
        val dep = trip.departure?.let { it.hour * 60 + it.minute + (live?.departureDelay ?: 0) }
        var arr = trip.arrival?.let { it.hour * 60 + it.minute + (live?.arrivalDelay ?: live?.departureDelay ?: 0) }
        if (arr != null && dep != null && arr < dep) arr += 24 * 60

        return when {
            arr != null && nowMin >= arr -> TripStatus.Passed
            arr == null && dep != null && nowMin >= dep -> TripStatus.Passed
            dep != null && nowMin >= dep -> TripStatus.Travelling
            live != null && live.departureDelay > 0 -> TripStatus.Delayed(live.departureDelay)
            live != null -> TripStatus.OnTime
            dep != null -> TripStatus.Planned
            else -> TripStatus.None
        }
    }

    /** The first trip still to come, in time order. */
    fun next(trips: List<Trip>, now: ZonedDateTime): Trip? = trips
        .filter { resolve(it, now).isUpcoming }
        .minWithOrNull(compareBy<Trip>({ it.date }, { it.departure }))
}
