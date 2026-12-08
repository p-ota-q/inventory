package io.github.otato.g2remote.protocol

import kotlin.test.Test
import kotlin.test.assertEquals

class OperationModeTest {
    @Test
    fun 両手モードはピンチがタップで手首が戻る() {
        assertEquals(RemoteInput.TAP, OperationMode.STANDARD.inputFor(WatchGesture.PRIMARY))
        assertEquals(RemoteInput.DOUBLE_TAP, OperationMode.STANDARD.inputFor(WatchGesture.DISMISS))
    }

    @Test
    fun 片手モードはピンチが次へで手首が決定() {
        assertEquals(RemoteInput.SCROLL_DOWN, OperationMode.ONE_HAND.inputFor(WatchGesture.PRIMARY))
        assertEquals(RemoteInput.TAP, OperationMode.ONE_HAND.inputFor(WatchGesture.DISMISS))
    }

    @Test
    fun 切り替えと保存した名前からの読み戻し() {
        assertEquals(OperationMode.ONE_HAND, OperationMode.STANDARD.toggled())
        assertEquals(OperationMode.STANDARD, OperationMode.ONE_HAND.toggled())
        assertEquals(OperationMode.ONE_HAND, OperationMode.fromName("ONE_HAND"))
        // 保存がない・知らない名前は両手モード
        assertEquals(OperationMode.STANDARD, OperationMode.fromName(null))
        assertEquals(OperationMode.STANDARD, OperationMode.fromName("SOMETHING"))
    }
}
