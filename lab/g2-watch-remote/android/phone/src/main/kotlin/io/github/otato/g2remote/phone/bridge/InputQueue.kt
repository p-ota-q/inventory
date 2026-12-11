package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.RemoteInput
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.merge
import kotlinx.coroutines.withTimeoutOrNull

/** どこから来た操作か。Hub アプリでの表示と、出どころ別の扱い（Watch からは終了させない など）に使う。 */
enum class InputOrigin(val wireName: String) {
    /** Pixel Watch のリモコンから */
    WATCH("watch"),

    /** スマホのブリッジ画面の「テスト入力」から（Watch なしで Hub アプリを確かめるため） */
    PHONE("phone"),
}

data class QueuedInput(
    /** 1 から始まる通し番号。Hub アプリは、受け取った最後の番号を次の問い合わせで渡す。 */
    val seq: Long,
    val input: RemoteInput,
    val origin: InputOrigin,
    /** 送り元の時計での送信時刻（Watch の時計。わからなければ null） */
    val sentAtMillis: Long?,
    /** ブリッジが受け取った時刻（スマホの時計） */
    val receivedAtMillis: Long,
)

/** 1 回の問い合わせへの答え。[next] を次の問い合わせの after に使う。 */
data class InputBatch(
    val events: List<QueuedInput>,
    val next: Long,
)

/**
 * Watch から届いた操作をためておき、Hub アプリの問い合わせ（ロングポーリング）に渡す。
 *
 * - 古い操作（[maxAgeMillis] より前）は渡さない。スマホが止まっていた間の操作を、
 *   あとからまとめて実行してしまわないため。
 * - Hub アプリが知っている番号がこちらより大きいとき（ブリッジが起動し直した）は、
 *   すぐに今の番号を返して合わせ直す。
 */
class InputQueue(
    private val clock: () -> Long = System::currentTimeMillis,
    private val capacity: Int = 32,
    private val maxAgeMillis: Long = 3_000,
) {
    private val lock = Any()
    private val items = ArrayDeque<QueuedInput>()
    private val latestSeq = MutableStateFlow(0L)

    fun push(input: RemoteInput, origin: InputOrigin, sentAtMillis: Long?): QueuedInput = synchronized(lock) {
        val item = QueuedInput(
            seq = latestSeq.value + 1,
            input = input,
            origin = origin,
            sentAtMillis = sentAtMillis,
            receivedAtMillis = clock(),
        )
        items.addLast(item)
        while (items.size > capacity) items.removeFirst()
        latestSeq.value = item.seq
        item
    }

    /**
     * [after] より新しい操作を返す。まだなければ、届くまで最大 [timeoutMillis] 待つ。
     * [after] が負のとき（Hub アプリの起動直後）は、待たずに今の番号だけを返す。
     * [wakeUp] に値が流れたときも、待ちを打ち切って返す（話した文が届いたとき）。
     */
    suspend fun awaitAfter(after: Long, timeoutMillis: Long, wakeUp: Flow<Unit>? = null): InputBatch {
        val current = latestSeq.value
        if (after < 0 || after > current) return InputBatch(emptyList(), current)
        withTimeoutOrNull(timeoutMillis) {
            val inputs = latestSeq.filter { it > after }.map { }
            if (wakeUp == null) inputs.first() else merge(inputs, wakeUp).first()
        }
        return snapshotAfter(after)
    }

    private fun snapshotAfter(after: Long): InputBatch = synchronized(lock) {
        val now = clock()
        InputBatch(
            events = items.filter { it.seq > after && now - it.receivedAtMillis <= maxAgeMillis },
            next = latestSeq.value,
        )
    }
}
