package io.github.otato.g2remote.wear

import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.onehandedgesture.OneHandedGestureAction
import androidx.wear.compose.material3.onehandedgesture.oneHandedGesture
import androidx.wear.compose.material3.onehandedgesture.rememberOneHandedGestureConfiguration
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.WatchGesture
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.min

/**
 * リューズをどれだけ回したら 1 回のスクロールにするか（px）。
 * 実機で回して、R1 のスワイプ 1 回と同じくらいの感覚になるように調整する。
 */
private const val ROTARY_STEP_PX = 60f

/** 押した場所を明るくしておく時間（ミリ秒） */
private const val PRESS_FLASH_MILLIS = 150L

/** 音声入力をやめたあと、「キーボードで打つ」を出しておく時間（ミリ秒） */
private const val KEYBOARD_OFFER_MILLIS = 6_000L

/**
 * リモコンの画面。
 *
 * - ダブルピンチ＝決定、手首の回転＝戻る（Pixel Watch 本来の意味のまま。モードで変えない）
 * - 画面は真ん中・上・下・左・右の 5 つに大きく分け、見ずに押せるようにする（[PadZone]）
 * - リューズ → 上下（時計回りで上。2026-12-08、実機で本人の好みに合わせた）
 * - 画面の長押し → 音声入力（[onVoice]）。話した文は G2 に出て、そこで確かめて送る
 * - 音声入力をやめたとき・聞き取れなかったとき → 下に「キーボードで打つ」を少しの間だけ出す（[onKeyboard]）
 *
 * ジェスチャーの受け取りは、常時表示（アンビエント）の間も外さない（画面の中身だけを切り替える）。
 * 外すと、手首を上げた直後や起動直後に、手首の回転がシステムの「戻る」に回り、アプリが閉じてしまった。
 */
@Composable
fun RemoteScreen(
    sender: RemoteSender,
    ambient: Boolean,
    /** 話した文の結果。あれば、一番下の行に出す */
    notice: String?,
    /** 「キーボードで打つ」を出すか */
    offerKeyboard: Boolean,
    onVoice: () -> Unit,
    onKeyboard: () -> Unit,
    onClearNotice: () -> Unit,
    onEndKeyboardOffer: () -> Unit,
    onExit: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var lastSent by remember { mutableStateOf<RemoteInput?>(null) }
    var lastResult by remember { mutableStateOf<SendResult?>(null) }
    val send: (RemoteInput) -> Unit = { input ->
        lastSent = input
        lastResult = null
        onClearNotice()
        onEndKeyboardOffer()
        scope.launch { lastResult = sender.send(input) }
    }

    // 「キーボードで打つ」は少しの間だけ出す（ずっと出すと、下を押すときのじゃまになる）
    LaunchedEffect(offerKeyboard) {
        if (offerKeyboard) {
            delay(KEYBOARD_OFFER_MILLIS)
            onEndKeyboardOffer()
        }
    }

    // システムの「戻る」の受け取り。来かたで分ける（2026-12-09、右へのスワイプでも閉じられなくなっていたため）。
    // - 右へのスワイプ（指の動きの途中経過が届く）→ リモコンを閉じる
    // - 途中経過なしの「戻る」（手首の回転がアプリに届かず、システムの「戻る」になったとき）→ 閉じずに G2 の「戻る」を送る
    PredictiveBackHandler { progress ->
        var swiped = false
        progress.collect { swiped = true }
        if (swiped) onExit() else send(WatchGesture.DISMISS.input)
    }

    MaterialTheme {
        GestureSurface(send = send) {
            if (ambient) {
                AmbientContent()
            } else {
                Pad(
                    send = send,
                    onVoice = onVoice,
                    // 「キーボードで打つ」を出す間は、下の文を隠してボタンを下に寄せる（真ん中の「決定」にかからないように）。
                    // 「聞き取れませんでした」などの結果は、ボタンが消えてから出る
                    status = if (offerKeyboard) null else notice ?: statusText(lastSent, lastResult),
                    onKeyboard = if (offerKeyboard) onKeyboard else null,
                )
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
                onGestureLabel = "G2 で決定",
                enabledInAmbient = true,
                onGesture = { send(WatchGesture.PRIMARY.input) },
            )
            // 手首の回転は、ふつうは「戻る」（アプリを閉じる）。ここでは G2 の「戻る」に使う
            .oneHandedGesture(
                gestureConfiguration = dismissGesture,
                onGestureLabel = "G2 で戻る",
                enabledInAmbient = true,
                onGesture = { send(WatchGesture.DISMISS.input) },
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

/**
 * 5 つに分けた操作の画面。どこを押したかは振動でもわかるようにする（真ん中だけ強め）。
 * どこでも長押しすると、音声入力を開く。
 * [onKeyboard] があるときは、下の「▼」の代わりに「キーボードで打つ」を出す（そのボタンの上だけ、下の操作より優先）。
 */
@Composable
private fun Pad(send: (RemoteInput) -> Unit, onVoice: () -> Unit, status: String?, onKeyboard: (() -> Unit)?) {
    val haptics = LocalHapticFeedback.current
    var pressed by remember { mutableStateOf<PadZone?>(null) }
    LaunchedEffect(pressed) {
        if (pressed != null) {
            delay(PRESS_FLASH_MILLIS)
            pressed = null
        }
    }

    val lineColor = MaterialTheme.colorScheme.outlineVariant
    val centerColor = MaterialTheme.colorScheme.primaryContainer
    val flashColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.35f)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .pointerInput(Unit) {
                detectTapGestures(
                    onLongPress = {
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        onVoice()
                    },
                ) { offset ->
                    val zone = padZoneAt(offset.x, offset.y, size.width.toFloat(), size.height.toFloat())
                    pressed = zone
                    haptics.performHapticFeedback(
                        if (zone == PadZone.CENTER) HapticFeedbackType.Confirm else HapticFeedbackType.SegmentTick,
                    )
                    send(zone.input)
                }
            },
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val radius = min(size.width, size.height) / 2
            val centerRadius = radius * PAD_CENTER_RATIO
            // 押した場所を一瞬明るくする（上下左右は 90 度の扇形。0 度は右で、時計回り）
            pressed?.let { zone ->
                val start = when (zone) {
                    PadZone.RIGHT -> -45f
                    PadZone.DOWN -> 45f
                    PadZone.LEFT -> 135f
                    PadZone.UP -> 225f
                    PadZone.CENTER -> null
                }
                if (start != null) {
                    drawArc(
                        color = flashColor,
                        startAngle = start,
                        sweepAngle = 90f,
                        useCenter = true,
                        topLeft = Offset(center.x - radius, center.y - radius),
                        size = Size(radius * 2, radius * 2),
                    )
                }
            }
            // 斜めの区切り線
            listOf(Offset(1f, 1f), Offset(-1f, 1f), Offset(1f, -1f), Offset(-1f, -1f)).forEach { dir ->
                val unit = 0.7071f
                drawLine(
                    color = lineColor,
                    start = Offset(center.x + dir.x * unit * centerRadius, center.y + dir.y * unit * centerRadius),
                    end = Offset(center.x + dir.x * unit * radius, center.y + dir.y * unit * radius),
                    strokeWidth = 2f,
                )
            }
            drawCircle(color = if (pressed == PadZone.CENTER) flashColor else centerColor, radius = centerRadius)
        }

        ZoneLabel(PadZone.UP, Alignment.TopCenter, Modifier.padding(top = 26.dp))
        ZoneLabel(PadZone.LEFT, Alignment.CenterStart, Modifier.padding(start = 20.dp))
        ZoneLabel(PadZone.RIGHT, Alignment.CenterEnd, Modifier.padding(end = 14.dp))
        Text(
            text = PadZone.CENTER.label,
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onPrimaryContainer,
            modifier = Modifier.align(Alignment.Center),
        )
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 18.dp),
        ) {
            if (onKeyboard != null) {
                KeyboardButton(onClick = {
                    haptics.performHapticFeedback(HapticFeedbackType.Confirm)
                    onKeyboard()
                })
            } else {
                Text(PadZone.DOWN.label, style = MaterialTheme.typography.titleMedium)
            }
            if (status != null) {
                Text(
                    text = status,
                    style = MaterialTheme.typography.labelSmall,
                    textAlign = TextAlign.Center,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

/** 「キーボードで打つ」のボタン。下の扇形の中に収まる大きさにする */
@Composable
private fun KeyboardButton(onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(percent = 50))
            .background(MaterialTheme.colorScheme.primary)
            .clickable(onClickLabel = "キーボードで打つ", onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 6.dp),
    ) {
        Text(
            text = "キーボードで打つ",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onPrimary,
        )
    }
}

@Composable
private fun androidx.compose.foundation.layout.BoxScope.ZoneLabel(
    zone: PadZone,
    alignment: Alignment,
    modifier: Modifier,
) {
    Text(
        text = zone.label,
        style = MaterialTheme.typography.titleMedium,
        textAlign = TextAlign.Center,
        modifier = Modifier.align(alignment).then(modifier),
    )
}

/** 常時表示の間は、焼き付きと電池を抑えるため、文字だけにする（ジェスチャーは受け取る） */
@Composable
private fun AmbientContent() {
    Text("G2 リモコン", style = MaterialTheme.typography.labelMedium, color = Color.Gray)
}

/** どの操作が届いたか・送れたかを、失敗したときも出す（実機でジェスチャーを確かめるため） */
private fun statusText(lastSent: RemoteInput?, result: SendResult?): String = when {
    lastSent == null -> "ピンチ=決定 手首=戻る\n長押し=話す"
    result == null -> "送信中: ${label(lastSent)}"
    result is SendResult.Sent -> "送信: ${label(lastSent)}"
    result is SendResult.NoBridge -> "ブリッジなし"
    else -> "送れません"
}

private fun label(input: RemoteInput): String = when (input) {
    RemoteInput.TAP -> "決定"
    RemoteInput.DOUBLE_TAP -> "戻る"
    RemoteInput.SCROLL_UP -> "上"
    RemoteInput.SCROLL_DOWN -> "下"
    RemoteInput.LONG_PRESS -> "自動送り"
}
