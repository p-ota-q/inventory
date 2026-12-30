package io.github.otato.g2remote.phone.bridge

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.test.runTest
import org.junit.Test
import java.io.IOException
import java.net.InetAddress
import java.net.Socket
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PcProxyTest {
    private val pc = PcConfig("http://100.64.0.7:8790", "pc-secret")

    private data class Sent(val method: String, val pathAndQuery: String, val body: String?)

    private class FakeTransport(private val reply: (Sent) -> PcReply) : PcTransport {
        val sent = mutableListOf<Sent>()
        override suspend fun send(config: PcConfig, method: String, pathAndQuery: String, body: ByteArray?): PcReply {
            val item = Sent(method, pathAndQuery, body?.decodeToString())
            sent += item
            return reply(item)
        }
    }

    private fun handler(transport: PcTransport, config: PcConfig? = pc) =
        BridgeHttpHandler(InputQueue(), token = { "bridge1" }, pc = { config }, transport = transport)

    private val auth = mapOf("authorization" to "Bearer bridge1")

    @Test
    fun ブリッジの合言葉がなければ取り次がない() = runTest {
        val transport = FakeTransport { PcReply(200, "{}") }
        val response = handler(transport).handle(HttpRequest("GET", "/pc/health", emptyMap()))
        assertEquals(401, response.status)
        assertTrue(transport.sent.isEmpty())
    }

    @Test
    fun PCが未設定なら503でそう伝える() = runTest {
        val response = handler(FakeTransport { PcReply(200, "{}") }, config = null)
            .handle(HttpRequest("GET", "/pc/claude/sessions", emptyMap(), headers = auth))
        assertEquals(503, response.status)
        assertEquals("""{"error":"${BridgeHttpHandler.PC_NOT_SET}"}""", response.body)
    }

    @Test
    fun 道と問い合わせを付けて取り次ぎ答えをそのまま返す() = runTest {
        val transport = FakeTransport { PcReply(200, """{"sessions":[]}""") }
        val request = HttpRequest(
            "GET",
            "/pc/claude/sessions",
            mapOf("offset" to "30", "token" to "bridge1"),
            rawQuery = "offset=30&token=bridge1",
        )
        val response = handler(transport).handle(request)
        assertEquals(200, response.status)
        assertEquals("""{"sessions":[]}""", response.body)
        // ブリッジの合言葉（?token=）は PC へ渡さない
        assertEquals(listOf(Sent("GET", "/api/claude/sessions?offset=30", null)), transport.sent)
    }

    @Test
    fun POSTの本文も渡す() = runTest {
        val transport = FakeTransport { PcReply(200, """{"ok":true}""") }
        val body = """{"text":"README を直して"}""".encodeToByteArray()
        handler(transport).handle(HttpRequest("POST", "/pc/claude/sessions/x/prompt", emptyMap(), headers = auth, body = body))
        assertEquals(listOf(Sent("POST", "/api/claude/sessions/x/prompt", """{"text":"README を直して"}""")), transport.sent)
    }

    @Test
    fun つながらないときとPCの合言葉が違うときは言い換える() = runTest {
        val unreachable = handler(FakeTransport { throw IOException("timeout") })
            .handle(HttpRequest("GET", "/pc/health", emptyMap(), headers = auth))
        assertEquals(502, unreachable.status)
        assertEquals("""{"error":"${BridgeHttpHandler.PC_UNREACHABLE}"}""", unreachable.body)

        val badToken = handler(FakeTransport { PcReply(401, """{"error":"token"}""") })
            .handle(HttpRequest("GET", "/pc/health", emptyMap(), headers = auth))
        assertEquals(502, badToken.status)
        assertEquals("""{"error":"${BridgeHttpHandler.PC_BAD_TOKEN}"}""", badToken.body)

        val notFound = handler(FakeTransport { PcReply(404, """{"error":"not_found"}""") })
            .handle(HttpRequest("GET", "/pc/nothing", emptyMap(), headers = auth))
        assertEquals(404, notFound.status)
        assertEquals("""{"error":"not_found"}""", notFound.body)
    }

    @Test
    fun 上の階層へ戻る道とGETPOST以外は断る() = runTest {
        val transport = FakeTransport { PcReply(200, "{}") }
        assertEquals(400, handler(transport).handle(HttpRequest("GET", "/pc/../health", emptyMap(), headers = auth)).status)
        assertEquals(405, handler(transport).handle(HttpRequest("DELETE", "/pc/health", emptyMap(), headers = auth)).status)
        assertTrue(transport.sent.isEmpty())
    }

    @Test
    fun 事前確認ではPOSTとAuthorizationを許す() = runTest {
        val response = handler(FakeTransport { PcReply(200, "{}") }).handle(HttpRequest("OPTIONS", "/pc/health", emptyMap()))
        assertEquals(204, response.status)
        val text = response.toBytes().decodeToString()
        assertTrue("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" in text)
        assertTrue("Access-Control-Allow-Headers: Content-Type, Authorization\r\n" in text)
    }

    @Test
    fun 待ち受けはヘッダーと本文を読んで渡す() {
        val transport = FakeTransport { PcReply(200, """{"ok":true}""") }
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val server = LoopbackHttpServer(0, handler(transport), scope)
        try {
            server.start()
            val port = server.localPort ?: error("待ち受けていない")
            val body = """{"text":"日本語"}""".encodeToByteArray()
            val head = "POST /pc/claude/sessions/x/prompt HTTP/1.1\r\n" +
                "Host: localhost\r\nAuthorization: Bearer bridge1\r\nContent-Type: application/json\r\n" +
                "Content-Length: ${body.size}\r\n\r\n"
            val reply = Socket(InetAddress.getLoopbackAddress(), port).use { socket ->
                socket.getOutputStream().apply {
                    write(head.encodeToByteArray() + body)
                    flush()
                }
                socket.getInputStream().readBytes().decodeToString()
            }
            assertTrue(reply.startsWith("HTTP/1.1 200 OK\r\n"), reply)
            assertEquals(listOf(Sent("POST", "/api/claude/sessions/x/prompt", """{"text":"日本語"}""")), transport.sent)
        } finally {
            server.stop()
            scope.cancel()
        }
        assertNull(server.localPort)
    }
}
