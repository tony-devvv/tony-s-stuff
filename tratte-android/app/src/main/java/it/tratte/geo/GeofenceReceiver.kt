package it.tratte.geo

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.google.android.gms.location.Geofence
import com.google.android.gms.location.GeofencingEvent
import it.tratte.container
import it.tratte.domain.RAIL_ZONE
import it.tratte.work.Notifier
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime
import kotlin.math.abs

/** At one of the user's stations: suggests logging the trip, unless one from there is already logged for now. */
class GeofenceReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val event = GeofencingEvent.fromIntent(intent) ?: return
        if (event.hasError() || event.geofenceTransition != Geofence.GEOFENCE_TRANSITION_DWELL) return
        val stations = event.triggeringGeofences.orEmpty().map { it.requestId }
        if (stations.isEmpty()) return

        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val app = context.container
                if (!app.settings.current().stationRecognition) return@launch
                val today = LocalDate.now(RAIL_ZONE)
                val now = LocalTime.now(RAIL_ZONE)
                val logged = app.trips.all().filter { it.date == today }
                stations.forEach { station ->
                    val first = station.substringBefore(' ').lowercase()
                    val already = logged.any { trip ->
                        trip.origin?.lowercase()?.startsWith(first) == true &&
                            (trip.departure == null || abs(trip.departure.toSecondOfDay() - now.toSecondOfDay()) < 90 * 60)
                    }
                    if (!already) Notifier.station(context, station)
                }
            } finally {
                pending.finish()
            }
        }
    }
}
