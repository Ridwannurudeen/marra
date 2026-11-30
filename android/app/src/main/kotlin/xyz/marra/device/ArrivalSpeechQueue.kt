package xyz.marra.device

import android.os.SystemClock

class ArrivalSpeechQueue(
    private val locked: () -> Boolean,
    private val preferences: () -> ReaderPreferences,
    private val play: (ReaderResult, (Boolean) -> Unit) -> Playback,
    private val now: () -> Long = SystemClock::elapsedRealtime,
) {
    enum class Playback { STARTED, RETRY, DROP }

    private var initialized = false
    private class Arrival(val result: ReaderResult, val queuedAt: Long)
    private val pending = ArrayDeque<Arrival>()
    private var active: Any? = null

    fun onInitialized() { initialized = true; flush() }

    fun clear() { pending.clear(); active = null }

    fun onInterrupted() { active = null }

    fun remove(result: ReaderResult) { pending.removeAll { it.result === result } }

    fun enqueue(result: ReaderResult) {
        if (result.status in listOf("duplicate", "suspended")) return
        pending.addLast(Arrival(result, now()))
        while (pending.size > 8) pending.removeFirst()
        flush()
    }

    fun flush() {
        while (pending.isNotEmpty() && now() - pending.first().queuedAt > 10 * 60 * 1_000L) pending.removeFirst()
        if (active != null || pending.isEmpty() || !initialized || !preferences().speakOnArrival(locked())) return
        val arrival = pending.first()
        val playback = Any()
        active = playback
        var starting = true
        var completed = false
        val outcome = try {
            play(arrival.result) {
                if (active === playback) {
                    if (starting) completed = true
                    else { active = null; flush() }
                }
            }
        } catch (error: Exception) {
            pending.remove(arrival)
            if (active === playback) active = null
            throw error
        }
        starting = false
        if (outcome != Playback.STARTED) {
            if (active === playback) active = null
            if (outcome == Playback.DROP) { pending.remove(arrival); flush() }
            return
        }
        pending.remove(arrival)
        if (completed && active === playback) { active = null; flush() }
    }
}
