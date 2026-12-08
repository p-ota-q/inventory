package io.github.otato.g2remote.phone

import android.content.Context
import java.security.SecureRandom

/** ブリッジの設定（スマホの中に保存する） */
class BridgeSettings(context: Context) {
    private val prefs = context.getSharedPreferences("bridge", Context.MODE_PRIVATE)

    /** スマホが起動したら、ブリッジを自動で開始するか（はじめはオン） */
    var autoStart: Boolean
        get() = prefs.getBoolean(KEY_AUTO_START, true)
        set(value) = prefs.edit().putBoolean(KEY_AUTO_START, value).apply()

    /**
     * G2 のアプリと共有する合言葉（通知を読むのに要る）。はじめて使うときに作って、保存しておく。
     * 紛らわしい文字（0 と O、1 と l など）は使わない
     */
    val token: String
        get() = prefs.getString(KEY_TOKEN, null) ?: newToken().also { prefs.edit().putString(KEY_TOKEN, it).apply() }

    fun resetToken(): String = newToken().also { prefs.edit().putString(KEY_TOKEN, it).apply() }

    private fun newToken(): String {
        val random = SecureRandom()
        return (1..TOKEN_LENGTH).map { TOKEN_CHARS[random.nextInt(TOKEN_CHARS.length)] }.joinToString("")
    }

    private companion object {
        const val KEY_AUTO_START = "auto_start"
        const val KEY_TOKEN = "token"
        const val TOKEN_LENGTH = 8
        const val TOKEN_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"
    }
}
