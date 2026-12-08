package io.github.otato.g2remote.wear

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status

/**
 * リモコンを「進行中のアクティビティ」として出す。
 *
 * Wear OS 5 以降は、進行中のアクティビティがあるアプリは、操作がない間も文字盤に戻されずに前面に残る。
 * 「操作がなければすぐ文字盤に戻る」設定にしていても、リモコンだけは画面が消えても前面に残り、
 * ジェスチャーを受け取り続けられる（2026-12-08、実機で、画面が消えた瞬間に文字盤に戻されていた）。
 *
 * 文字盤から自分で戻ったときは、文字盤の進行中のアイコンを 1 回押すと、リモコンに戻れる。
 * やめるときは、通知の「終了」を押す。
 */
object RemoteOngoingActivity {
    private const val CHANNEL_ID = "remote"
    private const val NOTIFICATION_ID = 1

    /** 通知の「終了」から開いたときの印 */
    const val ACTION_STOP = "io.github.otato.g2remote.wear.STOP"

    fun start(context: Context) {
        // 通知の許可がないと出せない（許可は画面で求める）
        val granted = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        if (!granted) return

        context.getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "リモコンの動作中", NotificationManager.IMPORTANCE_LOW),
        )
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val stop = PendingIntent.getActivity(
            context,
            1,
            Intent(context, MainActivity::class.java)
                .setAction(ACTION_STOP)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_remote)
            .setContentTitle("G2 リモコン")
            .setContentText("動作中（終了は「終了」）")
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(0, "終了", stop)

        OngoingActivity.Builder(context, NOTIFICATION_ID, notification)
            .setStaticIcon(R.drawable.ic_stat_remote)
            .setTouchIntent(open)
            .setTitle("G2 リモコン")
            .setStatus(Status.Builder().addTemplate("G2 リモコン").build())
            .build()
            .apply(context)
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification.build())
    }

    fun stop(context: Context) {
        NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
    }
}
