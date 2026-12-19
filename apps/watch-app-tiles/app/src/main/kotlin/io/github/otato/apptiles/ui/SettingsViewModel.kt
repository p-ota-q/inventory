package io.github.otato.apptiles.ui

import android.app.Application
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.github.otato.apptiles.data.AppIconBitmaps
import io.github.otato.apptiles.data.InstalledApps
import io.github.otato.apptiles.data.LauncherApp
import io.github.otato.apptiles.data.TileSettingsRepository
import io.github.otato.apptiles.model.PinnedApp
import io.github.otato.apptiles.model.PinnedAppsEdits
import io.github.otato.apptiles.model.TilePlan
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** 設定の画面: 並べるアプリを選び、並べ替え、外す。書き換えはすぐ保存し、タイルにも描き直しを頼む。 */
class SettingsViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = TileSettingsRepository(application)
    private val installedApps = InstalledApps(application)
    private val launcherApps = MutableStateFlow<List<LauncherApp>?>(null)
    private val icons = MutableStateFlow<Map<PinnedApp, ImageBitmap>>(emptyMap())
    private val iconSizePx = (LIST_ICON_DP * application.resources.displayMetrics.density).roundToInt()

    val state: StateFlow<SettingsState> =
        combine(repository.settings, launcherApps, icons, SettingsState::from)
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), SettingsState.LOADING)

    /** 時計に入っているアプリを読み直す（画面に戻るたび。入れたり消したりしたアプリを拾う）。 */
    fun refreshInstalledApps() {
        viewModelScope.launch {
            val apps = withContext(Dispatchers.IO) { installedApps.launcherApps() }
            launcherApps.value = apps
            loadIcons(apps)
        }
    }

    fun toggle(app: PinnedApp) = edit { apps, limit -> PinnedAppsEdits.toggle(apps, app, limit) }

    fun move(app: PinnedApp, delta: Int) = edit { apps, _ -> PinnedAppsEdits.move(apps, app, delta) }

    fun remove(app: PinnedApp) = edit { apps, _ -> PinnedAppsEdits.remove(apps, app) }

    fun cycleAppsPerTile() {
        val next = TilePlan.nextAppsPerTile(state.value.appsPerTile)
        viewModelScope.launch { repository.setAppsPerTile(next) }
    }

    private fun edit(transform: (apps: List<PinnedApp>, limit: Int) -> List<PinnedApp>) {
        // 読み込みが終わるまでは、何が見つからないアプリかわからないので書き換えない
        val present = launcherApps.value?.mapTo(HashSet(), LauncherApp::app) ?: return
        val limit = state.value.capacity
        viewModelScope.launch {
            repository.updateApps { current -> transform(PinnedAppsEdits.keepOnly(current, present), limit) }
        }
    }

    private suspend fun loadIcons(apps: List<LauncherApp>) {
        val pinned = state.value.pinnedApps
        // 並べているアプリのアイコンから先に読む
        val missing = apps.filter { it.app !in icons.value }.sortedByDescending { it.app in pinned }
        missing.chunked(ICON_BATCH).forEach { batch ->
            val loaded = withContext(Dispatchers.IO) {
                batch.mapNotNull { app ->
                    installedApps.loadIcon(app.app)?.let { drawable ->
                        app.app to AppIconBitmaps.circle(drawable, iconSizePx).asImageBitmap()
                    }
                }.toMap()
            }
            icons.update { it + loaded }
        }
    }

    private companion object {
        /** 一覧のアイコンの大きさ（Material 3 のボタンの大きいアイコンと同じ）。 */
        const val LIST_ICON_DP = 32f

        /** アイコンを読み込む単位。全部を待たず、少しずつ画面に出す。 */
        const val ICON_BATCH = 12
    }
}
