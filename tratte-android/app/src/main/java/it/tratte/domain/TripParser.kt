package it.tratte.domain

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.temporal.TemporalAdjusters
import kotlin.math.roundToInt

/** A trip as typed by the user, before any train data is looked up. */
data class ParsedTrip(
    val date: LocalDate,
    val origin: String?,
    val destination: String?,
    val mode: Mode,
    val code: String?,
    val trainNumber: String?,
    val departure: LocalTime?,
    val arrival: LocalTime?,
    val priceCents: Int?,
) {
    /** Route or times are missing and a train number can fill them. */
    val needsLookup: Boolean get() = trainNumber != null && (origin == null || departure == null)

    fun toTrip() = Trip(
        date = date, origin = origin, destination = destination, mode = mode, code = code,
        trainNumber = trainNumber, departure = departure, arrival = arrival, priceCents = priceCents,
        needsLookup = needsLookup,
    )
}

/**
 * Reads one free line such as "Bologna 7:12 - Reggio Emilia 7:45 FR 9512 domani €12,50" or just "9810".
 * Each piece is optional and can come in any order; what is recognised is cut out, what is left is the route.
 */
object TripParser {

    private val modeWords = listOf(
        Mode.PLANE to "aereo|aerei|volo|voli|flight|plane|ryanair|easyjet|wizz|wizzair|vueling",
        Mode.TRAIN to "treno|treni|train|frecciarossa|frecciargento|freccia|italo|regionale|intercity|tper|trenord",
        Mode.BUS to "bus|autobus|pullman|flixbus|corriera",
        Mode.CAR to "auto|macchina|car|blablacar|taxi",
        Mode.SHIP to "nave|traghetto|ferry|aliscafo",
    ).map { (mode, words) -> mode to Regex("""(?<=\s)($words)(?=\s)""", RegexOption.IGNORE_CASE) }

    private val trainPrefixes = setOf("FR", "FA", "FB", "IC", "ICN", "REG", "RV", "R", "EC", "EN", "IT")
    private val flightPrefixes = setOf("AZ", "U2", "W6", "VY", "LH", "AF", "KL", "BA", "EZY", "RYR", "FR")

    private val price = Regex("""(?<=\s)(?:€\s?(\d{1,4}(?:[.,]\d{1,2})?)|(\d{1,4}(?:[.,]\d{1,2})?)\s?(?:€|eur|euro))(?=\s)""", RegexOption.IGNORE_CASE)
    private val dayMonth = Regex("""(?<=\s)(\d{1,2})/(\d{1,2})(?:/(\d{2,4}))?(?=\s)""")
    private val relativeDay = Regex("""(?<=\s)(oggi|ieri|domani|dopodomani)(?=\s)""", RegexOption.IGNORE_CASE)
    private val weekday = Regex("""(?<=\s)(lun(?:ed[iì])?|mar(?:ted[iì])?|mer(?:coled[iì])?|gio(?:ved[iì])?|ven(?:erd[iì])?|sab(?:ato)?|dom(?:enica)?)\.?(?=\s)""", RegexOption.IGNORE_CASE)
    private val code = Regex("""(?<=\s)([A-Za-z]{1,3})\s?(\d{2,5})(?=\s)""")
    private val bareNumber = Regex("""(?<=\s)(\d{3,5})(?=\s)""")
    private val time = Regex("""(?<=\s)([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s)""")
    private val arrow = Regex("""\s*(→|->|>|–|—)\s*""")
    private val spacedDash = Regex("""\s+-\s+""")
    private val fromTo = Regex("""^(?:da\s+)?(.+?)\s+a\s+(.+)$""", RegexOption.IGNORE_CASE)

    fun parse(text: String, today: LocalDate): ParsedTrip {
        var s = " " + text.replace(Regex("\\s+"), " ").trim() + " "
        fun cut(match: MatchResult) { s = s.replaceRange(match.range, " ") }

        val priceCents = price.find(s)?.let { m ->
            cut(m)
            ((m.groupValues[1].ifEmpty { m.groupValues[2] }).replace(',', '.').toDouble() * 100).roundToInt()
        }

        var date = today
        val explicitDate = dayMonth.find(s)?.let { m ->
            cut(m)
            val year = m.groupValues[3].takeIf { it.isNotEmpty() }?.toInt()?.let { if (it < 100) 2000 + it else it } ?: today.year
            runCatching { LocalDate.of(year, m.groupValues[2].toInt(), m.groupValues[1].toInt()) }.getOrNull()
        }
        if (explicitDate != null) date = explicitDate
        relativeDay.find(s)?.let { m ->
            cut(m)
            date = today.plusDays(
                when (m.value.lowercase()) { "ieri" -> -1L; "domani" -> 1L; "dopodomani" -> 2L; else -> 0L },
            )
        }
        weekday.find(s)?.let { m ->
            cut(m)
            if (explicitDate == null) date = today.with(TemporalAdjusters.nextOrSame(dayOf(m.groupValues[1])))
        }

        var mode = Mode.OTHER
        for ((candidate, regex) in modeWords) {
            val m = regex.find(s) ?: continue
            mode = candidate
            cut(m)
            break
        }

        var codeText: String? = null
        code.findAll(s).firstOrNull { it.groupValues[1].uppercase() in trainPrefixes || it.groupValues[1].uppercase() in flightPrefixes }?.let { m ->
            cut(m)
            val prefix = m.groupValues[1].uppercase()
            codeText = "$prefix ${m.groupValues[2]}"
            if (mode == Mode.OTHER) mode = if (prefix in trainPrefixes) Mode.TRAIN else Mode.PLANE
        }
        if (codeText == null && (mode == Mode.TRAIN || mode == Mode.OTHER)) {
            bareNumber.find(s)?.let { m ->
                cut(m)
                codeText = m.groupValues[1]
                mode = Mode.TRAIN
            }
        }

        val times = time.findAll(s).toList()
        val departure = times.getOrNull(0)?.toTime()
        val arrival = times.getOrNull(1)?.toTime()

        val (origin, destination) = if (times.size >= 2) {
            val a = clean(s.substring(0, times[0].range.first))
            val b = clean(s.substring(times[0].range.last + 1, times[1].range.first)).ifEmpty { clean(s.substring(times[1].range.last + 1)) }
            if (a.isNotEmpty() && b.isNotEmpty()) a to b else splitRoute("$a $b")
        } else {
            var rest = s
            times.firstOrNull()?.let { rest = rest.removeRange(it.range) }
            splitRoute(rest)
        }

        val trainNumber = if (mode == Mode.TRAIN) codeText?.filter(Char::isDigit) else null
        return ParsedTrip(
            date = date,
            origin = origin?.let(::titleCase),
            destination = destination?.let(::titleCase),
            mode = mode,
            code = codeText,
            trainNumber = trainNumber,
            departure = departure,
            arrival = arrival,
            priceCents = priceCents,
        )
    }

    private fun MatchResult.toTime() = LocalTime.of(groupValues[1].toInt(), groupValues[2].toInt())

    private fun clean(z: String) = z.trim()
        .trim('-', '–', '—', '→', '>', ',', ' ')
        .replace(Regex("""^da\s+""", RegexOption.IGNORE_CASE), "")
        .replace(Regex("""\s+(a|per)$""", RegexOption.IGNORE_CASE), "")
        .trim()

    private fun splitRoute(raw: String): Pair<String?, String?> {
        var r = clean(raw.replace(Regex("\\s+"), " "))
        if (r.isEmpty()) return null to null
        fromTo.find(r)?.let { return clean(it.groupValues[1]) to clean(it.groupValues[2]) }
        r = r.replace(arrow, " → ").replace(spacedDash, " → ")
        if ("→" !in r && r.count { it == '-' } == 1) r = r.replace(Regex("""\s*-\s*"""), " → ")
        val parts = r.split(" → ").map(::clean).filter { it.isNotEmpty() }
        return when (parts.size) {
            0 -> null to null
            1 -> parts[0] to null
            else -> parts.first() to parts.last()
        }
    }

    private fun dayOf(word: String): DayOfWeek = when (word.take(3).lowercase()) {
        "lun" -> DayOfWeek.MONDAY
        "mar" -> DayOfWeek.TUESDAY
        "mer" -> DayOfWeek.WEDNESDAY
        "gio" -> DayOfWeek.THURSDAY
        "ven" -> DayOfWeek.FRIDAY
        "sab" -> DayOfWeek.SATURDAY
        else -> DayOfWeek.SUNDAY
    }
}

/** "BOLOGNA C.LE/AV" -> "Bologna C.le/av"; text already in mixed case is kept as typed. */
fun titleCase(text: String): String {
    val t = text.replace(Regex("\\s+"), " ").trim()
    if (t.any(Char::isLowerCase)) return t
    return t.lowercase().split(' ').joinToString(" ") { w -> w.replaceFirstChar(Char::uppercaseChar) }
}
