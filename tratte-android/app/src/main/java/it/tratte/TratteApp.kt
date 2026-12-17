package it.tratte

import android.app.Application
import android.content.Context
import it.tratte.work.Notifier
import it.tratte.work.TrainWatchWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class TratteApp : Application() {
    lateinit var container: AppContainer
        private set

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        Notifier.createChannels(this)
        TrainWatchWorker.schedule(this)
        // Keeps the watched stations in step with the latest trips.
        scope.launch {
            if (container.settings.current().stationRecognition) runCatching { container.geofencer.sync(true) }
        }
    }
}

val Context.container: AppContainer
    get() = (applicationContext as TratteApp).container
