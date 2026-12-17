package it.tratte.work

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import it.tratte.container
import it.tratte.widget.TripsWidget
import java.io.IOException
import java.util.concurrent.TimeUnit

/**
 * Every ~15 minutes (the shortest period Android allows): refreshes today's trains, sends alerts for
 * changes and redraws the widget. Makes no request when no train of today is still to come.
 */
class TrainWatchWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result {
        val app = applicationContext.container
        val changes = try {
            app.trips.refresh()
        } catch (e: IOException) {
            return if (runAttemptCount < 2) Result.retry() else Result.success()
        }
        if (app.settings.current().trainAlerts) changes.forEach { Notifier.trainChange(applicationContext, it) }
        TripsWidget.refresh(applicationContext)
        return Result.success()
    }

    companion object {
        private const val NAME = "train-watch"

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<TrainWatchWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, request)
        }
    }
}
