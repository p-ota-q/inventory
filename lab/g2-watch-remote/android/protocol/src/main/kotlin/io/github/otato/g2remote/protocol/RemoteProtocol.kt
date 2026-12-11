package io.github.otato.g2remote.protocol

/** Watch・スマホ・Hub アプリの間で合わせておく名前と番号。 */
object RemoteProtocol {
    /** Watch → スマホのメッセージの通り道（MessageClient の path）。 */
    const val MESSAGE_PATH = "/g2remote/input"

    /** Watch → スマホの、話した文の通り道（MessageClient の sendRequest の path。[DictationMessage]） */
    const val DICTATION_PATH = "/g2remote/dictation"

    /**
     * Claude Code への指示の字数の上限。PC 側の API（hub/server/api.ts の PROMPT_MAX_CHARS）と同じにする。
     * Watch・ブリッジでも確かめ、送れない文を G2 まで運ばない。
     */
    const val PROMPT_MAX_CHARS = 2_000

    /**
     * スマホのブリッジが名乗る機能の名前（phone の res/values/wear.xml と同じ）。
     * Watch は、この名前を持つ端末を探して送る。
     */
    const val BRIDGE_CAPABILITY = "g2remote_bridge"

    /**
     * ブリッジが 127.0.0.1 で待ち受ける番号。Hub アプリ側（hub/src/bridge-client.ts）と同じにする。
     * ほかの中継アプリ（GPS の 8765、GlassPort の 8770 など）とぶつからない番号にしている。
     */
    const val BRIDGE_PORT = 8787
}
