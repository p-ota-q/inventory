package io.github.otato.apptiles.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import io.github.otato.apptiles.model.PinnedApp
import io.github.otato.apptiles.model.PinnedAppsCodec
import io.github.otato.apptiles.model.TilePlan
import io.github.otato.apptiles.tile.AppsTileService
import java.io.IOException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

/** 設定の画面とタイルが読む、並べるアプリの設定。 */
data class TileSettings(
    /** 並べるアプリ（選んだ順）。見つからなくなったアプリが残っていることがある。 */
    val apps: List<PinnedApp> = emptyList(),
    /** 1 枚のタイルに並べる数。 */
    val appsPerTile: Int = TilePlan.DEFAULT_APPS_PER_TILE,
)

// アプリの中で 1 つだけ作る（DataStore は同じファイルに 2 つ作ると壊れる）。設定の画面とタイルのサービスは同じプロセスで動く
private val Context.tileSettingsStore: DataStore<Preferences> by preferencesDataStore(name = "tile_settings")

/**
 * 並べるアプリの設定を、時計の中（DataStore）に保存する。
 *
 * 書き換えたら、すべてのタイルに描き直しを頼む。
 */
class TileSettingsRepository(context: Context) {
    private val appContext = context.applicationContext
    private val store = appContext.tileSettingsStore

    val settings: Flow<TileSettings> =
        store.data
            // ファイルが読めないときは、何も選んでいない状態として扱う
            .catch { error -> if (error is IOException) emit(emptyPreferences()) else throw error }
            .map { preferences ->
                TileSettings(
                    apps = PinnedAppsCodec.decode(preferences[KEY_APPS].orEmpty()),
                    appsPerTile = TilePlan.normalizeAppsPerTile(
                        preferences[KEY_APPS_PER_TILE] ?: TilePlan.DEFAULT_APPS_PER_TILE,
                    ),
                )
            }
            .distinctUntilChanged()

    /** 保存されている一覧を [transform] で書き換える。読んで書くまでを 1 回の操作で行うので、続けて押しても取りこぼさない。 */
    suspend fun updateApps(transform: (List<PinnedApp>) -> List<PinnedApp>) {
        store.edit { preferences ->
            val current = PinnedAppsCodec.decode(preferences[KEY_APPS].orEmpty())
            val next = transform(current)
            if (next != current) preferences[KEY_APPS] = PinnedAppsCodec.encode(next)
        }
        AppsTileService.requestUpdateAll(appContext)
    }

    suspend fun setAppsPerTile(value: Int) {
        store.edit { it[KEY_APPS_PER_TILE] = TilePlan.normalizeAppsPerTile(value) }
        AppsTileService.requestUpdateAll(appContext)
    }

    private companion object {
        val KEY_APPS = stringPreferencesKey("apps")
        val KEY_APPS_PER_TILE = intPreferencesKey("apps_per_tile")
    }
}
