package it.tratte.domain

import java.time.LocalDate
import java.time.YearMonth
import kotlin.math.roundToInt

data class MonthlyStats(
    val month: YearMonth,
    val trips: Int,
    val byCategory: Map<Category, Int>,
    val totalMinutes: Int,
    val averageMinutes: Int?,
    val km: Int,
    val spendCents: Int,
    /** Share of tracked arrivals within [ON_TIME_MINUTES], or null when no arrival was tracked. */
    val punctualityPercent: Int?,
    val delayMinutes: Int,
) {
    companion object {
        const val ON_TIME_MINUTES = 5

        /** Counts only trips up to [today]: planned trips are not travelled yet. */
        fun of(trips: List<Trip>, month: YearMonth, today: LocalDate): MonthlyStats {
            val done = trips.filter { YearMonth.from(it.date) == month && !it.date.isAfter(today) }
            val durations = done.mapNotNull { it.durationMinutes }
            val tracked = done.mapNotNull { it.finalDelay }
            return MonthlyStats(
                month = month,
                trips = done.size,
                byCategory = Category.entries.associateWith { c -> done.count { it.mode.category == c } },
                totalMinutes = durations.sum(),
                averageMinutes = durations.takeIf { it.isNotEmpty() }?.average()?.roundToInt(),
                km = done.sumOf { it.km ?: 0 },
                spendCents = done.sumOf { it.priceCents ?: 0 },
                punctualityPercent = tracked.takeIf { it.isNotEmpty() }
                    ?.let { list -> (list.count { it <= ON_TIME_MINUTES } * 100.0 / list.size).roundToInt() },
                delayMinutes = tracked.sumOf { it.coerceAtLeast(0) },
            )
        }

        /** Trips per month for the [count] months up to [month]. */
        fun history(trips: List<Trip>, month: YearMonth, today: LocalDate, count: Int = 6): List<Pair<YearMonth, Int>> =
            (count - 1 downTo 0).map { back ->
                val m = month.minusMonths(back.toLong())
                m to trips.count { YearMonth.from(it.date) == m && !it.date.isAfter(today) }
            }
    }
}

/** Routes travelled at least twice, most frequent first: the same route, mode and times. */
fun frequentRoutes(trips: List<Trip>, today: LocalDate, limit: Int = 3): List<Trip> = trips
    .filter { !it.date.isAfter(today) && it.origin != null }
    .groupBy { listOf(it.origin, it.destination, it.mode, it.code, it.departure, it.arrival) }
    .values
    .filter { it.size >= 2 }
    .sortedWith(compareByDescending<List<Trip>> { it.size }.thenByDescending { group -> group.maxOf { it.date } })
    .take(limit)
    .map { group -> group.maxBy { it.date } }

fun formatDuration(minutes: Int): String =
    if (minutes < 60) "$minutes min" else "${minutes / 60} h" + if (minutes % 60 > 0) " %02d".format(minutes % 60) else ""
