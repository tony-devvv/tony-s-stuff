package it.tratte.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalTime

class TripParserTest {

    private val today = LocalDate.of(2026, 12, 17) // a Thursday

    @Test
    fun `route with times and code`() {
        val t = TripParser.parse("Bologna 7:12 - Reggio Emilia 7:45 FR 9512", today)
        assertEquals("Bologna", t.origin)
        assertEquals("Reggio Emilia", t.destination)
        assertEquals(LocalTime.of(7, 12), t.departure)
        assertEquals(LocalTime.of(7, 45), t.arrival)
        assertEquals(Mode.TRAIN, t.mode)
        assertEquals("FR 9512", t.code)
        assertEquals("9512", t.trainNumber)
        assertFalse(t.needsLookup)
    }

    @Test
    fun `train number alone needs a lookup`() {
        val t = TripParser.parse("9810", today)
        assertEquals(Mode.TRAIN, t.mode)
        assertEquals("9810", t.trainNumber)
        assertNull(t.origin)
        assertTrue(t.needsLookup)
        assertEquals(today, t.date)
    }

    @Test
    fun `times without a dash split the route`() {
        val t = TripParser.parse("Bologna 6:30 Catania 8:20 aereo", today)
        assertEquals("Bologna", t.origin)
        assertEquals("Catania", t.destination)
        assertEquals(Mode.PLANE, t.mode)
        assertNull(t.trainNumber)
    }

    @Test
    fun `flight code is not a train`() {
        val t = TripParser.parse("Bologna - Londra aereo FR1234", today)
        assertEquals(Mode.PLANE, t.mode)
        assertEquals("FR 1234", t.code)
        assertNull(t.trainNumber)
    }

    @Test
    fun `dates in words and digits`() {
        assertEquals(today.plusDays(1), TripParser.parse("9810 domani", today).date)
        assertEquals(LocalDate.of(2026, 12, 21), TripParser.parse("Bologna - Milano lun", today).date)
        assertEquals(LocalDate.of(2026, 12, 22), TripParser.parse("Bologna - Milano lun 22/12", today).date)
        assertEquals(today, TripParser.parse("Bologna - Milano gio", today).date)
    }

    @Test
    fun `price in both notations`() {
        assertEquals(1250, TripParser.parse("9810 €12,50", today).priceCents)
        assertEquals(1500, TripParser.parse("Bologna - Milano 15€", today).priceCents)
        assertEquals(990, TripParser.parse("Bologna - Milano 9.90 euro", today).priceCents)
    }

    @Test
    fun `from - to wording`() {
        val t = TripParser.parse("da Ferrara a Bologna treno", today)
        assertEquals("Ferrara", t.origin)
        assertEquals("Bologna", t.destination)
        assertEquals(Mode.TRAIN, t.mode)
    }

    @Test
    fun `mode words inside place names are kept`() {
        val t = TripParser.parse("Marina di Ravenna - Bologna bus", today)
        assertEquals("Marina di Ravenna", t.origin)
        assertEquals(Mode.BUS, t.mode)
    }

    @Test
    fun `duration crosses midnight`() {
        val trip = TripParser.parse("Milano 23:10 - Roma 2:05 treno", today).toTrip()
        assertEquals(175, trip.durationMinutes)
    }

    @Test
    fun `title case only for capitals`() {
        assertEquals("Bologna C.le/av", titleCase("BOLOGNA C.LE/AV"))
        assertEquals("Reggio Emilia AV", titleCase("Reggio Emilia AV"))
    }
}
