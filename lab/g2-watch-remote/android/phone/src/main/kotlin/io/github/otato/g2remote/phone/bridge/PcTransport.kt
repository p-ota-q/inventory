package io.github.otato.g2remote.phone.bridge

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.IOException
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL

/** PC の答え（状態の番号と、JSON の本文） */
data class PcReply(val status: Int, val body: String)

/** PC へリクエストを送る。つながらないときは IOException */
fun interface PcTransport {
    suspend fun send(config: PcConfig, method: String, pathAndQuery: String, body: ByteArray?): PcReply
}

/**
 * HttpURLConnection で PC へ送る。合言葉は `Authorization: Bearer` で付ける。
 * 待ち時間は、G2 のアプリの待ち（30 秒）より短くし、ブリッジの答えが先に返るようにする
 */
class HttpPcTransport(
    private val connectTimeoutMillis: Int = 5_000,
    private val readTimeoutMillis: Int = 25_000,
) : PcTransport {
    override suspend fun send(config: PcConfig, method: String, pathAndQuery: String, body: ByteArray?): PcReply =
        withContext(Dispatchers.IO) {
            val connection = URL(config.baseUrl + pathAndQuery).openConnection() as HttpURLConnection
            try {
                connection.requestMethod = method
                connection.connectTimeout = connectTimeoutMillis
                connection.readTimeout = readTimeoutMillis
                connection.instanceFollowRedirects = false
                connection.useCaches = false
                connection.setRequestProperty("Authorization", "Bearer ${config.token}")
                connection.setRequestProperty("Accept", "application/json")
                if (body != null) {
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.setFixedLengthStreamingMode(body.size)
                    connection.outputStream.use { it.write(body) }
                }
                val status = connection.responseCode
                val stream = if (status >= 400) connection.errorStream else connection.inputStream
                PcReply(status, stream?.use { readLimited(it) } ?: "")
            } finally {
                connection.disconnect()
            }
        }

    private fun readLimited(input: InputStream): String {
        val bytes = input.readNBytesCompat(MAX_REPLY_BYTES + 1)
        if (bytes.size > MAX_REPLY_BYTES) throw IOException("PC の答えが大きすぎる")
        return bytes.decodeToString()
    }

    private companion object {
        /** 会話の記録をまとめて読むときでも足りる大きさ。これより大きければ失敗にする */
        const val MAX_REPLY_BYTES = 16 * 1024 * 1024
    }
}

/** InputStream.readNBytes は API 33 からなので、自分で読む */
private fun InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(16 * 1024)
    while (out.size() < limit) {
        val read = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (read < 0) break
        out.write(buffer, 0, read)
    }
    return out.toByteArray()
}
