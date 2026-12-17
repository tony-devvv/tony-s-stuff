package it.tratte.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth

class MonthlyStatsTest {

    private val today = LocalDate.of(2026, 12, 17)
    private val month = YearMonth.of(2026, 12)

    private fun trip(day: Int, mode: Mode = Mode.TRAIN, dep: String? = null, arr: String? = null, km: Int? = null, price: Int? = null, late: Int? = null) = Trip(
        date = LocalDate.of(2026, 12, day), origin = "Bologna", destination = "Reggio Emilia", mode = mode,
        departure = dep?.let(LocalTime::parse), arrival = arr?.let(LocalTime::parse), km = km, priceCents = price, finalDelay = late,
    )

    @Test
    fun `sums only travelled trips of the month`() {
        val trips = listOf(
            trip(2, dep = "07:12", arr = "07:45", km = 68, price = 750, late = 2),
            trip(3, dep = "07:12", arr = "07:57", km = 68, price = 750, late = 12),
            trip(5, Mode.PLANE),
            trip(20), // planned
            Trip(date = LocalDate.of(2026, 11, 30), origin = "A", destination = "B", mode = Mode.BUS),
        )
        val s = MonthlyStats.of(trips, month, today)
        assertEquals(3, s.trips)
        assertEquals(2, s.byCategory[Category.TRAIN])
        assertEquals(1, s.byCategory[Category.PLANE])
        assertEquals(78, s.totalMinutes)
        assertEquals(39, s.averageMinutes)
        assertEquals(136, s.km)
        assertEquals(1500, s.spendCents)
        assertEquals(50, s.punctualityPercent)
        assertEquals(14, s.delayMinutes)
    }

    @Test
    fun `empty month`() {
        val s = MonthlyStats.of(emptyList(), month, today)
        assertEquals(0, s.trips)
        assertNull(s.averageMinutes)
        assertNull(s.punctualityPercent)
    }

    @Test
    fun `history covers six months ending with the current one`() {
        val h = MonthlyStats.history(listOf(trip(2), trip(3)), month, today)
        assertEquals(6, h.size)
        assertEquals(YearMonth.of(2026, 7), h.first().first)
        assertEquals(2, h.last().second)
    }

    @Test
    fun `frequent routes need two trips`() {
        val a = trip(2, dep = "07:12", arr = "07:45")
        val b = trip(3, dep = "07:12", arr = "07:45")
        val c = trip(4, dep = "18:00", arr = "18:40")
        val f = frequentRoutes(listOf(a, b, c), today)
        assertEquals(1, f.size)
        assertEquals(LocalDate.of(2026, 12, 3), f.first().date)
    }

    @Test
    fun `durations read well`() {
        assertEquals("33 min", formatDuration(33))
        assertEquals("1 h 50", formatDuration(110))
        assertEquals("2 h", formatDuration(120))
    }
}
