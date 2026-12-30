package io.github.otato.apptiles.ui

import io.github.otato.apptiles.data.LauncherApp
import io.github.otato.apptiles.data.TileSettings
import io.github.otato.apptiles.model.PinnedApp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class SettingsStateTest {
    private val launcherApps = ('a'..'h').map { LauncherApp(app(it), "アプリ $it") }

    @Test
    fun アプリの一覧を読むまでは読み込み中() {
        val state = SettingsState.from(TileSettings(listOf(app('a'))), launcherApps = null, icons = emptyMap())
        assertTrue(state.isLoading)
        assertEquals(emptyList(), state.pinned)
    }

    @Test
    fun 見つからないアプリは並びから除く() {
        val gone = PinnedApp("com.example.gone", "com.example.gone.Main")
        val state = SettingsState.from(
            TileSettings(listOf(app('c'), gone, app('a'))),
            launcherApps,
            emptyMap(),
        )
        assertEquals(listOf(app('c'), app('a')), state.pinned.map { it.app })
        assertEquals("アプリ c", state.pinned.first().label)
    }

    @Test
    fun 位置はタイルの番号とその中の番号で表す() {
        val state = SettingsState.from(
            TileSettings(apps = ('a'..'h').map(::app), appsPerTile = 4),
            launcherApps,
            emptyMap(),
        )
        assertEquals(AppPosition(tileNumber = 1, numberInGroup = 1, index = 0, lastIndex = 7), state.positionOf(app('a')))
        assertEquals(AppPosition(tileNumber = 2, numberInGroup = 2, index = 5, lastIndex = 7), state.positionOf(app('f')))
        assertNull(state.positionOf(PinnedApp("com.example.none", "x.Main")))
    }

    @Test
    fun タイルに入らない位置() {
        val many = (1..20).map { PinnedApp("com.example.p$it", "com.example.p$it.Main") }
        val state = SettingsState.from(
            TileSettings(apps = many, appsPerTile = 6),
            many.map { LauncherApp(it, it.packageName) },
            emptyMap(),
        )
        assertEquals(18, state.capacity)
        assertEquals(AppPosition(tileNumber = null, numberInGroup = 2, index = 19, lastIndex = 19), state.positionOf(many.last()))
        assertEquals(2, state.split.overflow.size)
    }

    private fun app(name: Char) = PinnedApp("com.example.$name", "com.example.$name.MainActivity")
}
