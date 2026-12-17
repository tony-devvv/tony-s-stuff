package it.tratte.ui

import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import it.tratte.ui.board.BoardScreen
import it.tratte.ui.diary.DiaryScreen
import it.tratte.ui.settings.SettingsScreen
import it.tratte.ui.stats.StatsScreen

private object Routes {
    const val DIARY = "diary"
    const val BOARD = "board"
    const val STATS = "stats"
    const val SETTINGS = "settings"
    fun board(station: String?) = if (station == null) BOARD else "$BOARD?station=${Uri.encode(station)}"
}

@Composable
fun AppNavigation(openBoardFor: String?, onBoardOpened: () -> Unit) {
    val nav = rememberNavController()

    LaunchedEffect(openBoardFor) {
        if (openBoardFor != null) {
            nav.navigate(Routes.board(openBoardFor)) { launchSingleTop = true }
            onBoardOpened()
        }
    }

    NavHost(navController = nav, startDestination = Routes.DIARY) {
        composable(Routes.DIARY) {
            DiaryScreen(
                onOpenBoard = { nav.navigate(Routes.board(null)) },
                onOpenStats = { nav.navigate(Routes.STATS) },
                onOpenSettings = { nav.navigate(Routes.SETTINGS) },
            )
        }
        composable(
            route = "${Routes.BOARD}?station={station}",
            arguments = listOf(navArgument("station") { type = NavType.StringType; nullable = true; defaultValue = null }),
        ) {
            BoardScreen(onBack = { nav.popBackStack() })
        }
        composable(Routes.STATS) { StatsScreen(onBack = { nav.popBackStack() }) }
        composable(Routes.SETTINGS) { SettingsScreen(onBack = { nav.popBackStack() }) }
    }
}
