package io.github.otato.g2remote.phone.bridge

import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.map
import java.io.IOException

/** HTTP のリクエストのうち、ブリッジが見る部分。 */
data class HttpRequest(
    val method: String,
    val path: String,
    val query: Map<String, String>,
    /** `?` から後ろ（PC へ取り次ぐときに、そのまま渡す） */
    val rawQuery: String = "",
    /** ヘッダー（名前は小文字） */
    val headers: Map<String, String> = emptyMap(),
    /** 本文（POST のときだけ） */
    val body: ByteArray? = null,
) {
    companion object {
        /** `GET /events?after=3&wait=20000 HTTP/1.1` の形を読む。形が違えば null。 */
        fun parseRequestLine(line: String): HttpRequest? {
            val parts = line.trim().split(' ')
            if (parts.size != 3 || !parts[2].startsWith("HTTP/")) return null
            val target = parts[1]
            val path = target.substringBefore('?')
            val rawQuery = target.substringAfter('?', "")
            val query = rawQuery
                .split('&')
                .filter { it.isNotEmpty() }
                .associate { it.substringBefore('=') to it.substringAfter('=', "") }
            return HttpRequest(parts[0], path, query, rawQuery)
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
            // PC への取り次ぎ（/pc/...）は、合言葉を Authorization で受け、JSON を POST で受ける
            append("Access-Control-Allow-Origin: *\r\n")
            append("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n")
            append("Access-Control-Allow-Headers: Content-Type, Authorization\r\n")
            append("Access-Control-Allow-Private-Network: true\r\n")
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
 * - `GET /dictation?token=<合言葉>`: Watch で話した文（渡したら消す）
 *
 * 127.0.0.1 は、スマホの中のほかのアプリからも読める。通知と話した文には個人の内容が入るので、
 * 合言葉（ブリッジの画面に出る。G2 のアプリに 1 回だけ入れる）がないと答えない。
 * 操作（`/events`）は個人の情報を含まないので、合言葉なしで答える。
 * `/events` には、話した文の番号（`dictation`）だけを載せる。Hub アプリは番号が増えたら `/dictation` を読む。
 * `/events?dictation=<知っている番号>` で問い合わせると、新しい文が届いたときも待ちを打ち切って答える。
 *
 * - `GET|POST /pc/<道>`: PC 側の API（`/api/<道>`）へ取り次ぐ（2026-12-20）。
 *   Even Hub に上げた G2 のアプリは、PC のアドレスを持たないので、ここを通して読む。
 *   合言葉（`Authorization: Bearer`）が要る。行き先と PC の合言葉は、ブリッジに覚えさせたもの（[PcLink]）だけ
 */
class BridgeHttpHandler(
    private val queue: InputQueue,
    /** Hub アプリから問い合わせが来たとき（ブリッジ画面の「最終アクセス」の表示に使う） */
    private val onPoll: () -> Unit = {},
    private val notifications: () -> NotificationSnapshot = { NotificationSnapshot(0, emptyList(), null) },
    private val token: () -> String = { "" },
    private val dictations: DictationStore = DictationStore(),
    /** 取り次ぎ先の PC（まだ覚えていなければ null） */
    private val pc: () -> PcConfig? = { null },
    private val transport: PcTransport = HttpPcTransport(),
) {
    suspend fun handle(request: HttpRequest): HttpResponse {
        if (request.method == "OPTIONS") return HttpResponse(204, "No Content")
        if (request.path.startsWith("/pc/")) return forwardToPc(request)
        if (request.method != "GET") return HttpResponse(405, "Method Not Allowed", """{"error":"method"}""")
        return when (request.path) {
            "/health" -> HttpResponse(200, "OK", """{"ok":true}""")
            "/events" -> events(request)
            "/notifications" -> notifications(request)
            "/dictation" -> dictation(request)
            else -> HttpResponse(404, "Not Found", """{"error":"not_found"}""")
        }
    }

    /** 合言葉が合うか（合言葉がまだ決まっていないときは、誰にも答えない） */
    private fun authorized(request: HttpRequest): Boolean {
        val expected = token()
        val bearer = request.headers["authorization"]?.takeIf { it.startsWith("Bearer ") }?.removePrefix("Bearer ")
        val given = bearer ?: request.query["token"].orEmpty()
        return expected.isNotEmpty() &&
            java.security.MessageDigest.isEqual(expected.toByteArray(), given.toByteArray())
    }

    /** PC 側の API へ取り次ぐ。答えの中身は、そのまま返す（PC の合言葉が違うときだけ、言い換える） */
    private suspend fun forwardToPc(request: HttpRequest): HttpResponse {
        if (!authorized(request)) return unauthorized()
        if (request.method != "GET" && request.method != "POST") {
            return HttpResponse(405, "Method Not Allowed", """{"error":"method"}""")
        }
        if (request.path.split('/').any { it == ".." }) return HttpResponse(400, "Bad Request", """{"error":"path"}""")
        val config = pc() ?: return pcError(503, PC_NOT_SET)
        // ブリッジの合言葉（?token=）は PC へ渡さない
        val query = request.rawQuery.split('&').filter { it.isNotEmpty() && !it.startsWith("token=") }.joinToString("&")
        val target = "/api" + request.path.removePrefix("/pc") + if (query.isEmpty()) "" else "?$query"
        val reply = try {
            transport.send(config, request.method, target, if (request.method == "POST") request.body ?: ByteArray(0) else null)
        } catch (_: IOException) {
            return pcError(502, PC_UNREACHABLE)
        }
        if (reply.status == 401) return pcError(502, PC_BAD_TOKEN)
        return HttpResponse(reply.status, if (reply.status in 200..299) "OK" else "Error", reply.body)
    }

    private fun pcError(status: Int, message: String) =
        HttpResponse(status, if (status == 503) "Service Unavailable" else "Bad Gateway", """{"error":"$message"}""")

    private fun unauthorized() = HttpResponse(401, "Unauthorized", """{"error":"token"}""")

    private fun notifications(request: HttpRequest): HttpResponse {
        if (!authorized(request)) return unauthorized()
        return HttpResponse(200, "OK", notifications().toJson())
    }

    private fun dictation(request: HttpRequest): HttpResponse {
        if (!authorized(request)) return unauthorized()
        return HttpResponse(200, "OK", dictations.take().toJson(dictations.latest.value))
    }

    private suspend fun events(request: HttpRequest): HttpResponse {
        onPoll()
        val after = request.query["after"]?.toLongOrNull() ?: -1L
        val waitMillis = (request.query["wait"]?.toLongOrNull() ?: DEFAULT_WAIT_MILLIS).coerceIn(0, MAX_WAIT_MILLIS)
        // Hub アプリが知らない、話した文があれば待たずに答える。なければ、届いたときに待ちを打ち切る
        val known = request.query["dictation"]?.toLongOrNull()
        val batch = when {
            known == null -> queue.awaitAfter(after, waitMillis)
            dictations.latest.value != known -> queue.awaitAfter(after, 0)
            else -> queue.awaitAfter(after, waitMillis, dictations.latest.filter { it != known }.map { })
        }
        return HttpResponse(200, "OK", batch.toJson(dictations.latest.value))
    }

    companion object {
        /** G2 にそのまま出す文（JSON に入れるので、" と \ は使わない） */
        const val PC_NOT_SET = "PC が未設定（ブリッジの画面で設定する）"
        const val PC_UNREACHABLE = "PC につながらない（Tailscale と PC を確かめる）"
        const val PC_BAD_TOKEN = "PC の合言葉が違う（ブリッジで PC を設定し直す）"

        const val DEFAULT_WAIT_MILLIS = 20_000L

        /** WebView や途中の仕組みに切られないよう、長く待ちすぎない */
        const val MAX_WAIT_MILLIS = 25_000L
    }
}

/**
 * 中身は決まった文字（英数字と _）だけなので、ライブラリを使わずに組み立てる。
 * [dictation]: 最後に受け取った、話した文の番号（中身は載せない）
 */
internal fun InputBatch.toJson(dictation: Long): String = buildString {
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
    append("""],"dictation":""").append(dictation).append('}')
}
