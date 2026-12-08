package io.github.otato.g2remote.phone.bridge

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class NotificationStoreTest {
    private fun message(key: String, at: Long, text: String = "本文") =
        BridgeNotification(key, NotificationApp.LINE, "まこ", text, at, navigation = false)

    private fun nav(key: String, at: Long, title: String) =
        BridgeNotification(key, NotificationApp.MAPS, title, "○○通りを右折", at, navigation = true)

    @Test
    fun メッセージは新しい順にためて同じ通知の更新は置き換える() {
        val store = NotificationStore()
        store.upsert(message("a", 1))
        store.upsert(message("b", 2))
        store.upsert(message("a", 3, text = "続き"))
        val snapshot = store.snapshot()
        assertEquals(listOf("a", "b"), snapshot.messages.map { it.key })
        assertEquals("続き", snapshot.messages[0].text)
        assertEquals(3, snapshot.version)
    }

    @Test
    fun ためておく数には上限がある() {
        val store = NotificationStore(capacity = 3)
        (1..5).forEach { store.upsert(message("k$it", it.toLong())) }
        assertEquals(listOf("k5", "k4", "k3"), store.snapshot().messages.map { it.key })
    }

    @Test
    fun 道案内は別に持ちナビが終わって消えたら消す() {
        val store = NotificationStore()
        store.upsert(message("m", 1))
        store.upsert(nav("n", 2, "200 m"))
        store.upsert(nav("n", 3, "100 m"))
        assertEquals("100 m", store.snapshot().navigation?.title)
        assertEquals(1, store.snapshot().messages.size)

        store.remove("n")
        assertNull(store.snapshot().navigation)
    }

    @Test
    fun メッセージはスマホで消されても残す() {
        val store = NotificationStore()
        store.upsert(message("m", 1))
        store.remove("m")
        assertEquals(listOf("m"), store.snapshot().messages.map { it.key })
    }

    @Test
    fun JSONの文字列は引用符や改行をエスケープする() {
        assertEquals("\"a\\\"b\\\\c\\nd\\u0001\"", jsonString("a\"b\\c\nd\u0001"))
        assertEquals("\"日本語\"", jsonString("日本語"))
    }

    @Test
    fun 通知をJSONにする() {
        val store = NotificationStore()
        store.upsert(BridgeNotification("k", NotificationApp.LINE, "まこ", "おはよう\n今日は", 10, navigation = false))
        assertEquals(
            """{"version":1,"messages":[{"key":"k","app":"line","title":"まこ","text":"おはよう\n今日は","postedAt":10}],"navigation":null}"""
                .replace("\n", "\\n"),
            store.snapshot().toJson(),
        )
    }
}
