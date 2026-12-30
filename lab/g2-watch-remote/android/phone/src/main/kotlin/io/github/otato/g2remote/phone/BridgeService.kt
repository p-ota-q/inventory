package io.github.otato.g2remote.phone

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.Wearable
import io.github.otato.g2remote.phone.bridge.Bridge
import io.github.otato.g2remote.phone.bridge.BridgeHttpHandler
import io.github.otato.g2remote.phone.bridge.InputOrigin
import io.github.otato.g2remote.phone.bridge.LoopbackHttpServer
import io.github.otato.g2remote.protocol.DictationMessage
import io.github.otato.g2remote.protocol.DictationReply
import io.github.otato.g2remote.protocol.RemoteProtocol
import io.github.otato.g2remote.protocol.WatchMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel

/**
 * ブリッジの本体。フォアグラウンド サービスとして動かし、画面を消しても止まらないようにする。
 *
 * - Watch からのメッセージ（MessageClient）を受け取り、[Bridge.queue] に積む
 * - Watch で話した文（MessageClient の sendRequest）を受け取り、[Bridge.dictations] にためて、結果を答える
 * - 127.0.0.1:[RemoteProtocol.BRIDGE_PORT] で待ち受け、Hub アプリの問い合わせに答える
 *
 * Watch からのメッセージは、このサービスが動いている間だけ受け取る（止めているときの操作は捨てる）。
 */
class BridgeService : Service(), MessageClient.OnMessageReceivedListener, MessageClient.RpcService {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var server: LoopbackHttpServer? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        ServiceCompat.startForeground(
            this,
            NOTIFICATION_ID,
            buildNotification(),
            ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
        )
        if (server == null) startBridge()
        return START_STICKY
    }

    private fun startBridge() {
        val settings = BridgeSettings(applicationContext)
        val handler = BridgeHttpHandler(
            Bridge.queue,
            onPoll = Bridge::markPolled,
            notifications = Bridge.notifications::snapshot,
            token = { settings.token },
            dictations = Bridge.dictations,
            pc = { settings.pc },
        )
        val newServer = LoopbackHttpServer(RemoteProtocol.BRIDGE_PORT, handler, scope)
        try {
            newServer.start()
        } catch (e: Exception) {
            Bridge.markRunning(false, "待ち受けを始められません（${RemoteProtocol.BRIDGE_PORT} 番）: ${e.message}")
            stopSelf()
            return
        }
        server = newServer
        Wearable.getMessageClient(this).addListener(this)
        Wearable.getMessageClient(this).addRpcService(this, RemoteProtocol.DICTATION_PATH)
        Bridge.markRunning(true)
    }

    override fun onMessageReceived(event: MessageEvent) {
        if (event.path != RemoteProtocol.MESSAGE_PATH) return
        val message = WatchMessage.decode(event.data) ?: return
        Bridge.push(message.input, InputOrigin.WATCH, message.sentAtMillis)
    }

    override fun onRequest(nodeId: String, path: String, request: ByteArray): Task<ByteArray> {
        if (path != RemoteProtocol.DICTATION_PATH) return Tasks.forResult(DictationReply.BAD_REQUEST.encode())
        val message = DictationMessage.decode(request) ?: return Tasks.forResult(DictationReply.BAD_REQUEST.encode())
        return Tasks.forResult(Bridge.receiveDictation(message.text, message.sentAtMillis).encode())
    }

    override fun onDestroy() {
        Wearable.getMessageClient(this).removeListener(this)
        Wearable.getMessageClient(this).removeRpcService(this)
        server?.stop()
        server = null
        scope.cancel()
        if (Bridge.status.value.error == null) Bridge.markRunning(false)
        super.onDestroy()
    }

    private fun buildNotification(): Notification {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "ブリッジの動作中", NotificationManager.IMPORTANCE_LOW),
        )
        val openApp = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val stop = PendingIntent.getService(
            this,
            1,
            Intent(this, BridgeService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_bridge)
            .setContentTitle("G2 Watch リモコン")
            .setContentText("Watch の操作を G2 のアプリへ中継しています")
            .setContentIntent(openApp)
            .addAction(0, "停止", stop)
            .setOngoing(true)
            .build()
    }

    companion object {
        private const val CHANNEL_ID = "bridge"
        private const val NOTIFICATION_ID = 1
        private const val ACTION_STOP = "io.github.otato.g2remote.STOP"

        fun start(context: Context) {
            context.startForegroundService(Intent(context, BridgeService::class.java))
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, BridgeService::class.java))
        }
    }
}
