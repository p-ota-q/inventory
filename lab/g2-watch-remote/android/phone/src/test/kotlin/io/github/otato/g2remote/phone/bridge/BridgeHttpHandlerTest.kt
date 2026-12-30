package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.RemoteInput
import kotlinx.coroutines.test.runTest
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class BridgeHttpHandlerTest {
    private val queue = InputQueue(clock = { 5_000L })
    private var polls = 0
    private val handler = BridgeHttpHandler(queue, onPoll = { polls++ })

    @Test
    fun リクエストの1行目を読む() {
        assertEquals(
            HttpRequest("GET", "/events", mapOf("after" to "3", "wait" to "20000"), "after=3&wait=20000"),
            HttpRequest.parseRequestLine("GET /events?after=3&wait=20000 HTTP/1.1"),
        )
        assertEquals(HttpRequest("GET", "/health", emptyMap()), HttpRequest.parseRequestLine("GET /health HTTP/1.1"))
        assertNull(HttpRequest.parseRequestLine("hello"))
        assertNull(HttpRequest.parseRequestLine("GET /events FTP/1.0"))
    }

    @Test
    fun 操作をJSONで返す() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, 4_900)
        queue.push(RemoteInput.LONG_PRESS, InputOrigin.PHONE, null)

        val response = handler.handle(HttpRequest("GET", "/events", mapOf("after" to "0", "wait" to "0")))

        assertEquals(200, response.status)
        assertEquals(
            """{"next":2,"events":[""" +
                """{"seq":1,"input":"tap","origin":"watch","sentAt":4900,"receivedAt":5000},""" +
                """{"seq":2,"input":"long_press","origin":"phone","sentAt":null,"receivedAt":5000}],"dictation":0}""",
            response.body,
        )
        assertEquals(1, polls)
    }

    @Test
    fun afterがなければ今の番号だけを返す() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        val response = handler.handle(HttpRequest("GET", "/events", emptyMap()))
        assertEquals("""{"next":1,"events":[],"dictation":0}""", response.body)
    }

    @Test
    fun 事前確認と知らない道と書き込みに答える() = runTest {
        assertEquals(204, handler.handle(HttpRequest("OPTIONS", "/events", emptyMap())).status)
        assertEquals(404, handler.handle(HttpRequest("GET", "/nothing", emptyMap())).status)
        assertEquals(405, handler.handle(HttpRequest("POST", "/events", emptyMap())).status)
        assertEquals(200, handler.handle(HttpRequest("GET", "/health", emptyMap())).status)
    }

    @Test
    fun 通知は合言葉が合うときだけ返す() = runTest {
        val store = NotificationStore().apply {
            upsert(BridgeNotification("k", NotificationApp.LINE, "まこ", "おはよう", 10, navigation = false))
        }
        val withToken = BridgeHttpHandler(queue, notifications = store::snapshot, token = { "abc123" })

        assertEquals(401, withToken.handle(HttpRequest("GET", "/notifications", emptyMap())).status)
        assertEquals(401, withToken.handle(HttpRequest("GET", "/notifications", mapOf("token" to "wrong"))).status)
        val ok = withToken.handle(HttpRequest("GET", "/notifications", mapOf("token" to "abc123")))
        assertEquals(200, ok.status)
        assertTrue(""""title":"まこ"""" in ok.body)

        // 合言葉がまだ決まっていないときは、誰にも返さない
        val noToken = BridgeHttpHandler(queue, notifications = store::snapshot, token = { "" })
        assertEquals(401, noToken.handle(HttpRequest("GET", "/notifications", mapOf("token" to ""))).status)
    }

    @Test
    fun 日本語の本文の長さはバイト数で数える() {
        val text = HttpResponse(200, "OK", "あ").toBytes().decodeToString()
        assertTrue("Content-Length: 3\r\n" in text)
    }

    @Test
    fun 応答にはCORSの許可と長さが入る() {
        val text = HttpResponse(200, "OK", """{"ok":true}""").toBytes().decodeToString()
        assertTrue(text.startsWith("HTTP/1.1 200 OK\r\n"))
        assertTrue("Access-Control-Allow-Origin: *\r\n" in text)
        assertTrue("Content-Length: 11\r\n" in text)
        assertTrue(text.endsWith("\r\n\r\n{\"ok\":true}"))
    }
}
