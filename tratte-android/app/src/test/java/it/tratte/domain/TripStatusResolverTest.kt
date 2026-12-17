package it.tratte.domain

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

class TripStatusResolverTest {

    private val today = LocalDate.of(2026, 12, 17)
    private fun at(h: Int, m: Int) = ZonedDateTime.of(today, LocalTime.of(h, m), RAIL_ZONE)
    private val trip = Trip(
        date = today, origin = "Bologna", destination = "Reggio Emilia", mode = Mode.TRAIN,
        departure = LocalTime.of(9, 36), arrival = LocalTime.of(9, 58), trainNumber = "9512",
    )
    private fun live(dep: Int = 0, arr: Int? = null, arrived: Boolean = false, cancelled: Boolean = false, notRunning: Boolean = false) =
        LiveInfo(dep, arr, "16", "1", cancelled, arrived, notRunning, null, Instant.EPOCH)

    @Test
    fun `planned before departure without live data`() =
        assertEquals(TripStatus.Planned, TripStatusResolver.resolve(trip, at(8, 0)))

    @Test
    fun `delay shown before departure`() =
        assertEquals(TripStatus.Delayed(7), TripStatusResolver.resolve(trip.copy(live = live(7)), at(9, 40)))

    @Test
    fun `travelling between departure and arrival`() =
        assertEquals(TripStatus.Travelling, TripStatusResolver.resolve(trip, at(9, 45)))

    @Test
    fun `passed after the arrival plus its delay`() {
        val late = trip.copy(live = live(7, 9))
        assertEquals(TripStatus.Travelling, TripStatusResolver.resolve(late, at(10, 5)))
        assertEquals(TripStatus.Passed, TripStatusResolver.resolve(late, at(10, 7)))
    }

    @Test
    fun `arrived or not running is passed at once`() {
        assertEquals(TripStatus.Passed, TripStatusResolver.resolve(trip.copy(live = live(arrived = true)), at(9, 0)))
        assertEquals(TripStatus.Passed, TripStatusResolver.resolve(trip.copy(live = live(notRunning = true)), at(9, 0)))
    }

    @Test
    fun `cancelled wins`() =
        assertEquals(TripStatus.Cancelled, TripStatusResolver.resolve(trip.copy(live = live(cancelled = true)), at(9, 0)))

    @Test
    fun `arrival after midnight`() {
        val night = trip.copy(departure = LocalTime.of(23, 10), arrival = LocalTime.of(0, 40))
        assertEquals(TripStatus.Travelling, TripStatusResolver.resolve(night, at(23, 50)))
    }

    @Test
    fun `other days`() {
        assertEquals(TripStatus.Planned, TripStatusResolver.resolve(trip.copy(date = today.plusDays(1)), at(12, 0)))
        assertEquals(TripStatus.None, TripStatusResolver.resolve(trip.copy(date = today.minusDays(1)), at(12, 0)))
    }

    @Test
    fun `next is the earliest upcoming`() {
        val later = trip.copy(id = 2, departure = LocalTime.of(18, 0), arrival = LocalTime.of(18, 30))
        val tomorrow = trip.copy(id = 3, date = today.plusDays(1))
        assertEquals(2L, TripStatusResolver.next(listOf(tomorrow, later, trip), at(12, 0))?.id)
    }
}
