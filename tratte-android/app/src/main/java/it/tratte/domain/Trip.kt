package it.tratte.domain

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

/** Italian rail runs on Rome time; every train time in the app is read in this zone. */
val RAIL_ZONE: ZoneId = ZoneId.of("Europe/Rome")

enum class Mode(val label: String) {
    TRAIN("Treno"), PLANE("Aereo"), BUS("Bus"), CAR("Auto"), SHIP("Nave"), OTHER("Altro");

    val category: Category
        get() = when (this) {
            TRAIN -> Category.TRAIN
            PLANE -> Category.PLANE
            else -> Category.OTHER
        }
}

enum class Category(val label: String) { TRAIN("Treno"), PLANE("Aereo"), OTHER("Altro") }

/** What the train data said at the last check. Only kept for trips of today. */
data class LiveInfo(
    val departureDelay: Int,
    val arrivalDelay: Int?,
    val departurePlatform: String?,
    val arrivalPlatform: String?,
    val cancelled: Boolean,
    val arrived: Boolean,
    val notRunning: Boolean,
    val lastSeen: String?,
    val updatedAt: Instant,
)

data class Trip(
    val id: Long = 0,
    val date: LocalDate,
    val origin: String?,
    val destination: String?,
    val mode: Mode,
    val code: String? = null,
    val trainNumber: String? = null,
    val departure: LocalTime? = null,
    val arrival: LocalTime? = null,
    val priceCents: Int? = null,
    val km: Int? = null,
    val originStationId: String? = null,
    val destinationStationId: String? = null,
    /** Arrival delay in minutes, recorded once the train has arrived. */
    val finalDelay: Int? = null,
    /** The train still has to be looked up (route or times missing). */
    val needsLookup: Boolean = false,
    val live: LiveInfo? = null,
    val createdAt: Instant = Instant.now(),
) {
    val route: String
        get() = when {
            origin != null && destination != null -> "$origin → $destination"
            origin != null -> origin
            code != null -> "${mode.label} $code"
            else -> mode.label
        }

    /** Minutes from departure to arrival; an arrival before the departure is on the next day. */
    val durationMinutes: Int?
        get() {
            val dep = departure ?: return null
            val arr = arrival ?: return null
            val minutes = Math.floorMod(arr.toSecondOfDay() / 60 - dep.toSecondOfDay() / 60, 24 * 60)
            return minutes.takeIf { it > 0 }
        }
}
