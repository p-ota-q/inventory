package io.github.otato.g2remote.phone.bridge

import io.github.otato.g2remote.protocol.RemoteInput
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

@OptIn(ExperimentalCoroutinesApi::class)
class InputQueueTest {
    private var now = 1_000_000L
    private val queue = InputQueue(clock = { now }, capacity = 4, maxAgeMillis = 3_000)

    @Test
    fun 起動直後の問い合わせは待たずに今の番号だけを返す() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        assertEquals(InputBatch(emptyList(), 1), queue.awaitAfter(after = -1, timeoutMillis = 20_000))
    }

    @Test
    fun 新しい操作があればすぐ返す() = runTest {
        queue.push(RemoteInput.SCROLL_DOWN, InputOrigin.WATCH, 999_900)
        queue.push(RemoteInput.TAP, InputOrigin.PHONE, null)

        val batch = queue.awaitAfter(after = 0, timeoutMillis = 20_000)

        assertEquals(listOf(RemoteInput.SCROLL_DOWN, RemoteInput.TAP), batch.events.map { it.input })
        assertEquals(listOf(1L, 2L), batch.events.map { it.seq })
        assertEquals(2, batch.next)
    }

    @Test
    fun 操作が届くまで待ち届いたら返す() = runTest {
        val pending = async { queue.awaitAfter(after = 0, timeoutMillis = 20_000) }
        advanceTimeBy(5_000)
        runCurrent()
        assertFalse(pending.isCompleted)

        queue.push(RemoteInput.DOUBLE_TAP, InputOrigin.WATCH, null)
        runCurrent()

        assertTrue(pending.isCompleted)
        assertEquals(listOf(RemoteInput.DOUBLE_TAP), pending.await().events.map { it.input })
    }

    @Test
    fun 待ち時間を過ぎたら空で返す() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        val batch = queue.awaitAfter(after = 1, timeoutMillis = 20_000)
        assertEquals(InputBatch(emptyList(), 1), batch)
    }

    @Test
    fun 古い操作は渡さない() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        now += 3_001
        queue.push(RemoteInput.SCROLL_UP, InputOrigin.WATCH, null)

        val batch = queue.awaitAfter(after = 0, timeoutMillis = 0)

        assertEquals(listOf(RemoteInput.SCROLL_UP), batch.events.map { it.input })
        assertEquals(2, batch.next)
    }

    @Test
    fun ブリッジが起動し直して番号が戻ったら今の番号に合わせ直す() = runTest {
        queue.push(RemoteInput.TAP, InputOrigin.WATCH, null)
        assertEquals(InputBatch(emptyList(), 1), queue.awaitAfter(after = 57, timeoutMillis = 20_000))
    }

    @Test
    fun ためておく数には上限がある() = runTest {
        repeat(6) { queue.push(RemoteInput.SCROLL_DOWN, InputOrigin.WATCH, null) }
        val batch = queue.awaitAfter(after = 0, timeoutMillis = 0)
        assertEquals(listOf(3L, 4L, 5L, 6L), batch.events.map { it.seq })
    }
}
