package io.github.otato.apptiles.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class PinnedAppsCodecTest {
    private val maps = PinnedApp("com.example.maps", "com.example.maps.MainActivity")
    private val wallet = PinnedApp("com.example.wallet", "com.example.wallet.ui.Launcher")

    @Test
    fun 並び順のまま保存して戻せる() {
        val apps = listOf(wallet, maps)
        assertEquals(apps, PinnedAppsCodec.decode(PinnedAppsCodec.encode(apps)))
    }

    @Test
    fun 空の文字列は空の一覧() {
        assertEquals(emptyList(), PinnedAppsCodec.decode(""))
        assertEquals("", PinnedAppsCodec.encode(emptyList()))
    }

    @Test
    fun 読めない行と重なりは飛ばす() {
        val text = listOf(maps.flatten(), "壊れた行", "", "/no.package", maps.flatten(), wallet.flatten()).joinToString("\n")
        assertEquals(listOf(maps, wallet), PinnedAppsCodec.decode(text))
    }

    @Test
    fun 短い形のクラス名も読める() {
        assertEquals(maps, PinnedApp.parse("com.example.maps/.MainActivity"))
    }

    @Test
    fun 形の違う文字列はnull() {
        assertNull(PinnedApp.parse("com.example.maps"))
        assertNull(PinnedApp.parse("com.example.maps/"))
        assertNull(PinnedApp.parse("a/b/c"))
        assertNull(PinnedApp.parse("com.example maps/.Main"))
    }
}
