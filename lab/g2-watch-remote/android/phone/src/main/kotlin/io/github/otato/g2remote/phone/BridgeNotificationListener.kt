package io.github.otato.g2remote.phone

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import io.github.otato.g2remote.phone.bridge.Bridge
import io.github.otato.g2remote.phone.bridge.BridgeNotification
import io.github.otato.g2remote.phone.bridge.NotificationApp

/**
 * スマホの通知を受け取り、G2 に出すもの（LINE・Google Maps の道案内）だけをブリッジにためる。
 *
 * 使うには、スマホの設定で「通知へのアクセス」を許可する（ブリッジの画面から開ける）。
 * 通知の中身は、スマホの中のメモリにだけ置く（保存も、スマホの外への送信もしない）。
 */
class BridgeNotificationListener : NotificationListenerService() {
    override fun onListenerConnected() {
        Bridge.markListenerConnected(true)
        // つながる前から出ている通知（ナビ中など）も拾う
        activeNotifications?.forEach(::accept)
    }

    override fun onListenerDisconnected() {
        Bridge.markListenerConnected(false)
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        accept(sbn)
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        if (NotificationApp.fromPackage(sbn.packageName) == null) return
        Bridge.notifications.remove(sbn.key)
        Bridge.notificationsChanged()
    }

    private fun accept(sbn: StatusBarNotification) {
        val app = NotificationApp.fromPackage(sbn.packageName) ?: return
        val notification = sbn.notification
        // まとめ用の通知（同じ内容が個別の通知にもある）は使わない
        if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val navigation = notification.category == Notification.CATEGORY_NAVIGATION ||
            (app == NotificationApp.MAPS && notification.flags and Notification.FLAG_ONGOING_EVENT != 0) ||
            // 確かめる用: adb の `cmd notification post nav... <本文>` は道案内として扱う（種類を指定できないため）
            (app == NotificationApp.TEST && sbn.tag?.startsWith("nav") == true)
        // Google Maps の通知は、道案内だけを使う
        if (app == NotificationApp.MAPS && !navigation) return

        val (title, text) = textOf(notification)
        if (title.isBlank() && text.isBlank()) return
        Bridge.notifications.upsert(
            BridgeNotification(
                key = sbn.key,
                app = app,
                title = title,
                text = text,
                postedAt = sbn.postTime,
                navigation = navigation,
            ),
        )
        Bridge.notificationsChanged()
    }

    /** 見出しと本文を取り出す。メッセージ形式（LINE など）は、直近のメッセージを「名前: 本文」で並べる */
    private fun textOf(notification: Notification): Pair<String, String> {
        val extras = notification.extras
        val messaging = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(notification)
        if (messaging != null && messaging.messages.isNotEmpty()) {
            val title = messaging.conversationTitle?.toString()
                ?: extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
            val text = messaging.messages.takeLast(MAX_MESSAGES).joinToString("\n") { message ->
                val sender = message.person?.name?.toString()
                if (sender.isNullOrBlank() || sender == title) message.text.toString() else "$sender: ${message.text}"
            }
            return title to text
        }
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))
            ?.toString().orEmpty()
        val sub = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString()
        return title to listOfNotNull(text.ifBlank { null }, sub?.ifBlank { null }).joinToString("\n")
    }

    private companion object {
        /** 1 つの会話から出す、直近のメッセージの数 */
        const val MAX_MESSAGES = 5
    }
}
