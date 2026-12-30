package io.github.otato.apptiles.ui

import androidx.compose.ui.graphics.ImageBitmap
import io.github.otato.apptiles.data.LauncherApp
import io.github.otato.apptiles.data.TileSettings
import io.github.otato.apptiles.model.PinnedApp
import io.github.otato.apptiles.model.TilePlan

/** 画面に出すアプリ 1 つ。アイコンは読み込み中なら null。 */
data class AppItem(val app: PinnedApp, val label: String, val icon: ImageBitmap?)

/** 並べたアプリの中の位置。[tileNumber] が null なら、どのタイルにも入らない。 */
data class AppPosition(val tileNumber: Int?, val numberInGroup: Int, val index: Int, val lastIndex: Int)

/** 設定の画面の状態。 */
data class SettingsState(
    val isLoading: Boolean,
    /** 並べるアプリ（選んだ順。見つからないアプリは除いてある）。 */
    val pinned: List<AppItem>,
    /** 選べるアプリ（名前の順）。 */
    val allApps: List<AppItem>,
    val appsPerTile: Int,
) {
    val capacity: Int get() = TilePlan.capacity(appsPerTile)

    val split: TilePlan.Split<AppItem> get() = TilePlan.split(pinned, appsPerTile)

    val pinnedApps: Set<PinnedApp> get() = pinned.mapTo(HashSet()) { it.app }

    fun positionOf(app: PinnedApp): AppPosition? {
        val index = pinned.indexOfFirst { it.app == app }
        if (index < 0) return null
        val perTile = TilePlan.normalizeAppsPerTile(appsPerTile)
        return if (index < capacity) {
            AppPosition(tileNumber = index / perTile + 1, numberInGroup = index % perTile + 1, index, pinned.lastIndex)
        } else {
            AppPosition(tileNumber = null, numberInGroup = index - capacity + 1, index, pinned.lastIndex)
        }
    }

    companion object {
        val LOADING = SettingsState(
            isLoading = true,
            pinned = emptyList(),
            allApps = emptyList(),
            appsPerTile = TilePlan.DEFAULT_APPS_PER_TILE,
        )

        /** 保存された設定と、時計に入っているアプリから作る。[launcherApps] が null なら読み込み中。 */
        fun from(
            settings: TileSettings,
            launcherApps: List<LauncherApp>?,
            icons: Map<PinnedApp, ImageBitmap>,
        ): SettingsState {
            if (launcherApps == null) return LOADING.copy(appsPerTile = settings.appsPerTile)
            val byApp = launcherApps.associateBy(LauncherApp::app)
            fun item(app: LauncherApp) = AppItem(app.app, app.label, icons[app.app])
            return SettingsState(
                isLoading = false,
                pinned = settings.apps.mapNotNull { byApp[it] }.map(::item),
                allApps = launcherApps.map(::item),
                appsPerTile = settings.appsPerTile,
            )
        }
    }
}
