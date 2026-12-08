package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.RemoteInput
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
)

/**
 * アプリの中で 1 つだけ持つ、ブリッジの入れ物（操作の待ち行列と、画面に出す状態）。
 * サービス（BridgeService）と画面（MainActivity）の両方から使う。
 */
object Bridge {
    val queue = InputQueue()

    private val mutableStatus = MutableStateFlow(BridgeStatus())
    val status: StateFlow<BridgeStatus> = mutableStatus.asStateFlow()

    fun push(input: RemoteInput, origin: InputOrigin, sentAtMillis: Long?) {
        val item = queue.push(input, origin, sentAtMillis)
        mutableStatus.update { it.copy(lastInput = item) }
    }

    fun markPolled() {
        mutableStatus.update { it.copy(lastPollAtMillis = System.currentTimeMillis()) }
    }

    fun markRunning(running: Boolean, error: String? = null) {
        mutableStatus.update { it.copy(running = running, error = error) }
    }
}
