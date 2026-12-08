package io.github.otato.g2remote.protocol

/**
 * G2 のアプリに渡す操作の種類。R1 リング・テンプルと同じ 5 種類にそろえる。
 *
 * [wireName] は、Watch → スマホ → Hub アプリの間でやり取りする名前。
 * Hub アプリ側（hub/src/input.ts の RemoteInput）と同じ文字列にする。
 */
enum class RemoteInput(val wireName: String) {
    TAP("tap"),
    DOUBLE_TAP("double_tap"),
    SCROLL_UP("scroll_up"),
    SCROLL_DOWN("scroll_down"),
    LONG_PRESS("long_press"),
    ;

    companion object {
        fun fromWireName(name: String): RemoteInput? = entries.firstOrNull { it.wireName == name }
    }
}
