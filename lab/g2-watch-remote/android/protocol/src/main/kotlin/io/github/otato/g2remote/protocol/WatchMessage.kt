package io.github.otato.g2remote.protocol

/**
 * Watch からスマホへ送る 1 回分の操作（Wear OS の Data Layer の MessageClient で送る）。
 *
 * 中身は UTF-8 の文字列 `"<操作の名前>\n<送った時刻のミリ秒>"`（例: `"tap\n1765170000000"`）。
 * 送った時刻は、Hub アプリで遅延を表示するために使う（Watch とスマホの時計のずれの分だけ誤差がある）。
 */
data class WatchMessage(
    val input: RemoteInput,
    val sentAtMillis: Long,
) {
    fun encode(): ByteArray = "${input.wireName}\n$sentAtMillis".encodeToByteArray()

    companion object {
        /** 形が合わないものは null を返す（古い版・別のアプリからのメッセージを無視するため）。 */
        fun decode(bytes: ByteArray): WatchMessage? {
            val parts = bytes.decodeToString().split('\n')
            if (parts.size != 2) return null
            val input = RemoteInput.fromWireName(parts[0]) ?: return null
            val sentAt = parts[1].toLongOrNull() ?: return null
            return WatchMessage(input, sentAt)
        }
    }
}
