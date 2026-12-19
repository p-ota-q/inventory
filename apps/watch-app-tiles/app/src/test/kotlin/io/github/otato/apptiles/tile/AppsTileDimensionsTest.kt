package io.github.otato.apptiles.tile

import io.github.otato.apptiles.tile.AppsTileDimensions.GAP_DP
import io.github.otato.apptiles.tile.AppsTileDimensions.SIDE_MARGIN_RATIO
import kotlin.math.hypot
import kotlin.test.Test
import kotlin.test.assertTrue

class AppsTileDimensionsTest {
    // Pixel Watch の小さい画面（41mm）と大きい画面（45mm）のあたり
    private val screenWidths = listOf(192, 200, 208, 213, 227, 240)

    @Test
    fun 三個の行が主な枠の幅に入る() {
        screenWidths.forEach { width ->
            val size = AppsTileDimensions.iconSizeDp(width)
            val row = 3 * size + 2 * GAP_DP
            assertTrue(row <= width * (1 - 2 * SIDE_MARGIN_RATIO), "幅 $width: 行 $row")
        }
    }

    @Test
    fun 四隅のアイコンが丸い画面からはみ出さない() {
        screenWidths.forEach { width ->
            val size = AppsTileDimensions.iconSizeDp(width)
            val farthest = hypot(size + GAP_DP, (size + GAP_DP) / 2) + size / 2
            assertTrue(farthest <= width / 2f, "幅 $width: 中心から $farthest")
        }
    }

    @Test
    fun 大きい画面ほどアイコンも大きい() {
        val sizes = screenWidths.map(AppsTileDimensions::iconSizeDp)
        assertTrue(sizes.zipWithNext().all { (a, b) -> a <= b }, "$sizes")
        assertTrue(sizes.first() >= 48f, "小さい画面でも指で押せる大きさ: ${sizes.first()}")
    }
}
