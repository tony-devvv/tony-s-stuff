package it.tratte.data.local

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

data class Settings(
    val homeStationName: String? = null,
    val homeStationId: String? = null,
    val trainAlerts: Boolean = true,
    val stationRecognition: Boolean = false,
)

private val Context.dataStore by preferencesDataStore(name = "settings")

class SettingsStore(private val context: Context) {
    private object Keys {
        val homeName = stringPreferencesKey("home_station_name")
        val homeId = stringPreferencesKey("home_station_id")
        val alerts = booleanPreferencesKey("train_alerts")
        val geofence = booleanPreferencesKey("station_recognition")
    }

    val settings: Flow<Settings> = context.dataStore.data.map { p ->
        Settings(
            homeStationName = p[Keys.homeName],
            homeStationId = p[Keys.homeId],
            trainAlerts = p[Keys.alerts] ?: true,
            stationRecognition = p[Keys.geofence] ?: false,
        )
    }

    suspend fun current(): Settings = settings.first()

    suspend fun setHomeStation(name: String, id: String) = context.dataStore.edit {
        it[Keys.homeName] = name
        it[Keys.homeId] = id
    }

    suspend fun setTrainAlerts(enabled: Boolean) = context.dataStore.edit { it[Keys.alerts] = enabled }

    suspend fun setStationRecognition(enabled: Boolean) = context.dataStore.edit { it[Keys.geofence] = enabled }
}
