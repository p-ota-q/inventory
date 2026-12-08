package io.github.otato.g2remote.wear

import android.Manifest
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.mutableStateOf
import androidx.wear.ambient.AmbientLifecycleObserver

/**
 * リモコンの画面。常時表示（アンビエント）に対応させ、画面が暗くなってもアプリを前に残す。
 * 手首を上げたら、文字盤に戻らずに、そのままこの画面で操作できるようにするため。
 * 「進行中のアクティビティ」（[RemoteOngoingActivity]）も出して、操作がない間に文字盤へ戻されないようにする。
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

    // 通知の許可を求め、許可されたら進行中のアクティビティを出す
    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) RemoteOngoingActivity.start(applicationContext)
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (handleStop(intent)) return
        lifecycle.addObserver(ambientObserver)
        val sender = RemoteSender(applicationContext)
        setContent {
            RemoteScreen(sender = sender, ambient = ambient.value, onExit = ::exitRemote)
        }
        notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleStop(intent)
    }

    /** 通知の「終了」から開かれたら、閉じる */
    private fun handleStop(intent: Intent?): Boolean {
        if (intent?.action != RemoteOngoingActivity.ACTION_STOP) return false
        exitRemote()
        return true
    }

    /**
     * リモコンを閉じる（右へのスワイプ・通知の「終了」）。進行中のアクティビティも消す。
     * リューズを押して文字盤に戻ったときは閉じない（進行中のアイコンから 1 回で戻れる）。
     */
    private fun exitRemote() {
        RemoteOngoingActivity.stop(applicationContext)
        finishAndRemoveTask()
    }
}
