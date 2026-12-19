package io.github.otato.apptiles.model

/**
 * 並べるアプリを、タイルと行に振り分ける決まり。
 *
 * 選んだ順に、タイル 1 から詰める（5 個ずつなら 1〜5 番目がタイル 1、6〜10 番目がタイル 2）。
 * 1 枚の中は、6 個までなら 2 行にし、上の行を多めにする（5 個なら上に 3、下に 2）。
 * 7 個は 2・3・2 の 3 行にする（丸い画面に合わせ、真ん中の行を長くする）。
 */
object TilePlan {
    /** 用意するタイルの数。マニフェストのタイルのサービスの数と合わせる。 */
    const val TILE_COUNT = 3

    /**
     * 1 枚に並べる数として選べる値。
     *
     * 6 個（3 個 × 2 行）までは、小さい画面でも 48 dp 以上の大きさになる。
     * 7 個（2・3・2 の 3 行）は、小さい画面では 40 dp ほどに小さくなる。
     */
    val APPS_PER_TILE_CHOICES: List<Int> = listOf(4, 5, 6, 7)

    const val DEFAULT_APPS_PER_TILE = 5

    /** 1 行に並べる数の上限。 */
    const val MAX_PER_ROW = 3

    /** 1 枚の中の行の数の上限。 */
    const val MAX_ROWS = 3

    /** 選べない値が保存されていたら、既定の値にする。 */
    fun normalizeAppsPerTile(value: Int): Int =
        if (value in APPS_PER_TILE_CHOICES) value else DEFAULT_APPS_PER_TILE

    /** 「1 枚に並べる数」の次の値（最後の次は最初に戻る）。 */
    fun nextAppsPerTile(value: Int): Int {
        val index = APPS_PER_TILE_CHOICES.indexOf(normalizeAppsPerTile(value))
        return APPS_PER_TILE_CHOICES[(index + 1) % APPS_PER_TILE_CHOICES.size]
    }

    /** すべてのタイルに並べられる数。 */
    fun capacity(appsPerTile: Int): Int = TILE_COUNT * normalizeAppsPerTile(appsPerTile)

    /** [tileIndex] 番目（0 から）のタイルに並べるもの。 */
    fun <T> itemsForTile(items: List<T>, appsPerTile: Int, tileIndex: Int): List<T> {
        require(tileIndex in 0 until TILE_COUNT) { "tileIndex は 0〜${TILE_COUNT - 1}: $tileIndex" }
        val perTile = normalizeAppsPerTile(appsPerTile)
        return items.drop(tileIndex * perTile).take(perTile)
    }

    /** タイルごとに分けたもの（空のタイルは含めない）と、どのタイルにも入らないもの。 */
    fun <T> split(items: List<T>, appsPerTile: Int): Split<T> {
        val perTile = normalizeAppsPerTile(appsPerTile)
        val capacity = capacity(perTile)
        return Split(
            tiles = items.take(capacity).chunked(perTile),
            overflow = items.drop(capacity),
        )
    }

    /**
     * 1 枚の中の、行ごとの数。
     *
     * 2 行のときは上の行を多めにする。3 行のときは真ん中を [MAX_PER_ROW] 個にし、残りを上と下に分ける（7 個なら 2・3・2）。
     */
    fun rows(count: Int): List<Int> = when {
        count <= 0 -> emptyList()
        count <= MAX_PER_ROW -> listOf(count)
        count <= 2 * MAX_PER_ROW -> {
            val top = (count + 1) / 2
            listOf(top, count - top)
        }
        else -> {
            require(count <= MAX_PER_ROW * MAX_ROWS) { "1 枚に並べられるのは ${MAX_PER_ROW * MAX_ROWS} 個まで: $count" }
            val rest = count - MAX_PER_ROW
            val top = rest / 2
            listOf(top, MAX_PER_ROW, rest - top)
        }
    }

    data class Split<T>(val tiles: List<List<T>>, val overflow: List<T>)
}
