package it.tratte.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import it.tratte.MainActivity
import it.tratte.container
import it.tratte.domain.Category
import it.tratte.domain.MonthlyStats
import it.tratte.domain.RAIL_ZONE
import it.tratte.domain.Trip
import it.tratte.domain.TripStatus
import it.tratte.domain.TripStatusResolver
import java.time.YearMonth
import java.time.ZonedDateTime
import java.time.format.TextStyle as DateTextStyle
import java.util.Locale

private val Ground = ColorProvider(day = Color(0xFFF4F4F4), night = Color(0xFF0E0E0E))
private val Ink = ColorProvider(day = Color(0xFF111111), night = Color(0xFFF4F4F4))
private val Soft = ColorProvider(day = Color(0xFF555555), night = Color(0xFFB3B3B3))
private val Alert = ColorProvider(day = Color(0xFFC8141C), night = Color(0xFFFF6B70))
private val Train = ColorProvider(day = Color(0xFFD71921), night = Color(0xFFE5262E))
private val Plane = ColorProvider(day = Color(0xFF111111), night = Color(0xFFF4F4F4))
private val Other = ColorProvider(day = Color(0xFFA8A8A8), night = Color(0xFF5E5E5E))

/** The month's count and today's trips with their live state. Redrawn after every data change and every check. */
class TripsWidget : GlanceAppWidget() {

    override val sizeMode = SizeMode.Exact

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val trips = context.container.trips.all()
        val now = ZonedDateTime.now(RAIL_ZONE)
        val today = now.toLocalDate()
        val stats = MonthlyStats.of(trips, YearMonth.from(today), today)
        val todays = trips.filter { it.date == today }.sortedBy { it.departure }
        val next = TripStatusResolver.next(trips, now)
        provideContent { Content(stats, todays.map { it to TripStatusResolver.resolve(it, now) }, next) }
    }

    @Composable
    private fun Content(stats: MonthlyStats, today: List<Pair<Trip, TripStatus>>, next: Trip?) {
        val height = LocalSize.current.height
        val month = stats.month.month.getDisplayName(DateTextStyle.FULL_STANDALONE, Locale.ITALIAN)
        Column(
            GlanceModifier.fillMaxSize().background(Ground).padding(16.dp).cornerRadius(24.dp)
                .clickable(actionStartActivity<MainActivity>()),
        ) {
            Text("Viaggi a $month", style = TextStyle(color = Soft, fontSize = 13.sp), maxLines = 1)
            Text("${stats.trips}", style = TextStyle(color = Ink, fontSize = 34.sp, fontWeight = FontWeight.Bold))
            if (height >= 150.dp) {
                Spacer(GlanceModifier.height(6.dp))
                val rows = today.take(if (height >= 260.dp) 4 else 2)
                if (rows.isEmpty()) {
                    Text(
                        next?.let { "Prossimo: ${it.route}" } ?: "Nessun viaggio oggi",
                        style = TextStyle(color = Soft, fontSize = 13.sp), maxLines = 2,
                    )
                }
                rows.forEach { (trip, status) -> TripLine(trip, status) }
            }
        }
    }

    @Composable
    private fun TripLine(trip: Trip, status: TripStatus) {
        val (label, color) = when (status) {
            is TripStatus.Delayed -> "+${status.minutes}'" to Alert
            TripStatus.Cancelled -> "Soppresso" to Alert
            TripStatus.Travelling -> "In viaggio" to Ink
            TripStatus.Passed -> "Passato" to Soft
            TripStatus.OnTime -> "In orario" to Soft
            else -> (trip.departure?.toString() ?: "") to Soft
        }
        Row(GlanceModifier.fillMaxWidth().padding(vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(
                GlanceModifier.size(8.dp).cornerRadius(4.dp).background(
                    when (trip.mode.category) { Category.TRAIN -> Train; Category.PLANE -> Plane; Category.OTHER -> Other },
                ),
            ) {}
            Spacer(GlanceModifier.width(8.dp))
            Text(
                trip.route,
                style = TextStyle(color = if (status == TripStatus.Passed) Soft else Ink, fontSize = 13.sp, fontWeight = FontWeight.Medium),
                maxLines = 1,
                modifier = GlanceModifier.defaultWeight(),
            )
            Text(label, style = TextStyle(color = color, fontSize = 12.sp), maxLines = 1)
        }
    }

    companion object {
        suspend fun refresh(context: Context) = TripsWidget().updateAll(context)
    }
}

class TripsWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = TripsWidget()
}
