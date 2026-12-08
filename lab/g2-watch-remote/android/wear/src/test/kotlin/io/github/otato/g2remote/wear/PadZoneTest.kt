package io.github.otato.g2remote.wear

import org.junit.Test
import kotlin.test.assertEquals

class PadZoneTest {
    private val size = 400f

    private fun at(x: Float, y: Float) = padZoneAt(x, y, size, size)

    @Test
    fun 真ん中の円の中は決定() {
        assertEquals(PadZone.CENTER, at(200f, 200f))
        assertEquals(PadZone.CENTER, at(200f + 70f, 200f))
    }

    @Test
    fun 円の外は上下左右に分かれる() {
        assertEquals(PadZone.UP, at(200f, 20f))
        assertEquals(PadZone.DOWN, at(200f, 380f))
        assertEquals(PadZone.LEFT, at(20f, 200f))
        assertEquals(PadZone.RIGHT, at(380f, 200f))
    }

    @Test
    fun 斜めは近いほうに入る() {
        // 右上の、やや上寄り → 上。やや右寄り → 右
        assertEquals(PadZone.UP, at(300f, 60f))
        assertEquals(PadZone.RIGHT, at(340f, 100f))
    }

    @Test
    fun それぞれの場所が送る操作() {
        assertEquals(
            listOf("tap", "scroll_up", "scroll_down", "double_tap", "long_press"),
            PadZone.entries.map { it.input.wireName },
        )
    }
}
