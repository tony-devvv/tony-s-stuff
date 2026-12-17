package it.tratte.data.local

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import it.tratte.domain.LiveInfo
import it.tratte.domain.Mode
import it.tratte.domain.Trip
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime

/** Dates are epoch days and times are minutes of the day, so rows sort and query as plain numbers. */
@Entity(tableName = "trips", indices = [Index("epoch_day")])
data class TripEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    @ColumnInfo(name = "epoch_day") val epochDay: Long,
    val origin: String?,
    val destination: String?,
    val mode: String,
    val code: String?,
    @ColumnInfo(name = "train_number") val trainNumber: String?,
    @ColumnInfo(name = "departure_min") val departureMin: Int?,
    @ColumnInfo(name = "arrival_min") val arrivalMin: Int?,
    @ColumnInfo(name = "price_cents") val priceCents: Int?,
    val km: Int?,
    @ColumnInfo(name = "origin_station_id") val originStationId: String?,
    @ColumnInfo(name = "destination_station_id") val destinationStationId: String?,
    @ColumnInfo(name = "final_delay") val finalDelay: Int?,
    @ColumnInfo(name = "needs_lookup") val needsLookup: Boolean,
    @ColumnInfo(name = "live_dep_delay") val liveDepDelay: Int?,
    @ColumnInfo(name = "live_arr_delay") val liveArrDelay: Int?,
    @ColumnInfo(name = "live_dep_platform") val liveDepPlatform: String?,
    @ColumnInfo(name = "live_arr_platform") val liveArrPlatform: String?,
    @ColumnInfo(name = "live_cancelled") val liveCancelled: Boolean,
    @ColumnInfo(name = "live_arrived") val liveArrived: Boolean,
    @ColumnInfo(name = "live_not_running") val liveNotRunning: Boolean,
    @ColumnInfo(name = "live_last_seen") val liveLastSeen: String?,
    @ColumnInfo(name = "live_updated_at") val liveUpdatedAt: Long?,
    @ColumnInfo(name = "created_at") val createdAt: Long,
)

fun TripEntity.toDomain() = Trip(
    id = id,
    date = LocalDate.ofEpochDay(epochDay),
    origin = origin,
    destination = destination,
    mode = runCatching { Mode.valueOf(mode) }.getOrDefault(Mode.OTHER),
    code = code,
    trainNumber = trainNumber,
    departure = departureMin?.let { LocalTime.of(it / 60, it % 60) },
    arrival = arrivalMin?.let { LocalTime.of(it / 60, it % 60) },
    priceCents = priceCents,
    km = km,
    originStationId = originStationId,
    destinationStationId = destinationStationId,
    finalDelay = finalDelay,
    needsLookup = needsLookup,
    live = liveUpdatedAt?.let {
        LiveInfo(
            departureDelay = liveDepDelay ?: 0,
            arrivalDelay = liveArrDelay,
            departurePlatform = liveDepPlatform,
            arrivalPlatform = liveArrPlatform,
            cancelled = liveCancelled,
            arrived = liveArrived,
            notRunning = liveNotRunning,
            lastSeen = liveLastSeen,
            updatedAt = Instant.ofEpochMilli(it),
        )
    },
    createdAt = Instant.ofEpochMilli(createdAt),
)

fun Trip.toEntity() = TripEntity(
    id = id,
    epochDay = date.toEpochDay(),
    origin = origin,
    destination = destination,
    mode = mode.name,
    code = code,
    trainNumber = trainNumber,
    departureMin = departure?.let { it.hour * 60 + it.minute },
    arrivalMin = arrival?.let { it.hour * 60 + it.minute },
    priceCents = priceCents,
    km = km,
    originStationId = originStationId,
    destinationStationId = destinationStationId,
    finalDelay = finalDelay,
    needsLookup = needsLookup,
    liveDepDelay = live?.departureDelay,
    liveArrDelay = live?.arrivalDelay,
    liveDepPlatform = live?.departurePlatform,
    liveArrPlatform = live?.arrivalPlatform,
    liveCancelled = live?.cancelled ?: false,
    liveArrived = live?.arrived ?: false,
    liveNotRunning = live?.notRunning ?: false,
    liveLastSeen = live?.lastSeen,
    liveUpdatedAt = live?.updatedAt?.toEpochMilli(),
    createdAt = createdAt.toEpochMilli(),
)
