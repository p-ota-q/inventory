package io.github.otato.g2remote.phone

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * スマホの起動時（と、このアプリを入れ直したとき）に、ブリッジを自動で開始する。
 * 毎回ブリッジの画面で「開始」を押さなくてよいようにするため。設定でオフにできる。
 *
 * フォアグラウンド サービスの種類は specialUse なので、起動時に始めてよい（Android 15 で起動時に始められなくなったのは、
 * dataSync・camera・mediaPlayback・phoneCall・mediaProjection・microphone の種類）。
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action
        if (action != Intent.ACTION_BOOT_COMPLETED && action != Intent.ACTION_MY_PACKAGE_REPLACED) return
        if (!BridgeSettings(context).autoStart) return
        BridgeService.start(context)
    }
}
