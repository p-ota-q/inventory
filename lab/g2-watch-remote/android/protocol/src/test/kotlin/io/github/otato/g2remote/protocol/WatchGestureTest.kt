package io.github.otato.g2remote.protocol

import kotlin.test.Test
import kotlin.test.assertEquals

class WatchGestureTest {
    @Test
    fun ジェスチャーはPixelWatch本来の意味のまま送る() {
        assertEquals(RemoteInput.TAP, WatchGesture.PRIMARY.input)
        assertEquals(RemoteInput.DOUBLE_TAP, WatchGesture.DISMISS.input)
    }
}
