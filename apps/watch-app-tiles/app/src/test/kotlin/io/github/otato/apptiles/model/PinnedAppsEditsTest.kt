package io.github.otato.apptiles.model

import kotlin.test.Test
import kotlin.test.assertEquals

class PinnedAppsEditsTest {
    private val a = app("a")
    private val b = app("b")
    private val c = app("c")
    private val d = app("d")

    @Test
    fun 選ぶと最後に足し_もう一度で外す() {
        val added = PinnedAppsEdits.toggle(listOf(a, b), c, limit = 10)
        assertEquals(listOf(a, b, c), added)
        assertEquals(listOf(a, c), PinnedAppsEdits.toggle(added, b, limit = 10))
    }

    @Test
    fun いっぱいなら足さないが外すことはできる() {
        val full = listOf(a, b)
        assertEquals(full, PinnedAppsEdits.toggle(full, c, limit = 2))
        assertEquals(listOf(b), PinnedAppsEdits.toggle(full, a, limit = 2))
    }

    @Test
    fun 前へ後ろへで1つずつ動く() {
        val apps = listOf(a, b, c, d)
        assertEquals(listOf(a, c, b, d), PinnedAppsEdits.move(apps, c, -1))
        assertEquals(listOf(a, c, b, d), PinnedAppsEdits.move(apps, b, +1))
    }

    @Test
    fun 端より先へは動かない() {
        val apps = listOf(a, b, c)
        assertEquals(apps, PinnedAppsEdits.move(apps, a, -1))
        assertEquals(apps, PinnedAppsEdits.move(apps, c, +1))
        assertEquals(listOf(c, a, b), PinnedAppsEdits.move(apps, c, -10))
    }

    @Test
    fun ないアプリは動かさない() {
        val apps = listOf(a, b)
        assertEquals(apps, PinnedAppsEdits.move(apps, c, -1))
        assertEquals(apps, PinnedAppsEdits.remove(apps, c))
    }

    @Test
    fun 見つからないアプリを除いてから動かすと画面の並びと同じ意味になる() {
        // b はアンインストール済み。画面では a, c, d と並んでいる
        val stored = listOf(a, b, c, d)
        val present = PinnedAppsEdits.keepOnly(stored, setOf(a, c, d))
        assertEquals(listOf(a, c, d), present)
        assertEquals(listOf(c, a, d), PinnedAppsEdits.move(present, c, -1))
    }

    private fun app(name: String) = PinnedApp("com.example.$name", "com.example.$name.MainActivity")
}
