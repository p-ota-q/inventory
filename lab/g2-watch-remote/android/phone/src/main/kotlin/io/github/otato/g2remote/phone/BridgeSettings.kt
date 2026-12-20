package io.github.otato.g2remote.phone

import android.content.Context
import io.github.otato.g2remote.phone.bridge.PcConfig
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

    /**
     * 取り次ぎ先の PC（行き先と、PC 側の API の合言葉）。PC で `npm run pc:link` を動かして出るリンクで覚えさせる。
     * このアプリの中だけに置く（リポジトリにも、Even Hub に上げる G2 のアプリにも入れない）
     */
    var pc: PcConfig?
        get() {
            val url = prefs.getString(KEY_PC_URL, null) ?: return null
            val token = prefs.getString(KEY_PC_TOKEN, null) ?: return null
            return PcConfig(url, token)
        }
        set(value) {
            prefs.edit().apply {
                if (value == null) {
                    remove(KEY_PC_URL)
                    remove(KEY_PC_TOKEN)
                } else {
                    putString(KEY_PC_URL, value.baseUrl)
                    putString(KEY_PC_TOKEN, value.token)
                }
            }.apply()
        }

    private fun newToken(): String {
        val random = SecureRandom()
        return (1..TOKEN_LENGTH).map { TOKEN_CHARS[random.nextInt(TOKEN_CHARS.length)] }.joinToString("")
    }

    private companion object {
        const val KEY_AUTO_START = "auto_start"
        const val KEY_TOKEN = "token"
        const val KEY_PC_URL = "pc_url"
        const val KEY_PC_TOKEN = "pc_token"
        const val TOKEN_LENGTH = 8
        const val TOKEN_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"
    }
}
