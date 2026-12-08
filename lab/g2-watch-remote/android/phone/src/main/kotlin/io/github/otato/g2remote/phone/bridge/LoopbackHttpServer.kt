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
 * 必要なのはロングポーリングの GET だけなので、ライブラリを使わずに書いている。
 * リクエストの 1 行目だけを読み、ヘッダーは読み飛ばす（本文は受け付けない）。
 */
class LoopbackHttpServer(
    private val port: Int,
    private val handler: BridgeHttpHandler,
    private val scope: CoroutineScope,
) {
    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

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
                while (true) {
                    val header = reader.readLine() ?: break
                    if (header.isEmpty()) break
                }
                val request = HttpRequest.parseRequestLine(requestLine)
                val response = if (request == null) {
                    HttpResponse(400, "Bad Request", """{"error":"bad_request"}""")
                } else {
                    handler.handle(request)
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

    private companion object {
        /** リクエストの 1 行目とヘッダーを読むまでの待ち時間（ロングポーリングの待ちとは別） */
        const val READ_TIMEOUT_MILLIS = 5_000
    }
}
