package io.github.otato.g2remote.wear

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.mutableStateOf
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import androidx.wear.ambient.AmbientLifecycleObserver
import io.github.otato.g2remote.protocol.DictationCheck
import io.github.otato.g2remote.protocol.RemoteProtocol
import io.github.otato.g2remote.protocol.checkDictation
import kotlinx.coroutines.launch

/**
 * リモコンの画面。常時表示（アンビエント）に対応させ、画面が暗くなってもアプリを前に残す。
 * 手首を上げたら、文字盤に戻らずに、そのままこの画面で操作できるようにするため。
 * 「進行中のアクティビティ」（[RemoteOngoingActivity]）も出して、操作がない間に文字盤へ戻されないようにする。
 *
 * 画面の長押しかタイル（[VoiceTileService]）で、Watch の音声入力を開き、話した文をスマホへ送る。
 * タイルの「打つ」と、音声入力をやめたときに出る「キーボードで打つ」からは、キーボードで打てる。
 * 話し終えたら（打ち終えたら）この画面に戻るので、そのままダブルピンチで、G2 に出た指示を送れる。
 */
class MainActivity : ComponentActivity() {
    private val ambient = mutableStateOf(false)

    /** 画面の一番下に出す、話した文の結果（次の操作で消す） */
    private val voiceNotice = mutableStateOf<String?>(null)

    /** 「キーボードで打つ」を出しているか（音声入力をやめたとき・聞き取れなかったときに、少しの間だけ出す） */
    private val keyboardOffered = mutableStateOf(false)
    private lateinit var sender: RemoteSender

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

    private val recognizer =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val spoken = VoiceInput.recognizedText(result.data)
            keyboardOffered.value = offersKeyboardAfterVoice(spoken)
            onSpoken(spoken)
        }

    private val textInput =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            onSpoken(VoiceInput.typedText(result.data), emptyNotice = "何も入っていません")
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (handleStop(intent)) return
        lifecycle.addObserver(ambientObserver)
        sender = RemoteSender(applicationContext)
        setContent {
            RemoteScreen(
                sender = sender,
                ambient = ambient.value,
                notice = voiceNotice.value,
                offerKeyboard = keyboardOffered.value,
                onVoice = ::startVoice,
                onKeyboard = ::startKeyboard,
                onClearNotice = { voiceNotice.value = null },
                onEndKeyboardOffer = { keyboardOffered.value = false },
                onExit = ::exitRemote,
            )
        }
        // タイルから開かれたら、すぐ音声入力（キーボード）を開く（画面を作り直したときは開き直さない）。
        // そのときは通知の許可を求める画面を重ねず、許可済みなら進行中のアクティビティだけを出す
        if (savedInstanceState == null && handleStart(intent)) {
            val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
            if (granted) RemoteOngoingActivity.start(applicationContext)
        } else {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (handleStop(intent)) return
        handleStart(intent)
    }

    /** タイルの「話す」「打つ」から開かれたら、音声入力かキーボードを開く */
    private fun handleStart(intent: Intent?): Boolean {
        val start = intent?.getStringExtra(EXTRA_START) ?: return false
        intent.removeExtra(EXTRA_START)
        when (start) {
            START_VOICE -> startVoice()
            START_KEYBOARD -> startKeyboard()
            else -> return false
        }
        return true
    }

    /** 音声入力を開く。音声認識がなければ、Wear OS の文字入力の画面を開く */
    private fun startVoice() {
        voiceNotice.value = null
        keyboardOffered.value = false
        try {
            recognizer.launch(VoiceInput.recognizerIntent())
        } catch (_: ActivityNotFoundException) {
            openTextInput(missing = "音声入力がない")
        }
    }

    /** キーボードで打つ（Wear OS の文字入力の画面を開く） */
    private fun startKeyboard() {
        voiceNotice.value = null
        keyboardOffered.value = false
        openTextInput(missing = "文字入力がない")
    }

    private fun openTextInput(missing: String) {
        try {
            textInput.launch(VoiceInput.textInputIntent())
        } catch (_: ActivityNotFoundException) {
            voiceNotice.value = missing
        }
    }

    /** 話した（打った）文を確かめて送る。やめたとき（null）は何もしない */
    private fun onSpoken(text: String?, emptyNotice: String = "聞き取れませんでした") {
        if (text == null) return
        when (val check = checkDictation(text)) {
            DictationCheck.Empty -> voiceNotice.value = emptyNotice
            is DictationCheck.TooLong -> voiceNotice.value = "長すぎます（${RemoteProtocol.PROMPT_MAX_CHARS} 字まで）"
            is DictationCheck.Ok -> {
                voiceNotice.value = "送信中…"
                lifecycleScope.launch { voiceNotice.value = dictationNotice(sender.sendDictation(check.text)) }
            }
        }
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

    companion object {
        /** タイルから開くときに付ける値の名前と、音声入力・キーボードを開くときの値 */
        const val EXTRA_START = "io.github.otato.g2remote.START"
        const val START_VOICE = "voice"
        const val START_KEYBOARD = "keyboard"
    }
}
