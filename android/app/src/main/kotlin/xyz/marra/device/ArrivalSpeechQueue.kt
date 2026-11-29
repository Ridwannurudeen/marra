package xyz.marra.device

import android.os.SystemClock

class ArrivalSpeechQueue(
    private val locked: () -> Boolean,
    private val preferences: () -> ReaderPreferences,
    private val play: (ReaderResult) -> Boolean,
    private val now: () -> Long = SystemClock::elapsedRealtime,
) {
    private var initialized = false
    private var pending: ReaderResult? = null
    private var queuedAt = 0L

    fun onInitialized() { initialized = true; flush() }

    fun clear() { pending = null }

    fun enqueue(result: ReaderResult) {
        if (result.status == "duplicate") return
        pending = result
        queuedAt = now()
        flush()
    }

    fun flush() {
        val result = pending ?: return
        if (now() - queuedAt > 10 * 60 * 1_000L) {
            pending = null
            return
        }
        if (initialized && preferences().speakOnArrival(locked()) && play(result)) pending = null
    }
}
