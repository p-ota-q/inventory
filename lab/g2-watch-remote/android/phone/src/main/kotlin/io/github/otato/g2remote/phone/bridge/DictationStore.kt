package io.github.otato.g2remote.phone.bridge

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Watch で話した文 1 件 */
data class Dictation(
    /** 1 から始まる通し番号 */
    val seq: Long,
    val text: String,
    /** Watch の時計での送信時刻（わからなければ null） */
    val sentAtMillis: Long?,
    /** ブリッジが受け取った時刻（スマホの時計） */
    val receivedAtMillis: Long,
)

/**
 * Watch で話した文を、G2 のアプリ（Hub アプリ）が受け取るまでためておく。
 *
 * - 文は個人の指示なので、Hub アプリには合言葉つきの `/dictation` でだけ渡す。`/events` には番号（[latest]）だけを載せる
 * - Hub アプリが受け取ったら消す（[take]）。同じ指示を 2 回確かめさせないため
 * - 受け取ってから [maxAgeMillis] を過ぎたものは渡さない。G2 のアプリをあとで開いたとき、古い指示が出てこないように
 * - Watch が答えを待ちきれずに送り直した文（送った時刻と文が同じもの）は、2 回目をためない。
 *   1 回目を Hub アプリが受け取ったあとに届いても、同じ指示を 2 回確かめさせない（[push] が null を返す）
 */
class DictationStore(
    private val clock: () -> Long = System::currentTimeMillis,
    private val capacity: Int = 5,
    private val maxAgeMillis: Long = MAX_AGE_MILLIS,
) {
    private val lock = Any()
    private val items = ArrayDeque<Dictation>()
    private val latestSeq = MutableStateFlow(0L)

    /** 最近受け取った文の、送った時刻と文（送り直しを見分けるため。渡して消したあとも覚えておく） */
    private val seen = ArrayDeque<Pair<Long, String>>()

    /** 最後に受け取った文の番号（まだなければ 0） */
    val latest: StateFlow<Long> = latestSeq.asStateFlow()

    /** 文をためる。Watch の送り直し（送った時刻と文が、最近受け取ったものと同じ）なら、ためずに null を返す */
    fun push(text: String, sentAtMillis: Long?): Dictation? = synchronized(lock) {
        if (sentAtMillis != null) {
            val key = sentAtMillis to text
            if (key in seen) return@synchronized null
            seen.addLast(key)
            while (seen.size > SEEN_CAPACITY) seen.removeFirst()
        }
        val item = Dictation(latestSeq.value + 1, text, sentAtMillis, clock())
        items.addLast(item)
        while (items.size > capacity) items.removeFirst()
        latestSeq.value = item.seq
        item
    }

    /** まだ渡していない、新しい文を渡して消す（古い順） */
    fun take(): List<Dictation> = synchronized(lock) {
        val now = clock()
        val fresh = items.filter { now - it.receivedAtMillis <= maxAgeMillis }
        items.clear()
        fresh
    }

    companion object {
        /** G2 のアプリをあとから開いても出す時間（2 分） */
        const val MAX_AGE_MILLIS = 120_000L

        /** 送り直しを見分けるために覚えておく数 */
        private const val SEEN_CAPACITY = 20
    }
}

/** `/dictation` の答え */
internal fun List<Dictation>.toJson(latest: Long): String = buildString {
    append("""{"latest":""").append(latest).append(""","items":[""")
    this@toJson.forEachIndexed { index, item ->
        if (index > 0) append(',')
        append("""{"seq":""").append(item.seq)
        append(""","text":""").append(jsonString(item.text))
        append(""","sentAt":""").append(item.sentAtMillis?.toString() ?: "null")
        append(""","receivedAt":""").append(item.receivedAtMillis)
        append('}')
    }
    append("]}")
}
