package xyz.marra.p1

import kotlinx.coroutines.test.runTest
import org.junit.Assert.*
import org.junit.Test

class P1CaseRecoveryTest {
    @Test fun interruptedCallsAreRetainedOutsideScoredAttemptAndCaseRestartsFresh() = runTest {
        var now = 0L
        val foreground = P1ForegroundState { now }
        foreground.resumed()
        val interrupted = mutableListOf<List<String>>()
        var attempts = 0
        var launches = 0
        val recovery = P1CaseRecovery(foreground, { now }, { "other/.Activity" }, {
            assertEquals(5_000L, it)
            now += it
            foreground.resumed()
        }, { launches++ })
        val scored = recovery.runAttempt({
            attempts++
            if (attempts == 1) foreground.paused()
            listOf("session-$attempts-call")
        }, { interrupted += it })
        assertEquals(listOf("session-2-call"), scored)
        assertEquals(listOf(listOf("session-1-call")), interrupted)
        assertEquals(1, launches)
        assertEquals(5_000L, foreground.interruptions().single().durationMs)
        assertEquals("other/.Activity", foreground.interruptions().single().topActivity)
    }

    @Test fun shortLossAndReturnDuringGenerationStillDiscardsAttempt() = runTest {
        var now = 0L
        val foreground = P1ForegroundState { now }
        foreground.resumed()
        val interrupted = mutableListOf<Int>()
        var attempts = 0
        val recovery = P1CaseRecovery(foreground, { now }, { "returned/.Activity" }, { fail("Already foreground") }, {})
        val scored = recovery.runAttempt({
            attempts++
            if (attempts == 1) {
                foreground.paused()
                now += 20
                foreground.resumed()
            }
            attempts
        }, { interrupted += it })
        assertEquals(2, scored)
        assertEquals(listOf(1), interrupted)
        assertEquals(20L, foreground.interruptions().single().durationMs)
    }

    @Test fun recoveryTimeoutLeavesInterruptedAttemptUnscored() = runTest {
        var now = 0L
        val foreground = P1ForegroundState { now }
        foreground.resumed()
        val interrupted = mutableListOf<Int>()
        val recovery = P1CaseRecovery(foreground, { now }, { "other/.Activity" }, { now += it }, { fail("Still background") })
        val failure = runCatching {
            recovery.runAttempt({ foreground.paused(); 1 }, { interrupted += it })
        }.exceptionOrNull()
        assertTrue(failure is P1ForegroundTimeout)
        assertEquals(1_800_000L, now)
        assertEquals(listOf(1), interrupted)
        assertFalse(foreground.isForeground())
    }

    @Test fun thirtyMinuteLimitStartsAtForegroundLossRatherThanGenerationCompletion() = runTest {
        var now = 0L
        val foreground = P1ForegroundState { now }
        foreground.resumed()
        val recovery = P1CaseRecovery(foreground, { now }, { "other/.Activity" }, { now += it }, {})
        val failure = runCatching {
            recovery.runAttempt({
                foreground.paused()
                now += 60_000
            }, {})
        }.exceptionOrNull()
        assertTrue(failure is P1ForegroundTimeout)
        assertEquals(1_800_000L, now)
    }

    @Test fun duplicatePauseDoesNotCreateAnExtraInterruption() {
        var now = 10L
        val foreground = P1ForegroundState { now }
        foreground.resumed()
        val epoch = foreground.paused()
        assertNull(foreground.paused())
        foreground.observeTop(requireNotNull(epoch), "other/.Activity")
        now = 40
        foreground.resumed()
        assertEquals(1, foreground.interruptions().size)
        assertEquals(30L, foreground.interruptions().single().durationMs)
        assertFalse(foreground.uninterrupted(0))
        assertTrue(foreground.uninterrupted(foreground.epoch()))
    }

    @Test fun anAttemptCannotBeginInTheGapBetweenForegroundWaitAndStart() {
        val foreground = P1ForegroundState { 0 }
        foreground.resumed()
        assertEquals(0L, foreground.beginAttempt())
        foreground.paused()
        assertNull(foreground.beginAttempt())
        foreground.resumed()
        assertEquals(1L, foreground.beginAttempt())
    }
}
