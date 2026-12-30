package io.github.otato.apptiles.tile

import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.DimensionBuilders.wrap
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.LayoutElementBuilders.LayoutElement
import androidx.wear.protolayout.ModifiersBuilders.Clickable
import androidx.wear.protolayout.layout.box
import androidx.wear.protolayout.layout.imageResource
import androidx.wear.protolayout.layout.inlineImageResource
import androidx.wear.protolayout.layout.spacer
import androidx.wear.protolayout.material3.ButtonDefaults.filledTonalButtonColors
import androidx.wear.protolayout.material3.MaterialScope
import androidx.wear.protolayout.material3.PrimaryLayoutMargins.Companion.MIN_PRIMARY_LAYOUT_MARGIN
import androidx.wear.protolayout.material3.Typography
import androidx.wear.protolayout.material3.backgroundImage
import androidx.wear.protolayout.material3.buttonGroup
import androidx.wear.protolayout.material3.imageButton
import androidx.wear.protolayout.material3.primaryLayout
import androidx.wear.protolayout.material3.text
import androidx.wear.protolayout.material3.textEdgeButton
import androidx.wear.protolayout.modifiers.LayoutModifier
import androidx.wear.protolayout.modifiers.contentDescription

import androidx.wear.protolayout.types.layoutString
import io.github.otato.apptiles.model.TilePlan
import kotlin.math.ceil
import kotlin.math.sqrt

/** タイルに並べるアプリ 1 つ分の、描くための材料。 */
internal class TileAppEntry(
    val label: String,
    /** 丸く切り抜いたアイコンの PNG。 */
    val iconPng: ByteArray,
    val iconSizePx: Int,
    val onClick: Clickable,
)

/** タイルの見た目の寸法。 */
internal object AppsTileDimensions {
    /** 横に並ぶアイコンの間と、行の間。 */
    const val GAP_DP = 6f

    /**
     * 主な枠の左右の余白（画面の幅に対する割合）。
     *
     * Material 3 の [MIN_PRIMARY_LAYOUT_MARGIN] と同じ値。丸いボタンだけを並べるときに使ってよい、最小の余白。
     */
    const val SIDE_MARGIN_RATIO = 0.03f

    /** 丸い画面のふちと、アイコンの間に最低限あける幅。 */
    private const val EDGE_CLEARANCE_DP = 6f
    const val MIN_ICON_DP = 40f
    private const val MAX_ICON_DP = 60f

    /**
     * 上の端の、アプリのアイコンの場所の高さ。
     *
     * ProtoLayout Material 3 の [primaryLayout] は、見出しがなくても上に置く（上の余白 3 dp、アイコン 24 dp、下の余白 6 dp）。
     */
    const val HEADER_HEIGHT_DP = 33f

    /** 下の端のボタンがないときの、下の余白（画面の高さに対する割合。[MIN_PRIMARY_LAYOUT_MARGIN] の値）。 */
    const val BOTTOM_MARGIN_RATIO = 0.10f

    /** 主な枠の上下に残す幅。ぴったりだと、画素に丸めたときに 1 画素はみ出して切れることがあるため。 */
    private const val VERTICAL_CLEARANCE_DP = 2f

    /** 主な枠（アイコンを並べる場所）の高さ。上の端のアイコンの場所と、下の余白を除いた分。 */
    fun mainSlotHeightDp(screenHeightDp: Int): Float =
        screenHeightDp - HEADER_HEIGHT_DP - ceil(screenHeightDp * BOTTOM_MARGIN_RATIO)

    /**
     * アイコンの直径。次の 3 つに収まる、いちばん大きい値にする。
     *
     * - 横幅: 3 個と、その間が、主な枠の幅に入る
     * - 丸い画面: 3 個 × 2 行のときの四隅、2・3・2 の 3 行のときの上下の行のアイコンが、画面の円からはみ出さない
     * - 高さ: [rowCount] 行と、その間が、主な枠の高さに入る
     *
     * 大きさは、1 枚に並べる数で決める（同じ設定のタイルは、どれも同じ大きさにする）。
     */
    fun iconSizeDp(screenWidthDp: Int, screenHeightDp: Int = screenWidthDp, rowCount: Int = 2): Float {
        val width = screenWidthDp.toFloat()
        val byWidth = (width * (1 - 2 * SIDE_MARGIN_RATIO) - 2 * GAP_DP) / 3
        // 2 行の四隅のアイコンの中心は、画面の中心から横に (s + g)、縦に (s + g) / 2 の位置。
        // 3 行（2・3・2）の上下の行は、横に (s + g) / 2、縦に (s + g) の位置で、中心からの距離は同じ。
        // そこから半径 s / 2 の分まで描くので、√1.25 × (s + g) + s / 2 ≤ R を s について解く
        val radius = width / 2 - EDGE_CLEARANCE_DP
        val diagonal = sqrt(1.25f)
        val byRound = (radius - diagonal * GAP_DP) / (diagonal + 0.5f)
        val rows = rowCount.coerceAtLeast(1)
        val byHeight = (mainSlotHeightDp(screenHeightDp) - VERTICAL_CLEARANCE_DP - (rows - 1) * GAP_DP) / rows
        return minOf(byWidth, byRound, byHeight).coerceIn(MIN_ICON_DP, MAX_ICON_DP)
    }
}

/**
 * タイルの中身。アプリのアイコンを 3 行までに並べる（行の分け方は [TilePlan.rows]）。
 *
 * 上の端にはシステムがアプリのアイコンを置くので、Material 3 の [primaryLayout] に上下の余白を任せる。
 * 見出しと下の端のボタンは置かず、左右の余白も最小にして、そのぶんアイコンを大きくする。
 */
internal fun MaterialScope.appsTileLayout(entries: List<TileAppEntry>, iconSizeDp: Float): LayoutElement =
    primaryLayout(
        mainSlot = { appGrid(entries, iconSizeDp) },
        margins = MIN_PRIMARY_LAYOUT_MARGIN,
    )

/** 並べるアプリがないときの中身。説明と、設定の画面を開くボタン。 */
internal fun MaterialScope.emptyTileLayout(
    message: String,
    buttonLabel: String,
    openSettings: Clickable,
): LayoutElement =
    primaryLayout(
        mainSlot = {
            text(
                text = message.layoutString,
                typography = Typography.BODY_MEDIUM,
                color = colorScheme.onSurfaceVariant,
                maxLines = 3,
            )
        },
        bottomSlot = {
            textEdgeButton(onClick = openSettings, colors = filledTonalButtonColors()) {
                text(buttonLabel.layoutString)
            }
        },
    )

private fun MaterialScope.appGrid(entries: List<TileAppEntry>, iconSizeDp: Float): LayoutElement {
    val column = LayoutElementBuilders.Column.Builder()
        .setWidth(expand())
        .setHeight(wrap())
        .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
    var start = 0
    TilePlan.rows(entries.size).forEachIndexed { rowIndex, count ->
        if (rowIndex > 0) column.addContent(spacer(height = dp(AppsTileDimensions.GAP_DP)))
        val rowEntries = entries.subList(start, start + count)
        start += count
        column.addContent(
            // 高さは数字で決める（wrap にすると、中の間の Spacer の高さが決まらず、行ごと描かれない）
            buttonGroup(width = wrap(), height = dp(iconSizeDp), spacing = AppsTileDimensions.GAP_DP) {
                rowEntries.forEach { entry -> buttonGroupItem { appButton(entry, iconSizeDp) } }
            },
        )
    }
    // 縦も横も、真ん中に寄せる
    return box(column.build(), width = expand(), height = expand())
}

private fun MaterialScope.appButton(entry: TileAppEntry, sizeDp: Float): LayoutElement =
    imageButton(
        onClick = entry.onClick,
        // 読み上げ（TalkBack）でアプリの名前を言う
        modifier = LayoutModifier.contentDescription(entry.label),
        width = dp(sizeDp),
        height = dp(sizeDp),
        backgroundContent = {
            backgroundImage(
                resource = imageResource(
                    inlineImage = inlineImageResource(entry.iconPng, entry.iconSizePx, entry.iconSizePx),
                ),
            )
        },
    )
