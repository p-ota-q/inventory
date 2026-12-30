package io.github.otato.apptiles.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.dynamicColorScheme

/**
 * アプリのテーマ。時計の設定で選んだ色（ダイナミック カラー）に合わせ、なければ Material 3 の既定の色にする。
 *
 * 広告や強い色は使わず、アプリのアイコンが一番目立つようにする。
 */
@Composable
internal fun AppTilesTheme(content: @Composable () -> Unit) {
    val context = LocalContext.current
    MaterialTheme(colorScheme = dynamicColorScheme(context) ?: ColorScheme(), content = content)
}

/** 一覧に出すアプリのアイコン。読み込み中は、同じ大きさの灰色の丸。 */
@Composable
internal fun AppIcon(icon: ImageBitmap?) {
    val modifier = Modifier.size(ButtonDefaults.LargeIconSize)
    if (icon != null) {
        Image(bitmap = icon, contentDescription = null, modifier = modifier)
    } else {
        Box(modifier.clip(CircleShape).background(MaterialTheme.colorScheme.surfaceContainerHigh))
    }
}

/** 一覧の中の説明の文。控えめな色で、中央に寄せる。 */
@Composable
internal fun NoteText(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        modifier = modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
        style = MaterialTheme.typography.bodySmall,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
    )
}
