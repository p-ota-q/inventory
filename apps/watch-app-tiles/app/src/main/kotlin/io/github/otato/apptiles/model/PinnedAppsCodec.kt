package io.github.otato.apptiles.model

/**
 * 並べるアプリの一覧を、保存用の 1 つの文字列にする（1 行に 1 つ、並び順のまま）。
 *
 * DataStore の Preferences は順番のある一覧を持てないので、改行でつないで持つ。
 * アクティビティの名前に改行は入らない。
 */
object PinnedAppsCodec {
    fun encode(apps: List<PinnedApp>): String = apps.distinct().joinToString("\n") { it.flatten() }

    /** 読めない行は飛ばし、同じアプリが 2 度あれば先のほうだけ残す。 */
    fun decode(text: String): List<PinnedApp> =
        text.lineSequence()
            .mapNotNull { PinnedApp.parse(it) }
            .distinct()
            .toList()
}
