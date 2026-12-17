package it.tratte.data.remote

import kotlinx.serialization.Serializable
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Query

/** The treni-ponte server: an https bridge to ViaggiaTreno. Contract in docs/API.md. */
interface TreniApi {
    @GET("api/treno")
    suspend fun train(@Query("numero") number: String): Response<TrainDto>

    @GET("api/partenze")
    suspend fun departures(@Query("stazione") station: String): Response<BoardDto>

    @GET("api/stazione")
    suspend fun searchStations(@Query("nome") query: String): Response<StationsDto>

    @GET("api/stazione-info")
    suspend fun stationInfo(@Query("id") id: String): Response<StationInfoDto>

    @GET("api/km")
    suspend fun distance(@Query("da") fromId: String, @Query("a") toId: String): Response<KmDto>
}

@Serializable
data class TrainDto(
    val numero: Long? = null,
    val categoria: String? = null,
    val origine: String? = null,
    val destinazione: String? = null,
    val partenza: String? = null,
    val arrivo: String? = null,
    val ritardo: Int = 0,
    val nonPartito: Boolean = false,
    val arrivato: Boolean = false,
    val soppresso: Boolean = false,
    val ultimoRilevamento: LastSeenDto? = null,
    val fermate: List<StopDto> = emptyList(),
)

@Serializable
data class LastSeenDto(val stazione: String? = null, val ora: String? = null)

@Serializable
data class StopDto(
    val stazione: String,
    val id: String? = null,
    val arrivoProgrammato: String? = null,
    val partenzaProgrammata: String? = null,
    val arrivoReale: String? = null,
    val partenzaReale: String? = null,
    val ritardo: Int = 0,
    val binario: String? = null,
)

@Serializable
data class BoardDto(val stazione: String, val id: String, val treni: List<DepartureDto> = emptyList())

@Serializable
data class DepartureDto(
    val numero: Long,
    val categoria: String? = null,
    val destinazione: String? = null,
    val ora: String? = null,
    val ritardo: Int = 0,
    val binario: String? = null,
    val soppresso: Boolean = false,
)

@Serializable
data class StationsDto(val stazioni: List<StationDto> = emptyList())

@Serializable
data class StationDto(val nome: String, val id: String)

@Serializable
data class StationInfoDto(val id: String, val nome: String? = null, val lat: Double, val lon: Double)

@Serializable
data class KmDto(val km: Int)
