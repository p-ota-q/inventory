package io.github.otato.g2remote.wear

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.mutableStateOf
import androidx.wear.ambient.AmbientLifecycleObserver

/**
 * リモコンの画面。常時表示（アンビエント）に対応させ、画面が暗くなってもアプリを前に残す。
 * 手首を上げたら、文字盤に戻らずに、そのままこの画面で操作できるようにするため。
 */
class MainActivity : ComponentActivity() {
    private val ambient = mutableStateOf(false)

    private val ambientObserver = AmbientLifecycleObserver(
        this,
        object : AmbientLifecycleObserver.AmbientLifecycleCallback {
            override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) {
                ambient.value = true
            }

            override fun onExitAmbient() {
                ambient.value = false
            }
        },
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycle.addObserver(ambientObserver)
        val sender = RemoteSender(applicationContext)
        val modeStore = ModeStore(applicationContext)
        setContent {
            RemoteScreen(sender = sender, modeStore = modeStore, ambient = ambient.value)
        }
    }
}
