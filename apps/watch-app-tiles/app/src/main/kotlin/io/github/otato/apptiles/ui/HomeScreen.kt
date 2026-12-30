package io.github.otato.apptiles.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnScope
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListHeaderDefaults
import androidx.wear.compose.material3.ListSubHeader
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import io.github.otato.apptiles.R
import io.github.otato.apptiles.model.PinnedApp

/**
 * はじめの画面: タイルごとに、並べているアプリを出す。
 *
 * アプリを押すと並べ替えの画面へ、下の端のボタンでアプリを選ぶ画面へ移る。
 */
@Composable
internal fun HomeScreen(
    state: SettingsState,
    onChooseApps: () -> Unit,
    onOpenApp: (PinnedApp) -> Unit,
    onCycleAppsPerTile: () -> Unit,
) {
    val listState = rememberTransformingLazyColumnState()
    val spec = rememberTransformationSpec()
    ScreenScaffold(
        scrollState = listState,
        edgeButton = {
            EdgeButton(onClick = onChooseApps, buttonSize = EdgeButtonSize.Medium) {
                Text(stringResource(R.string.home_choose))
            }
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
                    Text(stringResource(R.string.app_name))
                }
            }

            // 読み込み中は、ほかの項目も出さない（読み終えたときに、下の項目が押し出されて動かないように）
            if (state.isLoading) {
                item(key = "loading") { NoteText(stringResource(R.string.loading)) }
                return@TransformingLazyColumn
            }
            if (state.pinned.isEmpty()) {
                item(key = "intro") { NoteText(stringResource(R.string.home_intro)) }
            } else {
                pinnedApps(state, spec, onOpenApp)
            }

            item(key = "settings-header"){ SubHeader(stringResource(R.string.home_settings_header), spec) }
            item(key = "apps-per-tile") {
                Button(
                    onClick = onCycleAppsPerTile,
                    modifier = Modifier
                        .fillMaxWidth()
                        .transformedHeight(this, spec)
                        .minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding),
                    transformation = SurfaceTransformation(spec),
                    colors = ButtonDefaults.filledTonalButtonColors(),
                    secondaryLabel = { Text(stringResource(R.string.home_apps_per_tile_value, state.appsPerTile)) },
                    label = { Text(stringResource(R.string.home_apps_per_tile)) },
                )
            }
            item(key = "how-to-header") { SubHeader(stringResource(R.string.home_how_to_header), spec) }
            item(key = "how-to") { NoteText(stringResource(R.string.home_how_to)) }
        }
    }
}

private fun TransformingLazyColumnScope.pinnedApps(
    state: SettingsState,
    spec: TransformationSpec,
    onOpenApp: (PinnedApp) -> Unit,
) {
    val split = state.split
    split.tiles.forEachIndexed { index, apps ->
        item(key = "tile-$index") { SubHeader(stringResource(R.string.home_tile_header, index + 1), spec) }
        items(apps, key = { it.app.flatten() }) { app -> AppButton(app, spec) { onOpenApp(app.app) } }
    }
    if (split.overflow.isNotEmpty()) {
        item(key = "overflow") { SubHeader(stringResource(R.string.home_overflow_header), spec) }
        item(key = "overflow-note") { NoteText(stringResource(R.string.home_overflow_note)) }
        items(split.overflow, key = { it.app.flatten() }) { app -> AppButton(app, spec) { onOpenApp(app.app) } }
    }
}

@Composable
private fun TransformingLazyColumnItemScope.SubHeader(text: String, spec: TransformationSpec) {
    ListSubHeader(
        modifier = Modifier.fillMaxWidth().transformedHeight(this, spec),
        transformation = SurfaceTransformation(spec),
    ) {
        Text(text)
    }
}

@Composable
private fun TransformingLazyColumnItemScope.AppButton(app: AppItem, spec: TransformationSpec, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .transformedHeight(this, spec)
            .minimumVerticalContentPadding(ButtonDefaults.minimumVerticalListContentPadding),
        transformation = SurfaceTransformation(spec),
        colors = ButtonDefaults.filledTonalButtonColors(),
        icon = { AppIcon(app.icon) },
        label = { Text(app.label, maxLines = 2, overflow = TextOverflow.Ellipsis) },
    )
}
