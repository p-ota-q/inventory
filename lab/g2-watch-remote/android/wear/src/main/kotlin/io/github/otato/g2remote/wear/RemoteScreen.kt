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
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.CompactButton
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.TextButton
import androidx.wear.compose.material3.TextButtonDefaults
import androidx.wear.compose.material3.onehandedgesture.OneHandedGestureAction
import androidx.wear.compose.material3.onehandedgesture.oneHandedGesture
import androidx.wear.compose.material3.onehandedgesture.rememberOneHandedGestureConfiguration
import io.github.otato.g2remote.protocol.OperationMode
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.WatchGesture
import kotlinx.coroutines.launch

/**
 * リューズをどれだけ回したら 1 回のスクロールにするか（px）。
 * 実機で回して、R1 のスワイプ 1 回と同じくらいの感覚になるように調整する。
 */
private const val ROTARY_STEP_PX = 60f

/**
 * 操作と、G2 での意味の対応:
 * - ダブルピンチ・手首の回転 → 操作の形（[OperationMode]）による
 *   - 両手: ピンチ＝タップ（選ぶ）、手首＝ダブルタップ（戻る）
 *   - 片手: ピンチ＝下（次へ）、手首＝タップ（決定）
 * - 真ん中のボタン → タップ、「戻る」→ ダブルタップ、「長押し」→ 長押し
 * - リューズ / ▲▼ → スワイプ（上下に動かす）。時計回りで上（2026-12-08、実機で本人の好みに合わせた）
 *
 * ジェスチャーの受け取りは、常時表示（アンビエント）の間も外さない（画面の中身だけを切り替える）。
 * 外すと、手首を上げた直後や起動直後に、手首の回転がシステムの「戻る」に回り、アプリが閉じてしまった。
 */
@Composable
fun RemoteScreen(sender: RemoteSender, modeStore: ModeStore, ambient: Boolean) {
    val scope = rememberCoroutineScope()
    var mode by remember { mutableStateOf(modeStore.load()) }
    var lastSent by remember { mutableStateOf<RemoteInput?>(null) }
    var lastResult by remember { mutableStateOf<SendResult?>(null) }
    val send: (RemoteInput) -> Unit = { input ->
        lastSent = input
        lastResult = null
        scope.launch { lastResult = sender.send(input) }
    }
    val sendGesture: (WatchGesture) -> Unit = { gesture -> send(mode.inputFor(gesture)) }

    // 手首の回転がアプリに届かず、システムの「戻る」として来たときの受け皿。
    // アプリを閉じずに、手首の回転として扱う（その代わり、右へのスワイプではアプリを閉じられない。閉じるときはリューズを押す）
    BackHandler { sendGesture(WatchGesture.DISMISS) }

    MaterialTheme {
        GestureSurface(sendGesture = sendGesture, send = send) {
            if (ambient) {
                AmbientContent(mode)
            } else {
                Buttons(
                    send = send,
                    mode = mode,
                    onToggleMode = {
                        mode = mode.toggled()
                        modeStore.save(mode)
                        lastSent = null
                    },
                    status = statusText(mode, lastSent, lastResult),
                )
            }
        }
    }
}

/** ジェスチャーとリューズを受け取る、画面いっぱいの入れ物 */
@Composable
private fun GestureSurface(
    sendGesture: (WatchGesture) -> Unit,
    send: (RemoteInput) -> Unit,
    content: @Composable () -> Unit,
) {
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
                onGestureLabel = "G2 を操作",
                enabledInAmbient = true,
                onGesture = { sendGesture(WatchGesture.PRIMARY) },
            )
            // 手首の回転は、ふつうは「戻る」（アプリを閉じる）。ここでは G2 の操作に使う
            .oneHandedGesture(
                gestureConfiguration = dismissGesture,
                onGestureLabel = "G2 を操作",
                enabledInAmbient = true,
                onGesture = { sendGesture(WatchGesture.DISMISS) },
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
private fun Buttons(
    send: (RemoteInput) -> Unit,
    mode: OperationMode,
    onToggleMode: () -> Unit,
    status: String,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        // 操作の形の切り替え（押すたびに 両手 ⇔ 片手）。選んだ形は覚えておく
        CompactButton(
            onClick = onToggleMode,
            colors = if (mode == OperationMode.ONE_HAND) {
                ButtonDefaults.buttonColors()
            } else {
                ButtonDefaults.filledTonalButtonColors()
            },
        ) {
            Text("${mode.label}モード", style = MaterialTheme.typography.labelSmall)
        }
        RemoteButton("▲", 38.dp) { send(RemoteInput.SCROLL_UP) }
        Row(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            RemoteButton("戻る", 42.dp) { send(RemoteInput.DOUBLE_TAP) }
            TextButton(
                onClick = { send(RemoteInput.TAP) },
                colors = TextButtonDefaults.filledTextButtonColors(),
                modifier = Modifier.size(56.dp),
            ) {
                Text("タップ", style = MaterialTheme.typography.labelMedium)
            }
            RemoteButton("長押し", 42.dp) { send(RemoteInput.LONG_PRESS) }
        }
        RemoteButton("▼", 38.dp) { send(RemoteInput.SCROLL_DOWN) }
        Text(
            text = status,
            style = MaterialTheme.typography.labelSmall,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 32.dp),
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
private fun AmbientContent(mode: OperationMode) {
    Text(
        text = "G2 リモコン\n${mode.label}モード",
        style = MaterialTheme.typography.labelMedium,
        textAlign = TextAlign.Center,
    )
}

/** どの操作が届いたか・送れたかを、失敗したときも出す（実機でジェスチャーを確かめるため） */
private fun statusText(mode: OperationMode, lastSent: RemoteInput?, result: SendResult?): String = when {
    lastSent == null -> gestureHint(mode)
    result == null -> "送信中: ${label(lastSent)}"
    result is SendResult.Sent -> "送信: ${label(lastSent)}"
    // 丸い画面の下のほうは幅が狭いので、2 行目は短くする
    result is SendResult.NoBridge -> "${label(lastSent)}: 送れません\nブリッジなし"
    else -> "${label(lastSent)}: 送れません"
}

private fun gestureHint(mode: OperationMode): String = when (mode) {
    OperationMode.STANDARD -> "ピンチ=タップ\n手首=戻る"
    OperationMode.ONE_HAND -> "ピンチ=次へ\n手首=決定"
}

private fun label(input: RemoteInput): String = when (input) {
    RemoteInput.TAP -> "タップ"
    RemoteInput.DOUBLE_TAP -> "戻る"
    RemoteInput.SCROLL_UP -> "上"
    RemoteInput.SCROLL_DOWN -> "下"
    RemoteInput.LONG_PRESS -> "長押し"
}
