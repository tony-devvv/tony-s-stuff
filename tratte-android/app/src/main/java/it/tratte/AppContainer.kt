package it.tratte

import android.content.Context
import it.tratte.data.TrainRepository
import it.tratte.data.TripRepository
import it.tratte.data.local.SettingsStore
import it.tratte.data.local.TratteDatabase
import it.tratte.data.remote.TreniApi
import it.tratte.geo.StationGeofencer
import it.tratte.widget.TripsWidget
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.util.concurrent.TimeUnit

/** Builds the app's single instances once. Small enough that a DI framework would add more than it saves. */
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    private val json = Json { ignoreUnknownKeys = true; explicitNulls = false }

    private val http = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .addInterceptor { chain ->
            chain.proceed(chain.request().newBuilder().header("User-Agent", "Tratte-Android/${BuildConfig.VERSION_NAME}").build())
        }
        .build()

    private val api: TreniApi = Retrofit.Builder()
        .baseUrl(BuildConfig.API_BASE_URL)
        .client(http)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()
        .create(TreniApi::class.java)

    val database: TratteDatabase = TratteDatabase.create(appContext)
    val settings = SettingsStore(appContext)
    val trains = TrainRepository(api)
    val trips = TripRepository(database.tripDao(), trains, onChanged = { TripsWidget.refresh(appContext) })
    val geofencer = StationGeofencer(appContext, trains, settings, trips)
}
