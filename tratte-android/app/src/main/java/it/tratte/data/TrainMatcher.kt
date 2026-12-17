package it.tratte.data

import it.tratte.data.remote.StopDto
import it.tratte.data.remote.TrainDto
import it.tratte.domain.LiveInfo
import it.tratte.domain.Trip
import it.tratte.domain.titleCase
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime

/** Merges what the train data says into a trip: route, times, station ids and, for today, the live state. */
object TrainMatcher {

    fun apply(trip: Trip, train: TrainDto, today: LocalDate, now: Instant): Trip {
        var t = trip
        if (t.origin == null && train.origine != null && train.destinazione != null) {
            t = t.copy(
                origin = titleCase(train.origine),
                destination = titleCase(train.destinazione),
                departure = t.departure ?: train.partenza.toTime(),
                arrival = t.arrival ?: train.arrivo.toTime(),
            )
        }
        val from = findStop(train.fermate, t.origin)
        val to = findStop(train.fermate, t.destination)
        t = t.copy(
            departure = t.departure ?: from?.partenzaProgrammata.toTime(),
            arrival = t.arrival ?: to?.arrivoProgrammato.toTime(),
            originStationId = t.originStationId ?: from?.id,
            destinationStationId = t.destinationStationId ?: to?.id,
            code = if (t.code?.any(Char::isLetter) == true || train.categoria == null) t.code else "${train.categoria} ${t.trainNumber}",
            needsLookup = false,
        )
        if (t.date != today) return t

        val arrived = if (to != null) to.arrivoReale != null else train.arrivato
        return t.copy(
            finalDelay = if (arrived) (to?.ritardo ?: train.ritardo) else t.finalDelay,
            live = LiveInfo(
                departureDelay = from?.ritardo ?: train.ritardo,
                arrivalDelay = to?.ritardo,
                departurePlatform = from?.binario?.trim()?.ifEmpty { null },
                arrivalPlatform = to?.binario?.trim()?.ifEmpty { null },
                cancelled = train.soppresso,
                arrived = arrived,
                notRunning = false,
                lastSeen = train.ultimoRilevamento?.stazione?.let { s ->
                    titleCase(s) + (train.ultimoRilevamento.ora?.let { " ${it.trimStart('0')}" } ?: "")
                },
                updatedAt = now,
            ),
        )
    }

    /** The trip of today whose train is not found today any more: it no longer runs, so it is over. */
    fun notRunning(trip: Trip, now: Instant): Trip = trip.copy(
        needsLookup = false,
        live = LiveInfo(0, null, null, null, cancelled = false, arrived = false, notRunning = true, lastSeen = null, updatedAt = now),
    )

    /** The stop that matches a station name: the whole name first, then a stop that starts with it, then its first word. */
    fun findStop(stops: List<StopDto>, station: String?): StopDto? {
        val name = station?.uppercase()?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val first = name.substringBefore(' ')
        return stops.firstOrNull { it.stazione.uppercase() == name }
            ?: stops.firstOrNull { it.stazione.uppercase().startsWith(name) }
            ?: stops.firstOrNull { it.stazione.uppercase().startsWith(first) }
    }

    private fun String?.toTime(): LocalTime? = this?.let { runCatching { LocalTime.parse(it.padStart(5, '0')) }.getOrNull() }
}
