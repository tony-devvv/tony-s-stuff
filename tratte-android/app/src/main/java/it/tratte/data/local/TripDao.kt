package it.tratte.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface TripDao {
    @Query("SELECT * FROM trips ORDER BY epoch_day DESC, departure_min DESC, id DESC")
    fun observeAll(): Flow<List<TripEntity>>

    @Query("SELECT * FROM trips ORDER BY epoch_day DESC, departure_min DESC, id DESC")
    suspend fun all(): List<TripEntity>

    @Query("SELECT * FROM trips WHERE epoch_day = :epochDay")
    suspend fun onDay(epochDay: Long): List<TripEntity>

    /** Trips with a train number that still need their route, times or distance. */
    @Query("SELECT * FROM trips WHERE train_number IS NOT NULL AND (needs_lookup = 1 OR (km IS NULL AND epoch_day >= :fromDay)) LIMIT :limit")
    suspend fun pendingLookups(fromDay: Long, limit: Int): List<TripEntity>

    @Query("SELECT * FROM trips WHERE id = :id")
    suspend fun byId(id: Long): TripEntity?

    @Insert
    suspend fun insert(trip: TripEntity): Long

    @Update
    suspend fun update(trip: TripEntity)

    @Query("DELETE FROM trips WHERE id = :id")
    suspend fun delete(id: Long)
}
