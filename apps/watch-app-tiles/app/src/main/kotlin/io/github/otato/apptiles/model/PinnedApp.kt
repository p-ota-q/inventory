package io.github.otato.apptiles.model

/**
 * タイルに並べるアプリ 1 つ。
 *
 * パッケージ名と、起動する画面（ランチャーに出るアクティビティ）の名前で決める。
 * 1 つのパッケージがランチャーに複数の画面を出すこともあるので、パッケージ名だけでは決めない。
 */
data class PinnedApp(val packageName: String, val activityName: String) {

    /** 保存用の 1 行の文字列。`ComponentName.flattenToString()` と同じ形（`パッケージ/クラス`）。 */
    fun flatten(): String = "$packageName/$activityName"

    companion object {
        /** [flatten] の形の文字列から戻す。形が違えば null。 */
        fun parse(value: String): PinnedApp? {
            val text = value.trim()
            val slash = text.indexOf('/')
            if (slash <= 0 || slash == text.lastIndex) return null
            val packageName = text.substring(0, slash)
            val shortOrFull = text.substring(slash + 1)
            if (packageName.any { it.isWhitespace() || it == '/' }) return null
            if (shortOrFull.any { it.isWhitespace() || it == '/' }) return null
            // ComponentName の短い形（`.MainActivity`）も受け付ける
            val activityName = if (shortOrFull.startsWith(".")) packageName + shortOrFull else shortOrFull
            return PinnedApp(packageName, activityName)
        }
    }
}
