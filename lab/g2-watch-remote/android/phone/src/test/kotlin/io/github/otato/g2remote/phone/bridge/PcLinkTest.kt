package io.github.otato.g2remote.phone.bridge

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PcLinkTest {
    @Test
    fun PCで出したリンクを読む() {
        assertEquals(
            PcConfig("http://100.64.0.7:8790", "abcdefgh23"),
            PcLink.parse("g2remote://pc?url=http%3A%2F%2F100.64.0.7%3A8790&token=abcdefgh23"),
        )
        assertEquals(
            PcConfig("https://my-pc.example.ts.net", "abcdefgh23"),
            PcLink.parse("g2remote://pc?url=https%3A%2F%2Fmy-pc.example.ts.net%2F&token=abcdefgh23"),
        )
    }

    @Test
    fun 形が違うリンクは読まない() {
        assertNull(PcLink.parse("https://pc?url=http%3A%2F%2F100.64.0.7%3A8790&token=abcdefgh23"))
        assertNull(PcLink.parse("g2remote://other?url=http%3A%2F%2F100.64.0.7%3A8790&token=abcdefgh23"))
        assertNull(PcLink.parse("g2remote://pc?url=http%3A%2F%2F100.64.0.7%3A8790"))
        assertNull(PcLink.parse("g2remote://pc?url=http%3A%2F%2F100.64.0.7%3A8790&token=short"))
        assertNull(PcLink.parse("g2remote://pc?url=http%3A%2F%2F100.64.0.7%3A8790&token=has%20space%20in"))
        assertNull(PcLink.parse("なにか"))
    }

    @Test
    fun 行き先はTailscaleのアドレスだけ() {
        assertEquals("http://100.64.0.7:8790", PcLink.tailscaleBaseUrl("http://100.64.0.7:8790"))
        assertNull(PcLink.tailscaleBaseUrl("http://192.168.1.10:8790"))
        assertNull(PcLink.tailscaleBaseUrl("http://example.com:8790"))
        assertNull(PcLink.tailscaleBaseUrl("ftp://100.64.0.7"))
        // 道・問い合わせ・利用者名が付いたものは、取り次ぎ先をずらせるので断る
        assertNull(PcLink.tailscaleBaseUrl("http://100.64.0.7:8790/other"))
        assertNull(PcLink.tailscaleBaseUrl("http://100.64.0.7:8790?x=1"))
        assertNull(PcLink.tailscaleBaseUrl("http://user@100.64.0.7:8790"))
    }

    @Test
    fun Tailscaleが配るIPv4は100_64から100_127まで() {
        assertTrue(PcLink.isTailscaleIpv4("100.64.0.0"))
        assertTrue(PcLink.isTailscaleIpv4("100.127.255.255"))
        assertFalse(PcLink.isTailscaleIpv4("100.63.255.255"))
        assertFalse(PcLink.isTailscaleIpv4("100.128.0.0"))
        assertFalse(PcLink.isTailscaleIpv4("100.064.0.1"))
        assertFalse(PcLink.isTailscaleIpv4("100.64.0"))
    }

    @Test
    fun 文字にしても合言葉は出さない() {
        assertFalse("abcdefgh23" in PcConfig("http://100.64.0.7:8790", "abcdefgh23").toString())
    }
}
