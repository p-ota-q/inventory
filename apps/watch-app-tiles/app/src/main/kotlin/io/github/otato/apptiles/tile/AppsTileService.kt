package io.github.otato.apptiles.tile

import android.app.PendingIntent
import android.content.Context
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.TimelineBuilders.Timeline
import androidx.wear.protolayout.material3.MaterialScope
import androidx.wear.protolayout.modifiers.clickable
import androidx.wear.tiles.Material3TileService
import androidx.wear.tiles.RequestBuilders.TileRequest
import androidx.wear.tiles.TileBuilders.Tile
import androidx.wear.tiles.TileService
import androidx.wear.tiles.tile
import io.github.otato.apptiles.R
import io.github.otato.apptiles.data.AppIconBitmaps
import io.github.otato.apptiles.data.InstalledApps
import io.github.otato.apptiles.data.LauncherApp
import io.github.otato.apptiles.data.TileSettings
import io.github.otato.apptiles.data.TileSettingsRepository
import io.github.otato.apptiles.model.PinnedApp
import io.github.otato.apptiles.model.TilePlan
import io.github.otato.apptiles.ui.MainActivity
import kotlin.math.roundToInt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext

/**
 * よく使うアプリを並べるタイル。[tileIndex] 番目（0 から）のタイルを描く。
 *
 * 同じタイルは 1 枚しか足せないので、枚数の分だけサブクラスを作り、マニフェストに並べる。
 * 描き直すのは、設定を変えたとき（[requestUpdateAll]）だけ。時間で古くなる中身はない。
 */
abstract class AppsTileService(private val tileIndex: Int) : Material3TileService() {

    override suspend fun MaterialScope.tileResponse(requestParams: TileRequest): Tile {
        // PackageManager とファイルの読み込みは、メインスレッドの外で。レイアウトはメインスレッドで組む（ProtoLayoutScope の決まり）
        val settings = withContext(Dispatchers.IO) { TileSettingsRepository(this@AppsTileService).settings.first() }
        val iconSizeDp = AppsTileDimensions.iconSizeDp(
            screenWidthDp = deviceConfiguration.screenWidthDp,
            screenHeightDp = deviceConfiguration.screenHeightDp,
            rowCount = TilePlan.rows(settings.appsPerTile).size,
        )
        val iconSizePx = (iconSizeDp * deviceConfiguration.screenDensity).roundToInt()
        val icons = withContext(Dispatchers.IO) { loadIcons(settings, iconSizePx) }

        val layout = if (icons.isEmpty()) {
            emptyTileLayout(
                message = if (tileIndex == 0) {
                    getString(R.string.tile_empty_first)
                } else {
                    getString(R.string.tile_empty_rest, tileIndex)
                },
                buttonLabel = getString(if (tileIndex == 0) R.string.tile_choose else R.string.tile_settings),
                openSettings = clickable(openSettingsAction(), id = "open_settings"),
            )
        } else {
            appsTileLayout(
                entries = icons.mapIndexed { index, icon ->
                    TileAppEntry(
                        label = icon.label,
                        iconPng = icon.png,
                        iconSizePx = iconSizePx,
                        onClick = protoLayoutScope.clickable(
                            pendingIntent = launchPendingIntent(icon.app),
                            id = "app_$index",
                            // PendingIntent を送れない古いタイルの描き手では、画面を名指しで開く
                            fallbackAction = launchAction(icon.app),
                        ),
                    )
                },
                iconSizeDp = iconSizeDp,
            )
        }
        return tile(timeline = Timeline.fromLayoutElement(layout))
    }

    private fun loadIcons(settings: TileSettings, iconSizePx: Int): List<LoadedIcon> {
        val installedApps = InstalledApps(this)
        val launcherApps = installedApps.launcherApps().associateBy(LauncherApp::app)
        // アンインストールされたアプリは飛ばし、後ろのアプリを詰める（設定の画面の並びと同じ）
        val present = settings.apps.mapNotNull { launcherApps[it] }
        return TilePlan.itemsForTile(present, settings.appsPerTile, tileIndex).mapNotNull { app ->
            val icon = installedApps.loadIcon(app.app) ?: return@mapNotNull null
            LoadedIcon(app.app, app.label, AppIconBitmaps.png(AppIconBitmaps.circle(icon, iconSizePx)))
        }
    }

    private fun launchPendingIntent(app: PinnedApp): PendingIntent =
        PendingIntent.getActivity(
            this,
            // 開く画面が違えば別の PendingIntent になるので、番号はすべて 0 でよい
            0,
            InstalledApps.launchIntent(app),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    private fun launchAction(app: PinnedApp): ActionBuilders.LaunchAction =
        launchActivity(app.packageName, app.activityName)

    private fun openSettingsAction(): ActionBuilders.LaunchAction =
        launchActivity(packageName, MainActivity::class.java.name)

    private class LoadedIcon(val app: PinnedApp, val label: String, val png: ByteArray)

    companion object {
        /** マニフェストに並べたタイルのサービス。順番がタイルの番号。 */
        private val allServices: List<Class<out AppsTileService>> = listOf(
            AppsTile1Service::class.java,
            AppsTile2Service::class.java,
            AppsTile3Service::class.java,
        )

        init {
            check(allServices.size == TilePlan.TILE_COUNT) { "タイルのサービスの数と TilePlan.TILE_COUNT が合わない" }
        }

        /** すべてのタイルに、描き直しを頼む（足していないタイルには何も起きない）。 */
        fun requestUpdateAll(context: Context) {
            val updater = TileService.getUpdater(context)
            allServices.forEach { updater.requestUpdate(it) }
        }

        private fun launchActivity(packageName: String, className: String): ActionBuilders.LaunchAction =
            ActionBuilders.LaunchAction.Builder()
                .setAndroidActivity(
                    ActionBuilders.AndroidActivity.Builder()
                        .setPackageName(packageName)
                        .setClassName(className)
                        .build(),
                )
                .build()
    }
}

class AppsTile1Service : AppsTileService(tileIndex = 0)

class AppsTile2Service : AppsTileService(tileIndex = 1)

class AppsTile3Service : AppsTileService(tileIndex = 2)
