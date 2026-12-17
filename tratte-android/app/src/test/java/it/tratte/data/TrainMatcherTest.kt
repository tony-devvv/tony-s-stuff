package it.tratte.data

import it.tratte.data.remote.LastSeenDto
import it.tratte.data.remote.StopDto
import it.tratte.data.remote.TrainDto
import it.tratte.domain.Mode
import it.tratte.domain.Trip
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime

class TrainMatcherTest {

    private val today = LocalDate.of(2026, 12, 17)
    private val train = TrainDto(
        numero = 9512, categoria = "FR", origine = "ROMA TERMINI", destinazione = "MILANO CENTRALE",
        partenza = "07:04", arrivo = "10:51", ritardo = 5, arrivato = false,
        ultimoRilevamento = LastSeenDto("REGGIO EMILIA AV MEDIOPADANA", "10:03"),
        fermate = listOf(
            StopDto("ROMA TERMINI", "S08409", partenzaProgrammata = "07:04", binario = "2"),
            StopDto("BOLOGNA C.LE/AV", "S05046", arrivoProgrammato = "09:33", partenzaProgrammata = "09:36", arrivoReale = "09:37", ritardo = 7, binario = "16"),
            StopDto("REGGIO EMILIA AV MEDIOPADANA", "S05254", arrivoProgrammato = "09:58", partenzaProgrammata = "10:00", arrivoReale = "10:03", ritardo = 9, binario = "1"),
            StopDto("MILANO ROGOREDO", "S01820", arrivoProgrammato = "10:39", ritardo = 6),
            StopDto("MILANO CENTRALE", "S01700", arrivoProgrammato = "10:51", ritardo = 5, binario = "17"),
        ),
    )

    @Test
    fun `bare number takes the whole route of the train`() {
        val trip = Trip(date = today, origin = null, destination = null, mode = Mode.TRAIN, code = "9512", trainNumber = "9512", needsLookup = true)
        val t = TrainMatcher.apply(trip, train, today, Instant.EPOCH)
        assertEquals("Roma Termini", t.origin)
        assertEquals("Milano Centrale", t.destination)
        assertEquals("S01700", t.destinationStationId)
        assertEquals(LocalTime.of(7, 4), t.departure)
        assertEquals("FR 9512", t.code)
        assertEquals(false, t.needsLookup)
        assertNull(t.finalDelay)
    }

    @Test
    fun `part of the route uses its own stops`() {
        val trip = Trip(date = today, origin = "Bologna", destination = "Reggio Emilia", mode = Mode.TRAIN, code = "9512", trainNumber = "9512")
        val t = TrainMatcher.apply(trip, train, today, Instant.EPOCH)
        assertEquals(LocalTime.of(9, 36), t.departure)
        assertEquals(LocalTime.of(9, 58), t.arrival)
        assertEquals("16", t.live?.departurePlatform)
        assertEquals(7, t.live?.departureDelay)
        assertTrue(t.live!!.arrived)
        assertEquals(9, t.finalDelay)
        assertEquals("Reggio Emilia Av Mediopadana 10:03", t.live?.lastSeen)
    }

    @Test
    fun `whole name wins over a shared first word`() {
        assertEquals("S01700", TrainMatcher.findStop(train.fermate, "Milano Centrale")?.id)
        assertEquals("S01820", TrainMatcher.findStop(train.fermate, "Milano")?.id)
    }

    @Test
    fun `other days get no live state`() {
        val trip = Trip(date = today.plusDays(1), origin = "Bologna", destination = "Reggio Emilia", mode = Mode.TRAIN, trainNumber = "9512")
        assertNull(TrainMatcher.apply(trip, train, today, Instant.EPOCH).live)
    }
}
