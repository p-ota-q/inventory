package io.github.otato.g2remote.phone

import android.Manifest
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import io.github.otato.g2remote.phone.bridge.Bridge
import io.github.otato.g2remote.phone.bridge.BridgeStatus
import io.github.otato.g2remote.phone.bridge.InputOrigin
import io.github.otato.g2remote.protocol.RemoteInput
import io.github.otato.g2remote.protocol.RemoteProtocol
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val settings = BridgeSettings(applicationContext)
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    val status by Bridge.status.collectAsStateWithLifecycle()
                    BridgeScreen(status, settings)
                }
            }
        }
    }
}

@Composable
private fun BridgeScreen(status: BridgeStatus, settings: BridgeSettings) {
    val context = LocalContext.current
    val now by produceState(System.currentTimeMillis()) {
        while (true) {
            value = System.currentTimeMillis()
            delay(1_000)
        }
    }
    // Android 13 以降は、通知の許可がないと「動作中」の通知が出ない（サービス自体は動く）
    val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        BridgeService.start(context)
    }
    val startBridge = {
        val needsPermission = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        if (needsPermission) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            BridgeService.start(context)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("G2 Watch リモコン（ブリッジ）", style = MaterialTheme.typography.titleLarge)

        Section("状態") {
            Text(if (status.running) "動作中" else "停止中", style = MaterialTheme.typography.titleMedium)
            Text("待ち受け: http://127.0.0.1:${RemoteProtocol.BRIDGE_PORT}")
            status.error?.let { Text(it, color = MaterialTheme.colorScheme.error) }
            val last = status.lastInput
            Text(
                if (last == null) {
                    "最後の入力: まだない"
                } else {
                    "最後の入力: ${last.input.wireName}（${originLabel(last.origin)}、${ago(now, last.receivedAtMillis)}）"
                },
            )
            Text("Hub アプリの最終アクセス: ${status.lastPollAtMillis?.let { ago(now, it) } ?: "まだない"}")
            // 話した文の中身は出さない（画面をのぞかれても指示が読めないように）
            Text(
                status.lastDictation?.let { "最後に話した指示: ${it.text.length} 字（${ago(now, it.receivedAtMillis)}）" }
                    ?: "最後に話した指示: まだない",
            )
            if (status.running) {
                OutlinedButton(onClick = { BridgeService.stop(context) }) { Text("停止") }
            } else {
                Button(onClick = startBridge) { Text("開始") }
            }
            var autoStart by remember { mutableStateOf(settings.autoStart) }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Switch(checked = autoStart, onCheckedChange = {
                    autoStart = it
                    settings.autoStart = it
                })
                Text("スマホの起動時に自動で開始する")
            }
        }

        Section("通知（LINE・Google Maps の道案内）") {
            // 許可は設定の画面で変わるので、毎秒確かめ直す
            val allowed = remember(now) {
                NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
            }
            Text(if (allowed) "通知へのアクセス: 許可済み" else "通知へのアクセス: 未許可")
            Text("受け取った通知: ${status.notificationCount} 件" + if (status.navigating) "（道案内中）" else "")
            Text("通知の中身は、このスマホの中だけで G2 のアプリに渡します（保存はしません）。", style = MaterialTheme.typography.bodySmall)
            if (!allowed) {
                Button(onClick = {
                    context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                }) { Text("通知へのアクセスを許可する") }
            }
        }

        Section("G2 アプリとの合言葉") {
            Text("G2 のアプリが通知と、Watch で話した指示を読むのに使います。G2 アプリのスマホ側の画面に、1 回だけ貼り付けてください。")
            Text(settings.token, style = MaterialTheme.typography.headlineSmall, fontFamily = FontFamily.Monospace)
            OutlinedButton(onClick = {
                context.getSystemService(ClipboardManager::class.java)
                    .setPrimaryClip(ClipData.newPlainText("G2 アプリとの合言葉", settings.token))
            }) { Text("コピー") }
        }

        if (status.running) {
            Section("テスト入力（Watch なしで Hub アプリを確かめる）") {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TestInputButton("↑", RemoteInput.SCROLL_UP)
                    TestInputButton("↓", RemoteInput.SCROLL_DOWN)
                    TestInputButton("決定", RemoteInput.TAP)
                    TestInputButton("戻る", RemoteInput.DOUBLE_TAP)
                    TestInputButton("長押し", RemoteInput.LONG_PRESS)
                    OutlinedButton(onClick = { Bridge.receiveDictation(TEST_DICTATION, System.currentTimeMillis()) }) {
                        Text("話した指示")
                    }
                }
            }
        }

        Section("画面を消しても止まらないようにする") {
            Text("アプリ情報 →「アプリのバッテリー使用量」→「制限なし」にします。")
            OutlinedButton(onClick = {
                context.startActivity(
                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)),
                )
            }) { Text("アプリ情報を開く") }
        }
    }
}

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            content()
        }
    }
}

/** テスト入力の「話した指示」で送る文（Watch の音声入力の代わり） */
private const val TEST_DICTATION = "（テスト）README の誤字を直して"

@Composable
private fun TestInputButton(label: String, input: RemoteInput) {
    OutlinedButton(onClick = { Bridge.push(input, InputOrigin.PHONE, System.currentTimeMillis()) }) { Text(label) }
}

private fun originLabel(origin: InputOrigin): String = when (origin) {
    InputOrigin.WATCH -> "Watch"
    InputOrigin.PHONE -> "テスト入力"
}

private fun ago(now: Long, at: Long): String {
    val seconds = ((now - at) / 1_000).coerceAtLeast(0)
    return when {
        seconds < 60 -> "${seconds} 秒前"
        seconds < 3_600 -> "${seconds / 60} 分前"
        else -> "${seconds / 3_600} 時間前"
    }
}
