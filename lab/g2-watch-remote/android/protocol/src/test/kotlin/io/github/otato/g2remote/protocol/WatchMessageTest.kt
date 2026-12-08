package io.github.otato.g2remote.protocol

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class WatchMessageTest {
    @Test
    fun 送った形のまま読み戻せる() {
        RemoteInput.entries.forEach { input ->
            val message = WatchMessage(input, 1_765_170_000_123)
            assertEquals(message, WatchMessage.decode(message.encode()))
        }
    }

    @Test
    fun 中身の形は操作の名前と時刻を改行でつないだもの() {
        assertEquals("double_tap\n42", WatchMessage(RemoteInput.DOUBLE_TAP, 42).encode().decodeToString())
    }

    @Test
    fun 知らない操作や形の違うものは無視する() {
        assertNull(WatchMessage.decode("swipe_left\n42".encodeToByteArray()))
        assertNull(WatchMessage.decode("tap".encodeToByteArray()))
        assertNull(WatchMessage.decode("tap\nnot-a-number".encodeToByteArray()))
        assertNull(WatchMessage.decode("tap\n1\nextra".encodeToByteArray()))
    }
}
