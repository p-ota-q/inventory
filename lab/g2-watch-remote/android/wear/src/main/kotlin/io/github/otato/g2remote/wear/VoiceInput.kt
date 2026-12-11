package io.github.otato.g2remote.wear

import android.app.RemoteInput
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.wear.input.RemoteInputIntentHelper
import io.github.otato.g2remote.protocol.DictationReply
import io.github.otato.g2remote.protocol.RemoteProtocol

/**
 * Watch に入っている音声入力を呼ぶ。
 *
 * - まず音声認識（RecognizerIntent）を開く。話し終えると文字になって返ってくる
 * - 音声認識がない Watch では、Wear OS の文字入力の画面（音声入力・キーボードを選べる）を開く
 *
 * 言葉は Watch の言語の設定に従う（日本語に決め打ちしない）。
 */
object VoiceInput {
    private const val RESULT_KEY = "g2remote_dictation"
    private const val PROMPT = "Claude Code への指示"

    fun recognizerIntent(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_PROMPT, PROMPT)

    fun textInputIntent(): Intent {
        val intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
        RemoteInputIntentHelper.putRemoteInputsExtra(intent, listOf(RemoteInput.Builder(RESULT_KEY).setLabel(PROMPT).build()))
        RemoteInputIntentHelper.putTitleExtra(intent, "G2 に話す")
        return intent
    }

    /** 音声認識の結果（一番確からしい候補）。やめたときは null */
    fun recognizedText(data: Intent?): String? =
        data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()

    /** 文字入力の画面の結果。やめたときは null */
    fun typedText(data: Intent?): String? =
        data?.let { RemoteInput.getResultsFromIntent(it)?.getCharSequence(RESULT_KEY)?.toString() }
}

/** 話した文を送った結果を、Watch の画面の一番下に出す短い文にする */
fun dictationNotice(result: DictationResult): String = when (result) {
    is DictationResult.Replied -> when (result.reply) {
        DictationReply.SHOWN -> "G2 で確かめて送る"
        DictationReply.WAITING -> "G2 のアプリを開くと出る"
        DictationReply.EMPTY -> "聞き取れませんでした"
        DictationReply.TOO_LONG -> "長すぎます（${RemoteProtocol.PROMPT_MAX_CHARS} 字まで）"
        DictationReply.BAD_REQUEST -> "スマホのアプリの版が違う"
    }
    DictationResult.NoBridge -> "ブリッジなし"
    is DictationResult.Failed -> "送れません（ブリッジは動いている？）"
}
