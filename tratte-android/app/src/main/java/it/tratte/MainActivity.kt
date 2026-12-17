package it.tratte

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.mutableStateOf
import it.tratte.ui.AppNavigation
import it.tratte.ui.theme.TratteTheme

class MainActivity : ComponentActivity() {

    /** A station to open on the departures screen, from a station notification. */
    private val boardStation = mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        boardStation.value = intent.getStringExtra(EXTRA_BOARD_STATION)
        setContent {
            TratteTheme {
                AppNavigation(
                    openBoardFor = boardStation.value,
                    onBoardOpened = { boardStation.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra(EXTRA_BOARD_STATION)?.let { boardStation.value = it }
    }

    companion object {
        const val EXTRA_BOARD_STATION = "board_station"
    }
}
