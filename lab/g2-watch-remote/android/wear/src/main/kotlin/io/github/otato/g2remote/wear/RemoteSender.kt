package io.github.otato.g2remote.wear

import android.content.Context
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.Wearable
import io.github.otato.g2remote.protocol.DictationMessage
import io.github.otato.g2remote.protocol.DictationReply
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.RemoteProtocol
import io.github.otato.g2remote.protocol.WatchMessage
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull

sealed interface SendResult {
    data object Sent : SendResult

    /** ブリッジのアプリが入ったスマホが見つからない（アプリが入っていない・Bluetooth が切れている） */
    data object NoBridge : SendResult

    data class Failed(val reason: String?) : SendResult
}

/** 話した文を送った結果 */
sealed interface DictationResult {
    /** ブリッジが受け取って答えた */
    data class Replied(val reply: DictationReply) : DictationResult

    data object NoBridge : DictationResult

    /** 送れなかった・答えがなかった（ブリッジのサービスが止まっているときも、ここになる） */
    data class Failed(val reason: String?) : DictationResult
}

/**
 * 操作をスマホのブリッジへ送る（Wear OS の Data Layer の MessageClient）。
 *
 * - 送り先は、ブリッジの機能名（[RemoteProtocol.BRIDGE_CAPABILITY]）を持つ端末。見つけたら覚えておく
 * - リューズを速く回したときも順番が入れ替わらないよう、1 つずつ送る
 * - 話した文は sendRequest で送り、ブリッジの答え（G2 に出たか）を受け取る
 */
class RemoteSender(context: Context) {
    private val capabilityClient = Wearable.getCapabilityClient(context)
    private val messageClient = Wearable.getMessageClient(context)
    private val mutex = Mutex()

    @Volatile
    private var bridgeNodeId: String? = null

    suspend fun send(input: RemoteInput): SendResult = mutex.withLock {
        val payload = WatchMessage(input, System.currentTimeMillis()).encode()
        val cached = bridgeNodeId
        if (cached != null && trySend(cached, payload)) return@withLock SendResult.Sent
        // 覚えていた送り先に送れなかった（スマホが変わった・つなぎ直した）ら、探し直して 1 回だけやり直す
        val found = try {
            findBridgeNode()
        } catch (e: Exception) {
            return@withLock SendResult.Failed(e.message)
        } ?: return@withLock SendResult.NoBridge
        if (trySend(found, payload)) SendResult.Sent else SendResult.Failed("送れませんでした")
    }

    /**
     * 話した文を送る。操作とは順番を合わせなくてよいので、[mutex] を待たない
     * （答えを待つ間も、G2 の操作を止めないため）。
     */
    suspend fun sendDictation(text: String): DictationResult {
        val payload = DictationMessage(text, System.currentTimeMillis()).encode()
        val cached = bridgeNodeId
        if (cached != null) {
            tryRequest(cached, payload)?.let { return it }
        }
        val found = try {
            findBridgeNode()
        } catch (e: Exception) {
            return DictationResult.Failed(e.message)
        } ?: return DictationResult.NoBridge
        return tryRequest(found, payload) ?: DictationResult.Failed("答えがありません")
    }

    /** 送って答えを待つ。送れない・答えがないときは null */
    private suspend fun tryRequest(nodeId: String, payload: ByteArray): DictationResult? = try {
        val reply = withTimeoutOrNull(REQUEST_TIMEOUT_MILLIS) {
            messageClient.sendRequest(nodeId, RemoteProtocol.DICTATION_PATH, payload).await()
        }
        if (reply == null) {
            null
        } else {
            DictationResult.Replied(DictationReply.decode(reply) ?: DictationReply.BAD_REQUEST)
        }
    } catch (_: Exception) {
        bridgeNodeId = null
        null
    }

    private suspend fun trySend(nodeId: String, payload: ByteArray): Boolean = try {
        messageClient.sendMessage(nodeId, RemoteProtocol.MESSAGE_PATH, payload).await()
        true
    } catch (_: Exception) {
        bridgeNodeId = null
        false
    }

    private suspend fun findBridgeNode(): String? {
        val info = capabilityClient
            .getCapability(RemoteProtocol.BRIDGE_CAPABILITY, CapabilityClient.FILTER_REACHABLE)
            .await()
        val node = info.nodes.firstOrNull { it.isNearby } ?: info.nodes.firstOrNull()
        bridgeNodeId = node?.id
        return bridgeNodeId
    }

    private companion object {
        /** 話した文の答えを待つ時間。スマホが離れていると、答えが来ないことがある */
        const val REQUEST_TIMEOUT_MILLIS = 10_000L
    }
}
