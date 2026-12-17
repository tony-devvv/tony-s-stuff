package it.tratte.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(entities = [TripEntity::class], version = 1, exportSchema = true)
abstract class TratteDatabase : RoomDatabase() {
    abstract fun tripDao(): TripDao

    companion object {
        fun create(context: Context): TratteDatabase =
            Room.databaseBuilder(context, TratteDatabase::class.java, "tratte.db").build()
    }
}
