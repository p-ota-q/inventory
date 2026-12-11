package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.DictationCheck
import io.github.otato.g2remote.protocol.DictationReply
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.checkDictation
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/** ブリッジ画面に出す状態。 */
data class BridgeStatus(
    val running: Boolean = false,
    val lastInput: QueuedInput? = null,
    /** Hub アプリが最後に問い合わせてきた時刻。画面を消しても問い合わせが続くかを確かめるために出す */
    val lastPollAtMillis: Long? = null,
    val error: String? = null,
    /** 通知を受け取る仕組みがつながっているか（「通知へのアクセス」が許可されているか） */
    val listenerConnected: Boolean = false,
    /** ためている通知の数（道案内を除く） */
    val notificationCount: Int = 0,
    /** 道案内が出ているか */
    val navigating: Boolean = false,
    /** 最後に受け取った、話した文（中身は画面に出さず、時刻と字数だけ） */
    val lastDictation: Dictation? = null,
)

/**
 * アプリの中で 1 つだけ持つ、ブリッジの入れ物（操作の待ち行列・通知・画面に出す状態）。
 * サービス（BridgeService・BridgeNotificationListener）と画面（MainActivity）から使う。
 */
object Bridge {
    val queue = InputQueue()
    val notifications = NotificationStore()
    val dictations = DictationStore()

    private val mutableStatus = MutableStateFlow(BridgeStatus())
    val status: StateFlow<BridgeStatus> = mutableStatus.asStateFlow()

    fun push(input: RemoteInput, origin: InputOrigin, sentAtMillis: Long?) {
        val item = queue.push(input, origin, sentAtMillis)
        mutableStatus.update { it.copy(lastInput = item) }
    }

    /**
     * Watch で話した文を受け取る。G2 のアプリが少し前（[HUB_ALIVE_MILLIS] 以内）に問い合わせてきていれば、
     * すぐ G2 に出るので [DictationReply.SHOWN]、そうでなければ [DictationReply.WAITING] を返す。
     * Watch の送り直し（送った時刻と文が同じ）は、ためずに同じように答える。
     */
    fun receiveDictation(raw: String, sentAtMillis: Long?, now: Long = System.currentTimeMillis()): DictationReply =
        when (val check = checkDictation(raw)) {
            DictationCheck.Empty -> DictationReply.EMPTY
            is DictationCheck.TooLong -> DictationReply.TOO_LONG
            is DictationCheck.Ok -> {
                // Watch の送り直しなら、ためずに同じ答えを返す（同じ指示を 2 回 G2 に出さない）
                val item = dictations.push(check.text, sentAtMillis)
                if (item != null) mutableStatus.update { it.copy(lastDictation = item) }
                val polledAt = status.value.lastPollAtMillis
                if (polledAt != null && now - polledAt <= HUB_ALIVE_MILLIS) DictationReply.SHOWN else DictationReply.WAITING
            }
        }

    /**
     * G2 のアプリが動いているとみなす、最後の問い合わせからの時間。
     * Hub アプリは、ブリッジの待ち（最大 25 秒）が終わるたびに問い合わせ直す
     */
    private const val HUB_ALIVE_MILLIS = 35_000L

    fun markPolled() {
        mutableStatus.update { it.copy(lastPollAtMillis = System.currentTimeMillis()) }
    }

    fun markRunning(running: Boolean, error: String? = null) {
        mutableStatus.update { it.copy(running = running, error = error) }
    }

    fun markListenerConnected(connected: Boolean) {
        mutableStatus.update { it.copy(listenerConnected = connected) }
    }

    /** 通知が変わったら呼ぶ（画面の件数を更新する） */
    fun notificationsChanged() {
        val snapshot = notifications.snapshot()
        mutableStatus.update {
            it.copy(notificationCount = snapshot.messages.size, navigating = snapshot.navigation != null)
        }
    }
}
