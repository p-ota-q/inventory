package io.github.otato.apptiles.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.navigation3.rememberSwipeDismissableSceneStrategy
import io.github.otato.apptiles.model.PinnedApp
import io.github.otato.apptiles.tile.AppsTileService
import kotlinx.serialization.Serializable

/** 設定の画面。ランチャーの「アプリタイル」と、タイルの「選ぶ」「設定」から開く。 */
class MainActivity : ComponentActivity() {
    private val viewModel: SettingsViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { AppTilesApp(viewModel) }
    }

    override fun onResume() {
        super.onResume()
        // 入れたアプリ・消したアプリを拾い、タイルも描き直す（消したアプリのアイコンを残さない）
        viewModel.refreshInstalledApps()
        AppsTileService.requestUpdateAll(this)
    }
}

// 画面の移動の行き先。プロセスが止まっても戻れるように、保存できる形にする
@Serializable
private data object HomeKey : NavKey

@Serializable
private data object PickerKey : NavKey

@Serializable
private data class EditKey(val packageName: String, val activityName: String) : NavKey {
    val app: PinnedApp get() = PinnedApp(packageName, activityName)
}

@Composable
private fun AppTilesApp(viewModel: SettingsViewModel) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    AppTilesTheme {
        AppScaffold {
            val backStack = rememberNavBackStack(HomeKey)
            NavDisplay(
                backStack = backStack,
                // 右へのスワイプで前の画面に戻る（Wear OS の決まり）
                sceneStrategies = listOf(rememberSwipeDismissableSceneStrategy()),
                entryProvider = entryProvider {
                    entry<HomeKey> {
                        HomeScreen(
                            state = state,
                            onChooseApps = { backStack.add(PickerKey) },
                            onOpenApp = { backStack.add(EditKey(it.packageName, it.activityName)) },
                            onCycleAppsPerTile = viewModel::cycleAppsPerTile,
                        )
                    }
                    entry<PickerKey> {
                        PickerScreen(
                            state = state,
                            onToggle = viewModel::toggle,
                            onDone = { backStack.removeLastOrNull() },
                        )
                    }
                    entry<EditKey> { key ->
                        EditScreen(
                            state = state,
                            app = key.app,
                            onMove = viewModel::move,
                            onRemove = viewModel::remove,
                            onGone = { if (backStack.lastOrNull() == key) backStack.removeLastOrNull() },
                        )
                    }
                },
            )
        }
    }
}
