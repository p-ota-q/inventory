package io.github.otato.g2remote.wear

import android.content.Context
import io.github.otato.g2remote.protocol.OperationMode

/** 選んだ操作の形（両手 / 片手）を覚えておく。アプリを開き直しても同じ形で始めるため */
class ModeStore(context: Context) {
    private val prefs = context.getSharedPreferences("settings", Context.MODE_PRIVATE)

    fun load(): OperationMode = OperationMode.fromName(prefs.getString(KEY_MODE, null))

    fun save(mode: OperationMode) {
        prefs.edit().putString(KEY_MODE, mode.name).apply()
    }

    private companion object {
        const val KEY_MODE = "mode"
    }
}
