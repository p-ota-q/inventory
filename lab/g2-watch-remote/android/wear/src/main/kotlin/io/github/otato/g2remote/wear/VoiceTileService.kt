package io.github.otato.g2remote.wear

import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture

/**
 * タイル「G2 に話す」。文字盤から横にスワイプして、大きな丸を押すと、リモコンを開いてすぐ音声入力になる。
 *
 * 話したあとはリモコンの画面に戻るので、ダブルピンチで、G2 に出た指示を送れる。
 * 中身は変わらないので、画像などの資源は使わない（文字と色だけ）。
 */
class VoiceTileService : TileService() {
    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        immediate(
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCES_VERSION)
                // 中身は変わらないので、読み直さない
                .setFreshnessIntervalMillis(0)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout()))
                .build(),
        )

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        immediate(ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build())

    private fun layout(): LayoutElementBuilders.LayoutElement {
        val openVoice = ActionBuilders.LaunchAction.Builder()
            .setAndroidActivity(
                ActionBuilders.AndroidActivity.Builder()
                    .setPackageName(packageName)
                    .setClassName(MainActivity::class.java.name)
                    .addKeyToExtraMapping(
                        MainActivity.EXTRA_START,
                        ActionBuilders.AndroidStringExtra.Builder().setValue(MainActivity.START_VOICE).build(),
                    )
                    .build(),
            )
            .build()
        val button = LayoutElementBuilders.Box.Builder()
            .setWidth(dp(BUTTON_DP))
            .setHeight(dp(BUTTON_DP))
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setClickable(ModifiersBuilders.Clickable.Builder().setId("voice").setOnClick(openVoice).build())
                    .setBackground(
                        ModifiersBuilders.Background.Builder()
                            .setColor(argb(BUTTON_COLOR))
                            .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(BUTTON_DP / 2)).build())
                            .build(),
                    )
                    .setSemantics(ModifiersBuilders.Semantics.Builder().setContentDescription("G2 に話す").build())
                    .build(),
            )
            .addContent(text("話す", 24f, ON_BUTTON_COLOR))
            .build()
        return LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
            .addContent(text("G2 に話す", 16f, TITLE_COLOR))
            .addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(8f)).build())
            .addContent(button)
            .addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(8f)).build())
            .addContent(text("Claude Code への指示", 12f, NOTE_COLOR))
            .build()
    }

    private fun text(value: String, sizeSp: Float, color: Int): LayoutElementBuilders.Text =
        LayoutElementBuilders.Text.Builder()
            .setText(value)
            .setFontStyle(
                LayoutElementBuilders.FontStyle.Builder()
                    .setSize(sp(sizeSp))
                    .setColor(argb(color))
                    .build(),
            )
            .build()

    private fun <T : Any> immediate(value: T): ListenableFuture<T> =
        CallbackToFutureAdapter.getFuture { completer ->
            completer.set(value)
            "VoiceTileService"
        }

    private companion object {
        const val RESOURCES_VERSION = "1"
        const val BUTTON_DP = 96f
        const val BUTTON_COLOR = 0xFF2B4A6F.toInt()
        const val ON_BUTTON_COLOR = 0xFFFFFFFF.toInt()
        const val TITLE_COLOR = 0xFFE6E6E6.toInt()
        const val NOTE_COLOR = 0xFFA0A0A0.toInt()
    }
}
