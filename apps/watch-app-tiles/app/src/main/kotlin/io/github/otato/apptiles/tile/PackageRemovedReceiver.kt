package io.github.otato.apptiles.tile

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * 時計からアプリが消されたとき、タイルを描き直す。
 *
 * タイルは更新の間隔を決めていないので、頼まないと描き直されない。
 * これがないと、消したアプリのアイコンがタイルに残り、押しても何も開かない（設定の画面を開くまで）。
 * `PACKAGE_FULLY_REMOVED` はシステムだけが送れる知らせで、マニフェストに書いたまま受け取れる
 * （Android 8 からの暗黙のブロードキャストの制限の例外）。見えるのは `<queries>` のランチャーのアプリだけ。
 */
class PackageRemovedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_PACKAGE_FULLY_REMOVED) return
        AppsTileService.requestUpdateAll(context)
    }
}
