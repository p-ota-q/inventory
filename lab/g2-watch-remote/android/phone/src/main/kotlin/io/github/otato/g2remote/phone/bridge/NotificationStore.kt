package io.github.otato.g2remote.phone.bridge

/**
 * G2 に出す通知の出どころ（このアプリの通知だけを受け取る）。
 *
 * TEST は、adb の `cmd notification post` で出した通知（シェルの通知）。実機では adb を使ったときにしか出ない。
 */
enum class NotificationApp(val wireName: String, val packageName: String, val label: String) {
    LINE("line", "jp.naver.line.android", "LINE"),
    MAPS("maps", "com.google.android.apps.maps", "Google Maps"),
    TEST("test", "com.android.shell", "テスト"),
    ;

    companion object {
        fun fromPackage(packageName: String): NotificationApp? = entries.firstOrNull { it.packageName == packageName }
    }
}

/** ブリッジが受け取った通知 1 件（表示に要る文字だけ） */
data class BridgeNotification(
    /** Android の通知の key（同じ通知の更新は同じ key） */
    val key: String,
    val app: NotificationApp,
    val title: String,
    val text: String,
    val postedAt: Long,
    /** 道案内の通知（Google Maps のナビ中の通知） */
    val navigation: Boolean,
)

data class NotificationSnapshot(
    /** 変わるたびに 1 増える。G2 のアプリは、増えたときだけ書き直す */
    val version: Long,
    /** 道案内以外の通知。新しい順 */
    val messages: List<BridgeNotification>,
    /** いま出ている道案内（なければ null） */
    val navigation: BridgeNotification?,
)

/**
 * 受け取った通知をためておく（スマホの中のメモリだけ。保存はしない）。
 *
 * - メッセージ（LINE など）は、スマホで消されても残す（G2 であとから読めるように）。新しい順に [capacity] 件まで
 * - 道案内は、ナビが終わって通知が消えたら消す
 */
class NotificationStore(private val capacity: Int = 20) {
    private val lock = Any()
    private val messages = ArrayList<BridgeNotification>()
    private var navigation: BridgeNotification? = null
    private var version = 0L

    fun upsert(notification: BridgeNotification) = synchronized(lock) {
        if (notification.navigation) {
            navigation = notification
        } else {
            messages.removeAll { it.key == notification.key }
            messages.add(0, notification)
            messages.sortByDescending { it.postedAt }
            while (messages.size > capacity) messages.removeAt(messages.size - 1)
        }
        version++
    }

    /** スマホで通知が消えた。道案内だけを消す（メッセージは残す） */
    fun remove(key: String) = synchronized(lock) {
        if (navigation?.key == key) {
            navigation = null
            version++
        }
    }

    fun snapshot(): NotificationSnapshot = synchronized(lock) {
        NotificationSnapshot(version, messages.toList(), navigation)
    }
}

/** JSON の文字列にする（引用符・逆斜線・改行などをエスケープする） */
internal fun jsonString(value: String): String = buildString {
    append('"')
    value.forEach { c ->
        when {
            c == '"' -> append("\\\"")
            c == '\\' -> append("\\\\")
            c == '\n' -> append("\\n")
            c == '\r' -> append("\\r")
            c == '\t' -> append("\\t")
            c < ' ' || c == ' ' || c == ' ' -> append("\\u%04x".format(c.code))
            else -> append(c)
        }
    }
    append('"')
}

private fun BridgeNotification.toJson(): String =
    """{"key":${jsonString(key)},"app":"${app.wireName}","title":${jsonString(title)},""" +
        """"text":${jsonString(text)},"postedAt":$postedAt}"""

internal fun NotificationSnapshot.toJson(): String = buildString {
    append("""{"version":""").append(version)
    append(""","messages":[""").append(messages.joinToString(",") { it.toJson() }).append(']')
    append(""","navigation":""").append(navigation?.toJson() ?: "null")
    append('}')
}
