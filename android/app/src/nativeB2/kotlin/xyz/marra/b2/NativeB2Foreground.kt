package xyz.marra.b2

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.selects.select
import org.junit.Assume.assumeTrue

internal fun acknowledgedB2Capture(value: String?, capture: () -> Unit) {
    assumeTrue(value == "RUN_25_SYNTHETIC_RELEASE_CASES")
    capture()
}

internal suspend fun freshB2AppCheck(acquire: suspend (forceRefresh: Boolean) -> Boolean) {
    require(acquire(true))
}

internal class B2ForegroundLost : Exception()

internal class B2Foreground {
    private var active = false
    private var armed = false
    private val loss = CompletableDeferred<Unit>()

    @Synchronized fun resumed() { active = true }
    @Synchronized fun paused() {
        active = false
        if (armed) loss.complete(Unit)
    }
    @Synchronized fun arm() { require(active && !armed); armed = true }
    @Synchronized fun continuous() = active && armed && !loss.isCompleted

    suspend fun <T> during(action: suspend () -> T): T = coroutineScope {
        if (!continuous()) throw B2ForegroundLost()
        val operation = async { if (!continuous()) throw B2ForegroundLost(); action() }
        try {
            select {
                loss.onAwait { throw B2ForegroundLost() }
                operation.onAwait { if (!continuous()) throw B2ForegroundLost(); it }
            }
        } finally { operation.cancel() }
    }
}
