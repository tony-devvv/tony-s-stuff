package it.tratte.data

import it.tratte.data.remote.BoardDto
import it.tratte.data.remote.StationDto
import it.tratte.data.remote.StationInfoDto
import it.tratte.data.remote.TrainDto
import it.tratte.data.remote.TreniApi
import retrofit2.Response
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap

class TrainDataException(message: String) : IOException(message)

/** Network access to train data. A missing train or station is null; any other failure throws. */
class TrainRepository(private val api: TreniApi) {

    private val stationCache = ConcurrentHashMap<String, StationInfoDto>()

    suspend fun train(number: String): TrainDto? = api.train(number).bodyOrNull()

    suspend fun departures(station: String): BoardDto? = api.departures(station).bodyOrNull()

    suspend fun searchStations(query: String): List<StationDto> =
        if (query.trim().length < 2) emptyList() else api.searchStations(query.trim()).bodyOrNull()?.stazioni.orEmpty()

    suspend fun stationInfo(id: String): StationInfoDto? =
        stationCache[id] ?: api.stationInfo(id).bodyOrNull()?.also { stationCache[id] = it }

    /** Estimated rail distance; 0 when it cannot be worked out, so it is not asked again. */
    suspend fun distanceKm(fromId: String, toId: String): Int = api.distance(fromId, toId).bodyOrNull()?.km ?: 0

    private fun <T> Response<T>.bodyOrNull(): T? = when {
        isSuccessful -> body()
        code() == 404 -> null
        else -> throw TrainDataException("HTTP ${code()}")
    }
}
