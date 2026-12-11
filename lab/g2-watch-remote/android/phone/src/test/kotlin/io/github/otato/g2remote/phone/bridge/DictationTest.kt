package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.DictationReply
import io.github.otato.g2remote.protocol.RemoteInput
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

@OptIn(ExperimentalCoroutinesApi::class)
class DictationTest {
    private var now = 1_000_000L
    private val store = DictationStore(clock = { now }, capacity = 2, maxAgeMillis = 120_000)
    private val queue = InputQueue(clock = { now })
    private val handler = BridgeHttpHandler(queue, token = { "abc123" }, dictations = store)

    private fun get(path: String, query: Map<String, String>) = HttpRequest("GET", path, query)

    @Test
    fun 渡したら消し古いものは渡さない() {
        store.push("古い指示", null)
        now += 120_001
        store.push("新しい指示", 1_120_000)
        assertEquals(listOf("新しい指示"), store.take().map { it.text })
        assertEquals(emptyList(), store.take())
        assertEquals(2, store.latest.value)
    }

    @Test
    fun ためておく数には上限がある() {
        listOf("1", "2", "3").forEach { store.push(it, null) }
        assertEquals(listOf("2", "3"), store.take().map { it.text })
    }

    @Test
    fun 話した文は合言葉が合うときだけJSONで返す() = runTest {
        store.push("README の \"誤字\" を直して\n急ぎ", 999_000)

        assertEquals(401, handler.handle(get("/dictation", emptyMap())).status)
        assertEquals(401, handler.handle(get("/dictation", mapOf("token" to "wrong"))).status)
        val ok = handler.handle(get("/dictation", mapOf("token" to "abc123")))
        assertEquals(200, ok.status)
        assertEquals(
            """{"latest":1,"items":[{"seq":1,"text":"README の \"誤字\" を直して\n急ぎ","sentAt":999000,"receivedAt":1000000}]}""",
            ok.body,
        )
    }

    @Test
    fun 操作の問い合わせには話した文の番号だけを載せる() = runTest {
        store.push("秘密の指示", null)
        val body = handler.handle(get("/events", mapOf("after" to "0", "wait" to "0"))).body
        assertEquals("""{"next":0,"events":[],"dictation":1}""", body)
        assertFalse("秘密" in body)
    }

    @Test
    fun 知らない文があれば待たずに答える() = runTest {
        store.push("指示", null)
        val response = async { handler.handle(get("/events", mapOf("after" to "0", "wait" to "20000", "dictation" to "0"))) }
        runCurrent()
        assertTrue(response.isCompleted)
        assertTrue(""""dictation":1""" in response.await().body)
    }

    @Test
    fun 待っている間に文が届いたら待ちを打ち切る() = runTest {
        val response = async { handler.handle(get("/events", mapOf("after" to "0", "wait" to "20000", "dictation" to "0"))) }
        runCurrent()
        assertFalse(response.isCompleted)

        advanceTimeBy(1_000)
        store.push("指示", null)
        runCurrent()
        assertTrue(response.isCompleted)
        assertEquals("""{"next":0,"events":[],"dictation":1}""", response.await().body)
    }

    @Test
    fun 受け取った結果をWatchに答える() {
        assertEquals(DictationReply.EMPTY, Bridge.receiveDictation("  ", null))
        assertEquals(DictationReply.TOO_LONG, Bridge.receiveDictation("あ".repeat(2_001), null))
        val polledAt = System.currentTimeMillis()
        Bridge.markPolled()
        assertEquals(DictationReply.SHOWN, Bridge.receiveDictation("指示", null, now = polledAt + 1_000))
        // G2 のアプリが 35 秒より長く問い合わせてこなければ、ためておくだけ
        assertEquals(DictationReply.WAITING, Bridge.receiveDictation("指示", null, now = polledAt + 60_000))
        assertEquals(2, Bridge.dictations.take().size)
    }

    @Test
    fun 番号を渡さない問い合わせは文では起きない() = runTest {
        val response = async { handler.handle(get("/events", mapOf("after" to "0", "wait" to "20000"))) }
        runCurrent()
        store.push("指示", null)
        runCurrent()
        assertFalse(response.isCompleted)

        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        runCurrent()
        assertTrue(response.isCompleted)
    }
}
