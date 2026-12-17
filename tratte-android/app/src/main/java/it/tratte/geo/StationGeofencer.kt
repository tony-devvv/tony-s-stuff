package it.tratte.geo

import android.Manifest
import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingRequest
import com.google.android.gms.location.LocationServices
import it.tratte.data.TrainRepository
import it.tratte.data.TripRepository
import it.tratte.data.local.SettingsStore
import it.tratte.domain.titleCase

/**
 * Watches the user's own stations: the home station and the ones they leave from most often.
 * A dwell of two minutes inside 250 m counts as being at the station, so passing by does not.
 */
class StationGeofencer(
    private val context: Context,
    private val trains: TrainRepository,
    private val settings: SettingsStore,
    private val trips: TripRepository,
) {
    private val client = LocationServices.getGeofencingClient(context)

    private val pendingIntent: PendingIntent by lazy {
        PendingIntent.getBroadcast(
            context, 0, Intent(context, GeofenceReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
        )
    }

    private fun allowed(): Boolean = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_BACKGROUND_LOCATION)
        .all { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }

    @SuppressLint("MissingPermission") // checked by allowed()
    suspend fun sync(enabled: Boolean) {
        client.removeGeofences(pendingIntent)
        if (!enabled || !allowed()) return

        val fences = stationIds().mapNotNull { id ->
            val station = runCatching { trains.stationInfo(id) }.getOrNull() ?: return@mapNotNull null
            Geofence.Builder()
                .setRequestId(titleCase(station.nome ?: id))
                .setCircularRegion(station.lat, station.lon, RADIUS_METERS)
                .setExpirationDuration(Geofence.NEVER_EXPIRE)
                .setTransitionTypes(Geofence.GEOFENCE_TRANSITION_DWELL)
                .setLoiteringDelay(DWELL_MILLIS)
                .build()
        }
        if (fences.isEmpty()) return
        val request = GeofencingRequest.Builder().setInitialTrigger(0).addGeofences(fences).build()
        client.addGeofences(request, pendingIntent)
    }

    private suspend fun stationIds(): List<String> {
        val home = settings.current().homeStationId
        val frequent = trips.all().mapNotNull { it.originStationId }
            .groupingBy { it }.eachCount()
            .entries.sortedByDescending { it.value }
            .map { it.key }
        return (listOfNotNull(home) + frequent).distinct().take(MAX_STATIONS)
    }

    private companion object {
        const val RADIUS_METERS = 250f
        const val DWELL_MILLIS = 2 * 60 * 1000
        const val MAX_STATIONS = 10
    }
}
