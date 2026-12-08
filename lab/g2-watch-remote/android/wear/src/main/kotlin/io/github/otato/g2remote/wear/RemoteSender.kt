package io.github.otato.g2remote.wear

import android.content.Context
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.Wearable
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.RemoteProtocol
import io.github.otato.g2remote.protocol.WatchMessage
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.tasks.await

sealed interface SendResult {
    data object Sent : SendResult

    /** ブリッジのアプリが入ったスマホが見つからない（アプリが入っていない・Bluetooth が切れている） */
    data object NoBridge : SendResult

    data class Failed(val reason: String?) : SendResult
}

/**
 * 操作をスマホのブリッジへ送る（Wear OS の Data Layer の MessageClient）。
 *
 * - 送り先は、ブリッジの機能名（[RemoteProtocol.BRIDGE_CAPABILITY]）を持つ端末。見つけたら覚えておく
 * - リューズを速く回したときも順番が入れ替わらないよう、1 つずつ送る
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
}
