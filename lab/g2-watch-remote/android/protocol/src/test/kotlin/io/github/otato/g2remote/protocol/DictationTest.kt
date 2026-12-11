package io.github.otato.g2remote.protocol

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class DictationTest {
    @Test
    fun 話した文を送る形にして読み戻す() {
        val message = DictationMessage("README の誤字を直して\n2 行目", 1_765_170_000_000)
        val bytes = message.encode()
        assertEquals("1765170000000\nREADME の誤字を直して\n2 行目", bytes.decodeToString())
        assertEquals(message, DictationMessage.decode(bytes))
    }

    @Test
    fun 形が違うものは読まない() {
        assertNull(DictationMessage.decode("改行がない".encodeToByteArray()))
        assertNull(DictationMessage.decode("時刻ではない\n文".encodeToByteArray()))
        assertEquals(DictationMessage("", 5), DictationMessage.decode("5\n".encodeToByteArray()))
    }

    @Test
    fun 空と長すぎる文を見分ける() {
        assertEquals(DictationCheck.Ok("テストを足して"), checkDictation("  テストを足して \n"))
        assertEquals(DictationCheck.Empty, checkDictation(" \n "))
        assertEquals(DictationCheck.Ok("あ".repeat(2_000)), checkDictation("あ".repeat(2_000)))
        assertEquals(DictationCheck.TooLong(2_001), checkDictation("あ".repeat(2_001)))
    }

    @Test
    fun ブリッジの答えを読む() {
        DictationReply.entries.forEach { assertEquals(it, DictationReply.decode(it.encode())) }
        assertNull(DictationReply.decode("unknown".encodeToByteArray()))
    }
}
