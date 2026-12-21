package io.github.otato.g2remote.phone.bridge

import java.net.URI
import java.net.URLDecoder

/** 取り次ぎ先の PC（行き先と合言葉）。合言葉は画面に出さない */
data class PcConfig(val baseUrl: String, val token: String) {
    override fun toString(): String = "PcConfig(baseUrl=$baseUrl)"
}

/**
 * PC を覚えさせるリンク（`g2remote://pc?url=<行き先>&token=<合言葉>`）を読む。
 * PC で `npm run pc:link` を動かすと出る。
 *
 * 行き先は Tailscale のアドレス（100.64.0.0/10 か `*.ts.net`）だけにする。
 * 取り次ぎは http なので、Tailscale の外（家の LAN・外のサーバー）に合言葉や指示を流さないため。
 */
object PcLink {
    private val TOKEN_PATTERN = Regex("[A-Za-z0-9_-]{8,128}")

    fun parse(text: String): PcConfig? {
        val uri = runCatching { URI(text.trim()) }.getOrNull() ?: return null
        if (uri.scheme != "g2remote" || uri.host != "pc") return null
        val params = (uri.rawQuery ?: return null).split('&').associate {
            decode(it.substringBefore('=')) to decode(it.substringAfter('=', ""))
        }
        val baseUrl = tailscaleBaseUrl(params["url"] ?: return null) ?: return null
        val token = params["token"]?.takeIf { TOKEN_PATTERN.matches(it) } ?: return null
        return PcConfig(baseUrl, token)
    }

    /** 行き先が Tailscale の中なら、`http://<host>:<port>` の形にそろえて返す（道・問い合わせ・利用者名は許さない） */
    fun tailscaleBaseUrl(url: String): String? {
        val uri = runCatching { URI(url.trim()) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase()
        if (scheme != "http" && scheme != "https") return null
        if (uri.rawUserInfo != null || uri.rawQuery != null || uri.rawFragment != null) return null
        if (!uri.rawPath.isNullOrEmpty() && uri.rawPath != "/") return null
        val host = uri.host?.lowercase() ?: return null
        if (!isTailscaleIpv4(host) && !host.endsWith(".ts.net")) return null
        return if (uri.port == -1) "$scheme://$host" else "$scheme://$host:${uri.port}"
    }

    /** Tailscale が配る IPv4（100.64.0.0/10）か */
    fun isTailscaleIpv4(host: String): Boolean {
        val parts = host.split('.')
        if (parts.size != 4) return false
        val numbers = parts.map { part -> part.toIntOrNull()?.takeIf { it in 0..255 && part == it.toString() } ?: return false }
        return numbers[0] == 100 && numbers[1] in 64..127
    }

    // Charset を渡す形は API 33 からなので、名前で渡す
    private fun decode(value: String): String = URLDecoder.decode(value, "UTF-8")
}
