package io.github.otato.apptiles.tile

import io.github.otato.apptiles.model.TilePlan
import io.github.otato.apptiles.tile.AppsTileDimensions.GAP_DP
import io.github.otato.apptiles.tile.AppsTileDimensions.HEADER_HEIGHT_DP
import io.github.otato.apptiles.tile.AppsTileDimensions.SIDE_MARGIN_RATIO
import kotlin.math.hypot
import kotlin.test.Test
import kotlin.test.assertTrue

class AppsTileDimensionsTest {
    // Pixel Watch の小さい画面（41mm）と大きい画面（45mm）のあたり。丸い画面なので、高さは幅と同じ
    private val screenWidths = listOf(192, 200, 208, 213, 227, 240)

    private fun size(width: Int, appsPerTile: Int): Float =
        AppsTileDimensions.iconSizeDp(width, width, TilePlan.rows(appsPerTile).size)

    /**
     * 並べたアイコンの中心の位置（画面の中心から。下が正）。
     *
     * 主な枠は、上の端のアイコンの場所と下の余白の間にあり、画面の真ん中より少し下に寄る。その分もずらして確かめる。
     */
    private fun centers(width: Int, count: Int, size: Float): List<Pair<Float, Float>> {
        val rows = TilePlan.rows(count)
        val step = size + GAP_DP
        val slotTop = HEADER_HEIGHT_DP
        val slotCenter = slotTop + AppsTileDimensions.mainSlotHeightDp(width) / 2
        val offset = slotCenter - width / 2f
        return rows.flatMapIndexed { rowIndex, inRow ->
            val y = (rowIndex - (rows.size - 1) / 2f) * step + offset
            (0 until inRow).map { index -> (index - (inRow - 1) / 2f) * step to y }
        }
    }

    @Test
    fun 三個の行が主な枠の幅に入る() {
        TilePlan.APPS_PER_TILE_CHOICES.forEach { perTile ->
            screenWidths.forEach { width ->
                val s = size(width, perTile)
                val row = 3 * s + 2 * GAP_DP
                assertTrue(row <= width * (1 - 2 * SIDE_MARGIN_RATIO), "$perTile 個・幅 $width: 行 $row")
            }
        }
    }

    @Test
    fun すべての行が主な枠の高さに入る() {
        TilePlan.APPS_PER_TILE_CHOICES.forEach { perTile ->
            screenWidths.forEach { width ->
                val s = size(width, perTile)
                val rows = TilePlan.rows(perTile).size
                val height = rows * s + (rows - 1) * GAP_DP
                val slot = AppsTileDimensions.mainSlotHeightDp(width)
                assertTrue(height <= slot, "$perTile 個・幅 $width: 高さ $height（枠 $slot）")
            }
        }
    }

    @Test
    fun どの並びでもアイコンが丸い画面からはみ出さない() {
        TilePlan.APPS_PER_TILE_CHOICES.forEach { perTile ->
            screenWidths.forEach { width ->
                val s = size(width, perTile)
                centers(width, perTile, s).forEach { (x, y) ->
                    val farthest = hypot(x, y) + s / 2
                    assertTrue(farthest <= width / 2f, "$perTile 個・幅 $width: 中心から $farthest")
                }
            }
        }
    }

    @Test
    fun 大きい画面ほどアイコンも大きい() {
        TilePlan.APPS_PER_TILE_CHOICES.forEach { perTile ->
            val sizes = screenWidths.map { size(it, perTile) }
            assertTrue(sizes.zipWithNext().all { (a, b) -> a <= b }, "$perTile 個: $sizes")
        }
    }

    @Test
    fun 六個までは小さい画面でも指で押せる大きさ() {
        listOf(4, 5, 6).forEach { perTile ->
            val smallest = size(screenWidths.first(), perTile)
            assertTrue(smallest >= 48f, "$perTile 個: $smallest")
        }
    }

    @Test
    fun 七個でも決めた最小の大きさより小さくならない() {
        screenWidths.forEach { width ->
            val s = size(width, 7)
            assertTrue(s > AppsTileDimensions.MIN_ICON_DP, "幅 $width: $s")
        }
    }
}
