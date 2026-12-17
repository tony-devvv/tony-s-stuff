package it.tratte.work

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import it.tratte.MainActivity
import it.tratte.R
import it.tratte.data.TripChange

object Notifier {
    private const val CHANNEL_TRAINS = "trains"
    private const val CHANNEL_STATIONS = "stations"
    /** Below this a delay is not worth a notification. */
    private const val DELAY_STEP = 5

    fun createChannels(context: Context) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannels(
            listOf(
                NotificationChannel(CHANNEL_TRAINS, context.getString(R.string.channel_trains), NotificationManager.IMPORTANCE_HIGH)
                    .apply { description = context.getString(R.string.channel_trains_desc) },
                NotificationChannel(CHANNEL_STATIONS, context.getString(R.string.channel_stations), NotificationManager.IMPORTANCE_DEFAULT)
                    .apply { description = context.getString(R.string.channel_stations_desc) },
            ),
        )
    }

    /** What changed for the traveller since the last check, or null when nothing worth telling. */
    fun describe(change: TripChange): String? {
        val before = change.before.live
        val after = change.after.live ?: return null
        val parts = buildList {
            if (after.cancelled && before?.cancelled != true) add("Soppresso")
            if (!after.cancelled) {
                val old = before?.departureDelay ?: 0
                if (after.departureDelay >= DELAY_STEP && after.departureDelay - old >= DELAY_STEP) add("ritardo +${after.departureDelay} min")
                if (old >= DELAY_STEP && after.departureDelay < DELAY_STEP) add("di nuovo in orario")
                val oldPlatform = before?.departurePlatform
                val newPlatform = after.departurePlatform
                if (newPlatform != null && newPlatform != oldPlatform) {
                    add(if (oldPlatform == null) "binario $newPlatform" else "binario cambiato: $newPlatform (era $oldPlatform)")
                }
            }
        }
        return parts.takeIf { it.isNotEmpty() }?.joinToString(" · ")?.replaceFirstChar(Char::uppercaseChar)
    }

    fun trainChange(context: Context, change: TripChange) {
        val text = describe(change) ?: return
        val trip = change.after
        val title = listOfNotNull(trip.code, trip.departure?.toString()).joinToString(" ") + " · " + trip.route
        notify(context, trip.id.toInt(), CHANNEL_TRAINS, title, text, openApp(context, null))
    }

    fun station(context: Context, stationName: String) {
        notify(
            context, stationName.hashCode(), CHANNEL_STATIONS,
            context.getString(R.string.notif_station_title, stationName),
            context.getString(R.string.notif_station_text),
            openApp(context, stationName),
        )
    }

    private fun openApp(context: Context, boardStation: String?): PendingIntent {
        val intent = Intent(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .apply { boardStation?.let { putExtra(MainActivity.EXTRA_BOARD_STATION, it) } }
        return PendingIntent.getActivity(context, boardStation.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun notify(context: Context, id: Int, channel: String, title: String, text: String, tap: PendingIntent) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return
        val notification = NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ContextCompat.getColor(context, R.color.accent))
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(tap)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .build()
        NotificationManagerCompat.from(context).notify(id, notification)
    }
}
