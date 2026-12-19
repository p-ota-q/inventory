package io.github.otato.apptiles.ui

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListHeaderDefaults
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import io.github.otato.apptiles.R
import io.github.otato.apptiles.model.PinnedApp

/**
 * 並べたアプリ 1 つの画面: 前へ・後ろへで並べ替え、外す。
 *
 * 小さい画面でドラッグして並べ替えるのは難しいので、ボタンで 1 つずつ動かす。
 * 動かしたあとも画面はそのままなので、続けて押せる。
 */
@Composable
internal fun EditScreen(
    state: SettingsState,
    app: PinnedApp,
    onMove: (PinnedApp, Int) -> Unit,
    onRemove: (PinnedApp) -> Unit,
    onGone: () -> Unit,
) {
    val item = state.pinned.firstOrNull { it.app == app }
    val position = state.positionOf(app)
    // 外したあとや、アンインストールされたときは、前の画面に戻る
    LaunchedEffect(state.isLoading, position == null) {
        if (!state.isLoading && position == null) onGone()
    }
    if (item == null || position == null) return

    val listState = rememberTransformingLazyColumnState()
    val spec = rememberTransformationSpec()
    ScreenScaffold(scrollState = listState) { contentPadding ->
        TransformingLazyColumn(state = listState, contentPadding = contentPadding) {
            item(key = "title") {
                ListHeader(
                    modifier = Modifier
                        .fillMaxWidth()
                        .transformedHeight(this, spec)
                        .minimumVerticalContentPadding(ListHeaderDefaults.minimumTopListContentPadding),
                    transformation = SurfaceTransformation(spec),
                ) {
                    AppIcon(item.icon)
                    Spacer(Modifier.width(8.dp))
                    Text(item.label, maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Start)
                }
            }
            item(key = "position") {
                NoteText(
                    if (position.tileNumber != null) {
                        stringResource(R.string.edit_position, position.tileNumber, position.numberInGroup)
                    } else {
                        stringResource(R.string.edit_position_overflow, position.numberInGroup)
                    },
                )
            }
            item(key = "earlier") {
                ActionButton(stringResource(R.string.edit_move_earlier), spec, enabled = position.index > 0) {
                    onMove(app, -1)
                }
            }
            item(key = "later") {
                ActionButton(stringResource(R.string.edit_move_later), spec, enabled = position.index < position.lastIndex) {
                    onMove(app, +1)
                }
            }
            item(key = "remove") {
                ActionButton(stringResource(R.string.edit_remove), spec, outlined = true) { onRemove(app) }
            }
        }
    }
}

@Composable
private fun TransformingLazyColumnItemScope.ActionButton(
    label: String,
    spec: TransformationSpec,
    enabled: Boolean = true,
    outlined: Boolean = false,
    onClick: () -> Unit,
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier
            .fillMaxWidth()
            .transformedHeight(this, spec)
            .minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding),
        transformation = SurfaceTransformation(spec),
        colors = if (outlined) ButtonDefaults.outlinedButtonColors() else ButtonDefaults.filledTonalButtonColors(),
        border = if (outlined) ButtonDefaults.outlinedButtonBorder(enabled) else null,
        label = { Text(label) },
    )
}
