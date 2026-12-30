package io.github.otato.apptiles.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.CheckboxButton
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListHeaderDefaults
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import io.github.otato.apptiles.R
import io.github.otato.apptiles.model.PinnedApp

/**
 * アプリを選ぶ画面: 時計に入っているアプリを名前の順に出し、チェックで選ぶ。
 *
 * 選んだアプリは並びの最後に足す。チェックを外すと、並びから外す。
 */
@Composable
internal fun PickerScreen(state: SettingsState, onToggle: (PinnedApp) -> Unit, onDone: () -> Unit) {
    val listState = rememberTransformingLazyColumnState()
    val spec = rememberTransformationSpec()
    val selected = state.pinnedApps
    val isFull = selected.size >= state.capacity
    ScreenScaffold(
        scrollState = listState,
        edgeButton = {
            EdgeButton(onClick = onDone) { Text(stringResource(R.string.picker_done)) }
        },
    ) { contentPadding ->
        TransformingLazyColumn(state = listState, contentPadding = contentPadding) {
            item(key = "title") {
                ListHeader(
                    modifier = Modifier
                        .fillMaxWidth()
                        .transformedHeight(this, spec)
                        .minimumVerticalContentPadding(ListHeaderDefaults.minimumTopListContentPadding),
                    transformation = SurfaceTransformation(spec),
                ) {
                    Text(stringResource(R.string.picker_title))
                }
            }
            item(key = "count") {
                NoteText(
                    if (isFull) {
                        stringResource(R.string.picker_count, selected.size, state.capacity) + "\n" +
                            stringResource(R.string.picker_full)
                    } else {
                        stringResource(R.string.picker_count, selected.size, state.capacity)
                    },
                )
            }
            if (state.isLoading) {
                item(key = "loading") { NoteText(stringResource(R.string.loading)) }
            }
            items(state.allApps, key = { it.app.flatten() }) { app ->
                val checked = app.app in selected
                CheckboxButton(
                    checked = checked,
                    onCheckedChange = { onToggle(app.app) },
                    // いっぱいのときは、選んでいるものを外すことだけできる
                    enabled = checked || !isFull,
                    modifier = Modifier
                        .fillMaxWidth()
                        .transformedHeight(this, spec)
                        .minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding),
                    transformation = SurfaceTransformation(spec),
                    icon = { AppIcon(app.icon) },
                    label = { Text(app.label, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                )
            }
        }
    }
}
