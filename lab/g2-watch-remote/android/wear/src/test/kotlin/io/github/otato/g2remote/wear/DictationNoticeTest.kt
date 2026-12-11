package io.github.otato.g2remote.wear

import io.github.otato.g2remote.protocol.DictationReply
import org.junit.Test
import kotlin.test.assertEquals

class DictationNoticeTest {
    @Test
    fun ブリッジの答えを短い文にする() {
        assertEquals("G2 で確かめて送る", dictationNotice(DictationResult.Replied(DictationReply.SHOWN)))
        assertEquals("G2 のアプリを開くと出る", dictationNotice(DictationResult.Replied(DictationReply.WAITING)))
        assertEquals("長すぎます（2000 字まで）", dictationNotice(DictationResult.Replied(DictationReply.TOO_LONG)))
        assertEquals("ブリッジなし", dictationNotice(DictationResult.NoBridge))
        assertEquals("送れません（ブリッジは動いている？）", dictationNotice(DictationResult.Failed("timeout")))
    }

    @Test
    fun どの答えにも文がある() {
        DictationReply.entries.forEach { reply ->
            assert(dictationNotice(DictationResult.Replied(reply)).isNotBlank())
        }
    }
}
