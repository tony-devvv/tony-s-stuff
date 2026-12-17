package it.tratte.geo

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import it.tratte.container
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/** Geofences do not survive a reboot: register them again. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                val app = context.container
                if (app.settings.current().stationRecognition) app.geofencer.sync(true)
            } finally {
                pending.finish()
            }
        }
    }
}
