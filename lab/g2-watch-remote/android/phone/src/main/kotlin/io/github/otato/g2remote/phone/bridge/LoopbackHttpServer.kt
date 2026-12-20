package io.github.otato.g2remote.phone.bridge

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketException

/**
 * 127.0.0.1 だけで待ち受ける、ごく小さな HTTP サーバー（1 つのつなぎで 1 回だけ答えて閉じる）。
 *
 * 必要なのはロングポーリングの GET と、PC へ取り次ぐ小さな POST だけなので、ライブラリを使わずに書いている。
 * ヘッダーは名前を小文字にして渡す。本文は `Content-Length` の分だけ読む（[MAX_BODY_BYTES] まで）。
 */
class LoopbackHttpServer(
    private val port: Int,
    private val handler: BridgeHttpHandler,
    private val scope: CoroutineScope,
) {
    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

    /** 待ち受けている番号（番号に 0 を渡したときは、空いている番号が選ばれる。テスト用） */
    val localPort: Int?
        get() = serverSocket?.localPort

    /** 待ち受けを始める。番号が使われているときは、ここで例外（java.net.BindException）になる。 */
    fun start() {
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getLoopbackAddress(), port))
        }
        serverSocket = socket
        acceptJob = scope.launch(Dispatchers.IO) {
            while (isActive) {
                val client = try {
                    socket.accept()
                } catch (_: SocketException) {
                    break // stop() で閉じた
                }
                launch { serve(client) }
            }
        }
    }

    fun stop() {
        serverSocket?.close()
        serverSocket = null
        acceptJob?.cancel()
        acceptJob = null
    }

    private suspend fun serve(client: Socket) {
        client.use { socket ->
            try {
                socket.soTimeout = READ_TIMEOUT_MILLIS
                val reader = socket.getInputStream().bufferedReader(Charsets.ISO_8859_1)
                val requestLine = reader.readLine() ?: return
                val headers = mutableMapOf<String, String>()
                while (true) {
                    val header = reader.readLine() ?: break
                    if (header.isEmpty()) break
                    if (headers.size < MAX_HEADERS && ':' in header) {
                        headers[header.substringBefore(':').trim().lowercase()] = header.substringAfter(':').trim()
                    }
                }
                val length = headers["content-length"]?.toIntOrNull() ?: 0
                val request = HttpRequest.parseRequestLine(requestLine)
                val response = when {
                    request == null || length < 0 -> HttpResponse(400, "Bad Request", """{"error":"bad_request"}""")
                    length > MAX_BODY_BYTES -> HttpResponse(413, "Payload Too Large", """{"error":"too_large"}""")
                    else -> handler.handle(request.copy(headers = headers, body = if (length > 0) readBody(reader, length) else null))
                }
                socket.getOutputStream().apply {
                    write(response.toBytes())
                    flush()
                }
            } catch (_: Exception) {
                // 相手が途中で切った（Hub アプリが止まった・待ちを打ち切った）。次の問い合わせを待つだけでよい
            }
        }
    }

    /** 本文を読む。ISO_8859_1 で読んでいるので、1 文字が 1 バイトにそのまま当たる */
    private fun readBody(reader: java.io.BufferedReader, length: Int): ByteArray {
        val chars = CharArray(length)
        var read = 0
        while (read < length) {
            val n = reader.read(chars, read, length - read)
            if (n < 0) break
            read += n
        }
        return String(chars, 0, read).toByteArray(Charsets.ISO_8859_1)
    }

    private companion object {
        /** リクエストの 1 行目とヘッダーを読むまでの待ち時間（ロングポーリングの待ちとは別） */
        const val READ_TIMEOUT_MILLIS = 5_000

        /** 本文の上限（PC 側の API と同じ 64 KB） */
        const val MAX_BODY_BYTES = 64 * 1024

        const val MAX_HEADERS = 50
    }
}
