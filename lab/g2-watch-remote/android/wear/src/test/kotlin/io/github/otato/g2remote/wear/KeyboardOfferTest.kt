package io.github.otato.g2remote.wear

import org.junit.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class KeyboardOfferTest {
    @Test
    fun 音声入力をやめたときと聞き取れなかったときに出す() {
        assertTrue(offersKeyboardAfterVoice(null))
        assertTrue(offersKeyboardAfterVoice(""))
        assertTrue(offersKeyboardAfterVoice("  \n"))
    }

    @Test
    fun 話した文があれば出さない() {
        assertFalse(offersKeyboardAfterVoice("テストを直して"))
    }
}
