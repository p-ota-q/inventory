package io.github.otato.g2remote.wear

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.TextButton
import androidx.wear.compose.material3.TextButtonDefaults
import androidx.wear.compose.material3.onehandedgesture.OneHandedGestureAction
import androidx.wear.compose.material3.onehandedgesture.oneHandedGesture
import androidx.wear.compose.material3.onehandedgesture.rememberOneHandedGestureConfiguration
import io.github.otato.g2remote.protocol.RemoteInput
import kotlinx.coroutines.launch

/**
 * リューズをどれだけ回したら 1 回のスクロールにするか（px）。
 * 実機で回して、R1 のスワイプ 1 回と同じくらいの感覚になるように調整する。
 */
private const val ROTARY_STEP_PX = 60f

/**
 * 操作と、G2 での意味の対応:
 * - ダブルピンチ（主な操作）/ 真ん中のボタン → タップ（選ぶ）
 * - 手首の回転（戻る操作）/「戻る」→ ダブルタップ（戻る）
 * - リューズ / ▲▼ → スワイプ（上下に動かす）。時計回りで上（2026-12-08、実機で本人の好みに合わせた）
 * - 「長押し」→ 長押し
 *
 * ジェスチャーの受け取りは、常時表示（アンビエント）の間も外さない（画面の中身だけを切り替える）。
 * 外すと、手首を上げた直後や起動直後に、手首の回転がシステムの「戻る」に回り、アプリが閉じてしまった。
 */
@Composable
fun RemoteScreen(sender: RemoteSender, ambient: Boolean) {
    val scope = rememberCoroutineScope()
    var lastSent by remember { mutableStateOf<RemoteInput?>(null) }
    var lastResult by remember { mutableStateOf<SendResult?>(null) }
    val send: (RemoteInput) -> Unit = { input ->
        lastSent = input
        scope.launch { lastResult = sender.send(input) }
    }

    // 手首の回転がアプリに届かず、システムの「戻る」として来たときの受け皿。
    // アプリを閉じずに、G2 の「戻る」として送る（その代わり、右へのスワイプではアプリを閉じられない。閉じるときはリューズを押す）
    BackHandler { send(RemoteInput.DOUBLE_TAP) }

    MaterialTheme {
        GestureSurface(send = send) {
            if (ambient) {
                AmbientContent()
            } else {
                Buttons(send = send, status = statusText(lastSent, lastResult))
            }
        }
    }
}

/** ジェスチャーとリューズを受け取る、画面いっぱいの入れ物 */
@Composable
private fun GestureSurface(send: (RemoteInput) -> Unit, content: @Composable () -> Unit) {
    val haptics = LocalHapticFeedback.current
    val focusRequester = remember { FocusRequester() }
    var rotaryAccumulated by remember { mutableFloatStateOf(0f) }
    val primaryGesture = rememberOneHandedGestureConfiguration(action = OneHandedGestureAction.Primary)
    val dismissGesture = rememberOneHandedGestureConfiguration(action = OneHandedGestureAction.Dismiss)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .oneHandedGesture(
                gestureConfiguration = primaryGesture,
                onGestureLabel = "G2 でタップ",
                enabledInAmbient = true,
                onGesture = { send(RemoteInput.TAP) },
            )
            // 手首の回転は、ふつうは「戻る」（アプリを閉じる）。ここでは G2 の「戻る」に使う
            .oneHandedGesture(
                gestureConfiguration = dismissGesture,
                onGestureLabel = "G2 で戻る",
                enabledInAmbient = true,
                onGesture = { send(RemoteInput.DOUBLE_TAP) },
            )
            .onRotaryScrollEvent { event ->
                rotaryAccumulated += event.verticalScrollPixels
                while (rotaryAccumulated >= ROTARY_STEP_PX) {
                    rotaryAccumulated -= ROTARY_STEP_PX
                    send(RemoteInput.SCROLL_UP)
                    haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
                }
                while (rotaryAccumulated <= -ROTARY_STEP_PX) {
                    rotaryAccumulated += ROTARY_STEP_PX
                    send(RemoteInput.SCROLL_DOWN)
                    haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
                }
                true
            }
            .focusRequester(focusRequester)
            .focusable(),
        contentAlignment = Alignment.Center,
    ) {
        content()
    }

    // リューズの回転は、フォーカスを持つ要素に届く
    LaunchedEffect(Unit) { focusRequester.requestFocus() }
}

@Composable
private fun Buttons(send: (RemoteInput) -> Unit, status: String) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        RemoteButton("▲", 44.dp) { send(RemoteInput.SCROLL_UP) }
        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            RemoteButton("戻る", 44.dp) { send(RemoteInput.DOUBLE_TAP) }
            TextButton(
                onClick = { send(RemoteInput.TAP) },
                colors = TextButtonDefaults.filledTextButtonColors(),
                modifier = Modifier.size(64.dp),
            ) {
                Text("タップ", style = MaterialTheme.typography.labelMedium)
            }
            RemoteButton("長押し", 44.dp) { send(RemoteInput.LONG_PRESS) }
        }
        RemoteButton("▼", 44.dp) { send(RemoteInput.SCROLL_DOWN) }
        Text(
            text = status,
            style = MaterialTheme.typography.labelSmall,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 28.dp),
        )
    }
}

@Composable
private fun RemoteButton(label: String, size: Dp, onClick: () -> Unit) {
    TextButton(
        onClick = onClick,
        colors = TextButtonDefaults.filledTonalTextButtonColors(),
        modifier = Modifier.size(size),
    ) {
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

/** 常時表示の間は、焼き付きと電池を抑えるため、文字だけにする（ジェスチャーは受け取る） */
@Composable
private fun AmbientContent() {
    Text("G2 リモコン", style = MaterialTheme.typography.labelMedium)
}

/** どの操作が届いたか・送れたかを、失敗したときも出す（実機でジェスチャーを確かめるため） */
private fun statusText(lastSent: RemoteInput?, result: SendResult?): String = when {
    lastSent == null -> "ピンチ=タップ\n手首=戻る"
    result == null -> "送信中: ${label(lastSent)}"
    result is SendResult.Sent -> "送信: ${label(lastSent)}"
    // 丸い画面の下のほうは幅が狭いので、2 行目は短くする
    result is SendResult.NoBridge -> "${label(lastSent)}: 送れません\nブリッジなし"
    else -> "${label(lastSent)}: 送れません"
}

private fun label(input: RemoteInput): String = when (input) {
    RemoteInput.TAP -> "タップ"
    RemoteInput.DOUBLE_TAP -> "戻る"
    RemoteInput.SCROLL_UP -> "上"
    RemoteInput.SCROLL_DOWN -> "下"
    RemoteInput.LONG_PRESS -> "長押し"
}
