package io.github.otato.apptiles.model

/**
 * 並べるアプリの一覧の書き換え。どれも新しい一覧を返し、元の一覧は変えない。
 *
 * 一覧には、アンインストールなどで見つからなくなったアプリが残っていることがある。
 * 画面に出ている並び（見つかるものだけ）と同じ意味で動かすため、書き換えの前に [keepOnly] で除いておく。
 */
object PinnedAppsEdits {

    /** [present] にあるものだけを、順番を変えずに残す。 */
    fun keepOnly(apps: List<PinnedApp>, present: Set<PinnedApp>): List<PinnedApp> =
        apps.filter { it in present }

    /** 入っていれば外し、なければ最後に足す。[limit] に達していれば足さない。 */
    fun toggle(apps: List<PinnedApp>, app: PinnedApp, limit: Int): List<PinnedApp> = when {
        app in apps -> apps - app
        apps.size >= limit -> apps
        else -> apps + app
    }

    /** [app] を [delta] だけ動かす（負なら前へ）。端を越える分は端で止める。 */
    fun move(apps: List<PinnedApp>, app: PinnedApp, delta: Int): List<PinnedApp> {
        val from = apps.indexOf(app)
        if (from < 0) return apps
        val to = (from + delta).coerceIn(0, apps.lastIndex)
        if (to == from) return apps
        return apps.toMutableList().apply {
            removeAt(from)
            add(to, app)
        }
    }

    fun remove(apps: List<PinnedApp>, app: PinnedApp): List<PinnedApp> = apps - app
}
