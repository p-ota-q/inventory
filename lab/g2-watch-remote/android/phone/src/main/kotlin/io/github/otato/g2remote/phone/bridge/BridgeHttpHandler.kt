package io.github.otato.g2remote.phone.bridge

/** HTTP のリクエストのうち、ブリッジが見る部分（1 行目だけ）。 */
data class HttpRequest(
    val method: String,
    val path: String,
    val query: Map<String, String>,
) {
    companion object {
        /** `GET /events?after=3&wait=20000 HTTP/1.1` の形を読む。形が違えば null。 */
        fun parseRequestLine(line: String): HttpRequest? {
            val parts = line.trim().split(' ')
            if (parts.size != 3 || !parts[2].startsWith("HTTP/")) return null
            val target = parts[1]
            val path = target.substringBefore('?')
            val query = target.substringAfter('?', "")
                .split('&')
                .filter { it.isNotEmpty() }
                .associate { it.substringBefore('=') to it.substringAfter('=', "") }
            return HttpRequest(parts[0], path, query)
        }
    }
}

data class HttpResponse(
    val status: Int,
    val reason: String,
    val body: String = "",
    val contentType: String = "application/json; charset=utf-8",
) {
    fun toBytes(): ByteArray {
        val bodyBytes = body.encodeToByteArray()
        val head = buildString {
            append("HTTP/1.1 $status $reason\r\n")
            // Hub アプリ（Even アプリの WebView）は別のオリジンから読みに来るので、CORS を許す。
            // 待ち受けは 127.0.0.1 だけなので、スマホの外からは届かない。
            append("Access-Control-Allow-Origin: *\r\n")
            append("Access-Control-Allow-Methods: GET, OPTIONS\r\n")
            append("Access-Control-Allow-Headers: Content-Type\r\n")
            append("Access-Control-Max-Age: 86400\r\n")
            append("Cache-Control: no-store\r\n")
            if (bodyBytes.isNotEmpty()) append("Content-Type: $contentType\r\n")
            append("Content-Length: ${bodyBytes.size}\r\n")
            append("Connection: close\r\n")
            append("\r\n")
        }
        return head.encodeToByteArray() + bodyBytes
    }
}

/**
 * ブリッジの HTTP の入り口。
 *
 * - `GET /events?after=<番号>&wait=<ミリ秒>`: [after] より新しい操作を返す（なければ最大 wait まで待つ）
 * - `GET /health`: 動いているかの確認
 * - `GET /notifications?token=<合言葉>`: 受け取った通知（LINE・道案内）
 *
 * 127.0.0.1 は、スマホの中のほかのアプリからも読める。通知には個人のメッセージが入るので、
 * `/notifications` だけは合言葉（ブリッジの画面に出る。G2 のアプリに 1 回だけ入れる）がないと答えない。
 * 操作（`/events`）は個人の情報を含まないので、合言葉なしで答える。
 */
class BridgeHttpHandler(
    private val queue: InputQueue,
    /** Hub アプリから問い合わせが来たとき（ブリッジ画面の「最終アクセス」の表示に使う） */
    private val onPoll: () -> Unit = {},
    private val notifications: () -> NotificationSnapshot = { NotificationSnapshot(0, emptyList(), null) },
    private val token: () -> String = { "" },
) {
    suspend fun handle(request: HttpRequest): HttpResponse {
        if (request.method == "OPTIONS") return HttpResponse(204, "No Content")
        if (request.method != "GET") return HttpResponse(405, "Method Not Allowed", """{"error":"method"}""")
        return when (request.path) {
            "/health" -> HttpResponse(200, "OK", """{"ok":true}""")
            "/events" -> events(request)
            "/notifications" -> notifications(request)
            else -> HttpResponse(404, "Not Found", """{"error":"not_found"}""")
        }
    }

    private fun notifications(request: HttpRequest): HttpResponse {
        val expected = token()
        val given = request.query["token"].orEmpty()
        val ok = expected.isNotEmpty() &&
            java.security.MessageDigest.isEqual(expected.toByteArray(), given.toByteArray())
        if (!ok) return HttpResponse(401, "Unauthorized", """{"error":"token"}""")
        return HttpResponse(200, "OK", notifications().toJson())
    }

    private suspend fun events(request: HttpRequest): HttpResponse {
        onPoll()
        val after = request.query["after"]?.toLongOrNull() ?: -1L
        val waitMillis = (request.query["wait"]?.toLongOrNull() ?: DEFAULT_WAIT_MILLIS).coerceIn(0, MAX_WAIT_MILLIS)
        val batch = queue.awaitAfter(after, waitMillis)
        return HttpResponse(200, "OK", batch.toJson())
    }

    companion object {
        const val DEFAULT_WAIT_MILLIS = 20_000L

        /** WebView や途中の仕組みに切られないよう、長く待ちすぎない */
        const val MAX_WAIT_MILLIS = 25_000L
    }
}

/** 中身は決まった文字（英数字と _）だけなので、ライブラリを使わずに組み立てる。 */
internal fun InputBatch.toJson(): String = buildString {
    append("""{"next":""").append(next).append(""","events":[""")
    events.forEachIndexed { index, item ->
        if (index > 0) append(',')
        append("""{"seq":""").append(item.seq)
        append(""","input":"""").append(item.input.wireName).append('"')
        append(""","origin":"""").append(item.origin.wireName).append('"')
        append(""","sentAt":""").append(item.sentAtMillis?.toString() ?: "null")
        append(""","receivedAt":""").append(item.receivedAtMillis)
        append('}')
    }
    append("]}")
}
