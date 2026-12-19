package io.github.otato.apptiles.data

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.graphics.drawable.Drawable
import android.icu.text.Collator
import android.os.Build
import io.github.otato.apptiles.model.PinnedApp

/** ランチャー（アプリの一覧）に出るアプリ 1 つ。 */
data class LauncherApp(val app: PinnedApp, val label: String)

/**
 * 時計に入っているアプリを調べる。
 *
 * 読めるのは、ランチャーに出るアプリだけ（マニフェストの `<queries>`）。
 * PackageManager への問い合わせはプロセスをまたぐので、メインスレッドでは呼ばない。
 */
class InstalledApps(context: Context) {
    private val appContext = context.applicationContext
    private val packageManager = appContext.packageManager

    /** ランチャーに出るアプリを、名前の順に返す。このアプリ自身は含めない。 */
    fun launcherApps(): List<LauncherApp> {
        val collator = Collator.getInstance()
        return queryLauncherActivities()
            .map { info ->
                LauncherApp(
                    app = PinnedApp(info.activityInfo.packageName, info.activityInfo.name),
                    label = info.loadLabel(packageManager).toString().trim(),
                )
            }
            .filter { it.app.packageName != appContext.packageName }
            .distinctBy { it.app }
            .sortedWith { a, b -> collator.compare(a.label, b.label) }
    }

    /** アプリのアイコン。見つからなければ null。 */
    fun loadIcon(app: PinnedApp): Drawable? =
        try {
            packageManager.getActivityIcon(ComponentName(app.packageName, app.activityName))
        } catch (_: PackageManager.NameNotFoundException) {
            null
        }

    private fun queryLauncherActivities(): List<ResolveInfo> {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            packageManager.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION")
            packageManager.queryIntentActivities(intent, 0)
        }
    }

    companion object {
        /**
         * ランチャーから開くのと同じ形で開く Intent。
         *
         * すでに開いているアプリなら、新しく開き直さず、前の画面のまま前に出す。
         * ほかのアプリを、アクティビティの外（タイル）から開くので、新しいタスクで開く（Lint の WearRecents は、
         * 自分のアプリの中の画面の移動に向けた注意なので、ここでは当たらない）。
         */
        @SuppressLint("WearRecents")
        fun launchIntent(app: PinnedApp): Intent =
            Intent(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .setComponent(ComponentName(app.packageName, app.activityName))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    }
}
