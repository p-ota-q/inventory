package io.github.otato.g2remote.protocol

/**
 * Watch で話した文（Claude Code への指示）を、スマホのブリッジへ送る 1 回分。
 *
 * Watch は MessageClient の sendRequest で [RemoteProtocol.DICTATION_PATH] に送り、ブリッジは [DictationReply] で答える。
 * 中身は UTF-8 の文字列 `"<送った時刻のミリ秒>\n<文>"`。文の中の改行は、そのまま残す。
 */
data class DictationMessage(
    val text: String,
    val sentAtMillis: Long,
) {
    fun encode(): ByteArray = "$sentAtMillis\n$text".encodeToByteArray()

    companion object {
        /** 形が合わないものは null を返す */
        fun decode(bytes: ByteArray): DictationMessage? {
            val raw = bytes.decodeToString()
            val newline = raw.indexOf('\n')
            if (newline < 0) return null
            val sentAt = raw.substring(0, newline).toLongOrNull() ?: return null
            return DictationMessage(raw.substring(newline + 1), sentAt)
        }
    }
}

/** 話した文を確かめた結果 */
sealed interface DictationCheck {
    /** 送ってよい（前後の空白を除いた文） */
    data class Ok(val text: String) : DictationCheck

    data object Empty : DictationCheck

    data class TooLong(val length: Int) : DictationCheck
}

/**
 * 話した文を確かめる。前後の空白を除き、空なら [DictationCheck.Empty]、
 * [RemoteProtocol.PROMPT_MAX_CHARS] 字を超えたら [DictationCheck.TooLong]。
 * 字数は UTF-16 の単位で数える（PC 側の API の JavaScript の length と同じ数え方）。
 */
fun checkDictation(raw: String): DictationCheck {
    val text = raw.trim()
    if (text.isEmpty()) return DictationCheck.Empty
    if (text.length > RemoteProtocol.PROMPT_MAX_CHARS) return DictationCheck.TooLong(text.length)
    return DictationCheck.Ok(text)
}

/** 話した文を受け取ったブリッジの答え。Watch の画面に出す文を決める */
enum class DictationReply(val wireName: String) {
    /** G2 のアプリに渡した。G2 で確かめて送る */
    SHOWN("shown"),

    /** ためておいた。G2 のアプリがつながっていない（しばらくの間に開けば出る） */
    WAITING("waiting"),

    /** 文が空だった */
    EMPTY("empty"),

    /** 文が長すぎた */
    TOO_LONG("too_long"),

    /** 形が合わなかった（Watch とスマホのアプリの版が違う） */
    BAD_REQUEST("bad_request"),
    ;

    fun encode(): ByteArray = wireName.encodeToByteArray()

    companion object {
        fun decode(bytes: ByteArray): DictationReply? {
            val name = bytes.decodeToString()
            return entries.firstOrNull { it.wireName == name }
        }
    }
}
