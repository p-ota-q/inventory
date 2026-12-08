package io.github.otato.g2remote.wear

import io.github.otato.g2remote.protocol.RemoteInput
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.min

/**
 * Watch の画面を、真ん中・上・下・左・右の 5 つに大きく分けた操作の場所。
 * 画面を見ずに、だいたいの位置を押せば操作できるようにする（2026-12-08、本人の希望）。
 *
 * 右の長押しは、G2 のアプリで「自動送りのオン・オフ」（R1 の長押しと同じ）。
 */
enum class PadZone(val input: RemoteInput, val label: String) {
    CENTER(RemoteInput.TAP, "決定"),
    UP(RemoteInput.SCROLL_UP, "▲"),
    DOWN(RemoteInput.SCROLL_DOWN, "▼"),
    LEFT(RemoteInput.DOUBLE_TAP, "戻る"),
    RIGHT(RemoteInput.LONG_PRESS, "自動\n送り"),
}

/** 真ん中の円の大きさ（画面の半径に対する割合） */
const val PAD_CENTER_RATIO = 0.38f

/**
 * 押した位置（画面の左上を原点にした座標）が、どの場所かを返す。
 * 真ん中の円の外は、斜めの線（45 度）で上下左右に分ける。
 */
fun padZoneAt(x: Float, y: Float, width: Float, height: Float): PadZone {
    val dx = x - width / 2
    val dy = y - height / 2
    val radius = min(width, height) / 2
    if (hypot(dx, dy) <= radius * PAD_CENTER_RATIO) return PadZone.CENTER
    return if (abs(dx) > abs(dy)) {
        if (dx > 0) PadZone.RIGHT else PadZone.LEFT
    } else {
        if (dy > 0) PadZone.DOWN else PadZone.UP
    }
}
