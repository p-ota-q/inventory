package io.github.otato.g2remote.phone

import android.Manifest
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
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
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
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    val status by Bridge.status.collectAsStateWithLifecycle()
                    BridgeScreen(status)
                }
            }
        }
    }
}

@Composable
private fun BridgeScreen(status: BridgeStatus) {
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

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(if (status.running) "状態: 動作中" else "状態: 停止中", style = MaterialTheme.typography.titleMedium)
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
                if (status.running) {
                    OutlinedButton(onClick = { BridgeService.stop(context) }) { Text("停止") }
                } else {
                    Button(onClick = startBridge) { Text("開始") }
                }
            }
        }

        if (status.running) {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("テスト入力（Watch なしで Hub アプリを確かめる）", style = MaterialTheme.typography.titleMedium)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TestInputButton("↑", RemoteInput.SCROLL_UP)
                        TestInputButton("↓", RemoteInput.SCROLL_DOWN)
                        TestInputButton("タップ", RemoteInput.TAP)
                        TestInputButton("ダブル", RemoteInput.DOUBLE_TAP)
                        TestInputButton("長押し", RemoteInput.LONG_PRESS)
                    }
                }
            }
        }

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("画面を消しても止まらないようにする", style = MaterialTheme.typography.titleMedium)
                Text("アプリ情報 →「アプリのバッテリー使用量」→「制限なし」にします。")
                OutlinedButton(onClick = {
                    context.startActivity(
                        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)),
                    )
                }) { Text("アプリ情報を開く") }
            }
        }
    }
}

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
