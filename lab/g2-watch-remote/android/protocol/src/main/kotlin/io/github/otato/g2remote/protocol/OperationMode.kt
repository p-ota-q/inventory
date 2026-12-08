package io.github.otato.g2remote.protocol

/** Watch のジェスチャー（Wear OS のワンハンド ジェスチャーの 2 つの操作） */
enum class WatchGesture {
    /** 主な操作。Pixel Watch ではダブルピンチ */
    PRIMARY,

    /** 戻る操作。Pixel Watch では手首の回転 */
    DISMISS,
}

/**
 * ジェスチャーを、G2 へのどの操作として送るか。
 *
 * Pixel Watch のジェスチャーは 2 つだけなので、R1 の 5 種類をそのままは割り当てられない。
 * 片手モードでは「次へ」と「決定」の 2 つで回す（G2 のアプリ側は、メニューの末尾で先頭に戻り、
 * 下の階層の先頭に「< 戻る」を置く）。
 */
enum class OperationMode(val label: String) {
    /** 両手: リューズとボタンも使う。ピンチ＝タップ、手首＝戻る */
    STANDARD("両手"),

    /** 片手: ジェスチャーだけで回す。ピンチ＝次へ（下）、手首＝決定（タップ） */
    ONE_HAND("片手"),
    ;

    fun inputFor(gesture: WatchGesture): RemoteInput = when (this) {
        STANDARD -> when (gesture) {
            WatchGesture.PRIMARY -> RemoteInput.TAP
            WatchGesture.DISMISS -> RemoteInput.DOUBLE_TAP
        }
        // 回数の多い「次へ」を、軽くて速いピンチにする（手首の回転を何度も続けるのは疲れる）
        ONE_HAND -> when (gesture) {
            WatchGesture.PRIMARY -> RemoteInput.SCROLL_DOWN
            WatchGesture.DISMISS -> RemoteInput.TAP
        }
    }

    fun toggled(): OperationMode = if (this == STANDARD) ONE_HAND else STANDARD

    companion object {
        fun fromName(name: String?): OperationMode = entries.firstOrNull { it.name == name } ?: STANDARD
    }
}
