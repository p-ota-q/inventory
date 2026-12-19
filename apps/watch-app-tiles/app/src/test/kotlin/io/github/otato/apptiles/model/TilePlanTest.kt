package io.github.otato.apptiles.model

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class TilePlanTest {

    @Test
    fun 六個までは上を多めにして2行に分ける() {
        assertEquals(emptyList(), TilePlan.rows(0))
        assertEquals(listOf(1), TilePlan.rows(1))
        assertEquals(listOf(3), TilePlan.rows(3))
        assertEquals(listOf(2, 2), TilePlan.rows(4))
        assertEquals(listOf(3, 2), TilePlan.rows(5))
        assertEquals(listOf(3, 3), TilePlan.rows(6))
    }

    @Test
    fun 七個は2と3と2の3行に分ける() {
        assertEquals(listOf(2, 3, 2), TilePlan.rows(7))
    }

    @Test
    fun 三行に入らない数は分けられない() {
        assertFailsWith<IllegalArgumentException> { TilePlan.rows(TilePlan.MAX_PER_ROW * TilePlan.MAX_ROWS + 1) }
    }

    @Test
    fun 選べる数のどれでも1行は3個まで3行まで() {
        TilePlan.APPS_PER_TILE_CHOICES.forEach { perTile ->
            (1..perTile).forEach { count ->
                val rows = TilePlan.rows(count)
                assertEquals(count, rows.sum())
                assert(rows.size <= TilePlan.MAX_ROWS && rows.all { it <= TilePlan.MAX_PER_ROW }) { "$count 個: $rows" }
            }
        }
    }

    @Test
    fun 選んだ順にタイル1から詰める() {
        val apps = (1..12).toList()
        assertEquals(listOf(1, 2, 3, 4, 5), TilePlan.itemsForTile(apps, appsPerTile = 5, tileIndex = 0))
        assertEquals(listOf(6, 7, 8, 9, 10), TilePlan.itemsForTile(apps, appsPerTile = 5, tileIndex = 1))
        assertEquals(listOf(11, 12), TilePlan.itemsForTile(apps, appsPerTile = 5, tileIndex = 2))
    }

    @Test
    fun アプリが少なければ後ろのタイルは空() {
        val apps = listOf("a", "b")
        assertEquals(listOf("a", "b"), TilePlan.itemsForTile(apps, 6, 0))
        assertEquals(emptyList(), TilePlan.itemsForTile(apps, 6, 1))
        assertEquals(emptyList(), TilePlan.itemsForTile(apps, 6, 2))
    }

    @Test
    fun ない番号のタイルは頼めない() {
        assertFailsWith<IllegalArgumentException> { TilePlan.itemsForTile(listOf(1), 5, TilePlan.TILE_COUNT) }
        assertFailsWith<IllegalArgumentException> { TilePlan.itemsForTile(listOf(1), 5, -1) }
    }

    @Test
    fun 入りきらない分はoverflowに分ける() {
        val split = TilePlan.split((1..17).toList(), appsPerTile = 5)
        assertEquals(listOf((1..5).toList(), (6..10).toList(), (11..15).toList()), split.tiles)
        assertEquals(listOf(16, 17), split.overflow)
    }

    @Test
    fun 空のタイルはsplitに含めない() {
        val split = TilePlan.split(listOf(1, 2, 3, 4, 5, 6, 7), appsPerTile = 6)
        assertEquals(listOf(listOf(1, 2, 3, 4, 5, 6), listOf(7)), split.tiles)
        assertEquals(emptyList(), split.overflow)
    }

    @Test
    fun 選べない数は既定の数として扱う() {
        assertEquals(TilePlan.DEFAULT_APPS_PER_TILE, TilePlan.normalizeAppsPerTile(0))
        assertEquals(TilePlan.DEFAULT_APPS_PER_TILE, TilePlan.normalizeAppsPerTile(9))
        assertEquals(6, TilePlan.normalizeAppsPerTile(6))
        assertEquals(7, TilePlan.normalizeAppsPerTile(7))
        assertEquals(21, TilePlan.capacity(7))
        assertEquals(TilePlan.TILE_COUNT * TilePlan.DEFAULT_APPS_PER_TILE, TilePlan.capacity(100))
    }

    @Test
    fun 並べる数は順に切り替わり最後の次は最初に戻る() {
        assertEquals(5, TilePlan.nextAppsPerTile(4))
        assertEquals(6, TilePlan.nextAppsPerTile(5))
        assertEquals(7, TilePlan.nextAppsPerTile(6))
        assertEquals(4, TilePlan.nextAppsPerTile(7))
    }
}
