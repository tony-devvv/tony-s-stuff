package it.tratte.work

import it.tratte.data.TripChange
import it.tratte.domain.LiveInfo
import it.tratte.domain.Mode
import it.tratte.domain.Trip
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant
import java.time.LocalDate

class NotifierTest {

    private val trip = Trip(date = LocalDate.of(2026, 12, 17), origin = "Bologna", destination = "Milano", mode = Mode.TRAIN, trainNumber = "9512")
    private fun live(delay: Int = 0, platform: String? = null, cancelled: Boolean = false) =
        LiveInfo(delay, null, platform, null, cancelled, arrived = false, notRunning = false, lastSeen = null, updatedAt = Instant.EPOCH)
    private fun change(before: LiveInfo?, after: LiveInfo) = TripChange(trip.copy(live = before), trip.copy(live = after))

    @Test
    fun `small delays stay quiet`() = assertNull(Notifier.describe(change(live(0), live(3))))

    @Test
    fun `delay in steps of five`() {
        assertEquals("Ritardo +7 min", Notifier.describe(change(live(0), live(7))))
        assertNull(Notifier.describe(change(live(7), live(9))))
        assertEquals("Ritardo +12 min", Notifier.describe(change(live(7), live(12))))
    }

    @Test
    fun `back on time`() = assertEquals("Di nuovo in orario", Notifier.describe(change(live(8), live(1))))

    @Test
    fun `platform assigned and changed`() {
        assertEquals("Binario 16", Notifier.describe(change(live(), live(platform = "16"))))
        assertEquals("Binario cambiato: 18 (era 16)", Notifier.describe(change(live(platform = "16"), live(platform = "18"))))
    }

    @Test
    fun `cancellation once`() {
        assertEquals("Soppresso", Notifier.describe(change(live(), live(cancelled = true))))
        assertNull(Notifier.describe(change(live(cancelled = true), live(cancelled = true))))
    }
}
