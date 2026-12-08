package io.github.otato.g2remote.protocol

/**
 * Watch のジェスチャー（Wear OS のワンハンド ジェスチャーの 2 つの操作）。
 *
 * 意味は Pixel Watch 本来のままにする（モードで意味を変えない。覚えることを増やさないため。2026-12-08 に本人と決めた）。
 * 片手での「次へ」は、G2 のアプリのカーソルの自動送りが受け持つ。
 */
enum class WatchGesture(val input: RemoteInput) {
    /** 主な操作。Pixel Watch ではダブルピンチ。G2 では「決定」（R1 のタップと同じ） */
    PRIMARY(RemoteInput.TAP),

    /** 戻る操作。Pixel Watch では手首の回転。G2 では「戻る」（R1 のダブルタップと同じ） */
    DISMISS(RemoteInput.DOUBLE_TAP),
}
