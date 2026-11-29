package xyz.marra.p1

import kotlinx.serialization.Serializable

@Serializable
data class P1Interruption(
    val startedAtElapsedMs: Long,
    val durationMs: Long,
    val recovered: Boolean,
    val topActivity: String,
)

class P1ForegroundState(private val now: () -> Long) {
    private var foreground = false
    private var epoch = 0L
    private val losses = mutableListOf<P1Interruption>()

    @Synchronized fun resumed() {
        if (!foreground && losses.lastOrNull()?.recovered == false) {
            val last = losses.last()
            losses[losses.lastIndex] = last.copy(durationMs = now() - last.startedAtElapsedMs, recovered = true)
        }
        foreground = true
    }

    @Synchronized fun paused(): Long? {
        if (!foreground) return null
        foreground = false
        epoch++
        losses += P1Interruption(now(), 0, false, "topResumedActivity not observed during interruption")
        return epoch
    }

    @Synchronized fun observeTop(epoch: Long, top: String) {
        val index = epoch.toInt() - 1
        if (index in losses.indices) losses[index] = losses[index].copy(topActivity = top)
    }

    @Synchronized fun isForeground() = foreground
    @Synchronized fun epoch() = epoch
    @Synchronized fun beginAttempt(): Long? = if (foreground) epoch else null
    @Synchronized fun uninterrupted(startEpoch: Long) = foreground && epoch == startEpoch
    @Synchronized fun interruptions(): List<P1Interruption> = losses.map {
        if (it.recovered) it else it.copy(durationMs = now() - it.startedAtElapsedMs)
    }
}

class P1ForegroundTimeout : Exception("Foreground did not return within 30 minutes; incomplete run, no verdict")

class P1CaseRecovery(
    private val foreground: P1ForegroundState,
    private val now: () -> Long,
    private val topActivity: () -> String,
    private val pause: suspend (Long) -> Unit,
    private val bringToForeground: () -> Unit,
) {
    suspend fun awaitForeground() {
        val loss = foreground.interruptions().lastOrNull()?.takeUnless { it.recovered }
        val deadline = (loss?.startedAtElapsedMs ?: now()) + 1_800_000
        while (!foreground.isForeground()) {
            foreground.observeTop(foreground.epoch(), topActivity())
            if (now() >= deadline) throw P1ForegroundTimeout()
            pause(minOf(5_000, deadline - now()))
        }
    }

    suspend fun <T> runAttempt(attempt: suspend (Long) -> T, interrupted: (T) -> Unit): T {
        while (true) {
            awaitForeground()
            val epoch = foreground.beginAttempt() ?: continue
            val result = attempt(epoch)
            if (foreground.uninterrupted(epoch)) return result
            interrupted(result)
            awaitForeground()
            bringToForeground()
        }
    }
}
