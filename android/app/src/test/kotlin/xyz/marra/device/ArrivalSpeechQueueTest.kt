package xyz.marra.device

import org.junit.Assert.*
import org.junit.Test
import xyz.marra.device.ArrivalSpeechQueue.Playback

class ArrivalSpeechQueueTest {
    @Test fun unfinishedManualSpeechCannotBlockArrivalsOrCompleteTheirPlayback() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val play: (ReaderResult, (Boolean) -> Unit) -> Playback = { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play, now = { 0L })
        val interrupted = ReaderResult("matched", "debit")
        val practice = ReaderResult("matched", "credit")
        val first = ReaderResult("secret")
        val second = ReaderResult("private")
        queue.onInitialized()
        queue.enqueue(interrupted)
        queue.onInterrupted()
        assertEquals(Playback.STARTED, play(practice) { queue.flush() })
        queue.enqueue(first)
        queue.enqueue(second)
        queue.flush()
        assertEquals(listOf(interrupted, practice, first), played)
        completions[0](false)
        completions[1](true)
        assertEquals(listOf(interrupted, practice, first), played)
        completions[2](true)
        assertEquals(listOf(interrupted, practice, first, second), played)
    }

    @Test fun suspendedArrivalCannotBlockSecret() {
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, _ ->
            played += result; Playback.STARTED
        }, now = { 0L })
        val secret = ReaderResult("secret")
        queue.onInitialized()
        queue.enqueue(ReaderResult("suspended"))
        queue.enqueue(secret)
        assertEquals(listOf(secret), played)
    }

    @Test fun unplayableArrivalIsDroppedAndNextArrivalStartsInSameFlush() {
        val attempted = mutableListOf<ReaderResult>()
        val first = ReaderResult("matched")
        val secret = ReaderResult("secret")
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            attempted += result
            if (result == first) { complete(false); Playback.DROP } else Playback.STARTED
        }, now = { 0L })
        queue.enqueue(first)
        queue.enqueue(secret)
        queue.onInitialized()
        queue.flush()
        assertEquals(listOf(first, secret), attempted)
    }

    @Test fun replayRemovesWaitingResultBeforeCompletionFlush() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val play: (ReaderResult, (Boolean) -> Unit) -> Playback = { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play, now = { 0L })
        val first = ReaderResult("matched")
        val replayed = ReaderResult("secret")
        val third = ReaderResult("private")
        queue.onInitialized()
        queue.enqueue(first)
        queue.enqueue(replayed)
        queue.enqueue(third)
        queue.onInterrupted()
        assertEquals(Playback.STARTED, play(replayed) { queue.flush() })
        queue.remove(replayed)
        completions[1](true)
        completions[0](false)
        queue.flush()
        assertEquals(listOf(first, replayed, third), played)
    }

    @Test fun startupExceptionIsRethrownAndDoesNotBlockLaterArrival() {
        val failure = IllegalArgumentException("Invalid clip")
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val broken = ReaderResult("matched")
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            completions += complete
            if (result == broken) throw failure
            played += result; Playback.STARTED
        }, now = { 0L })
        queue.onInitialized()
        try {
            queue.enqueue(broken)
            fail("Expected playback failure")
        } catch (error: IllegalArgumentException) {
            assertSame(failure, error)
        }
        val secret = ReaderResult("secret")
        queue.enqueue(secret)
        queue.enqueue(ReaderResult("private"))
        completions[0](false)
        queue.flush()
        assertEquals(listOf(secret), played)
        completions[1](true)
        assertEquals(listOf(secret, ReaderResult("private")), played)
    }

    @Test fun startupExceptionCannotClearReplacementPlayback() {
        val failure = IllegalStateException("Playback failed after interruption")
        val completions = mutableListOf<(Boolean) -> Unit>()
        val played = mutableListOf<ReaderResult>()
        val broken = ReaderResult("matched")
        lateinit var queue: ArrivalSpeechQueue
        queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            if (result == broken) {
                queue.remove(broken)
                queue.onInterrupted()
                queue.flush()
                throw failure
            }
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        val secret = ReaderResult("secret")
        queue.enqueue(broken)
        queue.enqueue(secret)
        try {
            queue.onInitialized()
            fail("Expected playback failure")
        } catch (error: IllegalStateException) {
            assertSame(failure, error)
        }
        val third = ReaderResult("private")
        queue.enqueue(third)
        assertEquals(listOf(secret), played)
        completions[0](true)
        assertEquals(listOf(secret, third), played)
    }

    @Test fun secondArrivalWaitsForCompletionEvenWhenFlushed() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        val first = ReaderResult("matched", "debit")
        val second = ReaderResult("secret")
        queue.onInitialized()
        queue.enqueue(first)
        queue.enqueue(second)
        queue.flush()
        assertEquals(listOf(first), played)
        completions[0](true)
        assertEquals(listOf(first, second), played)
        completions[0](true)
        queue.flush()
        assertEquals(2, played.size)
        completions[1](true)
    }

    @Test fun failureCompletionAdvancesToNextArrival() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        queue.enqueue(ReaderResult("secret"))
        completions[0](false)
        assertEquals(listOf(ReaderResult("matched"), ReaderResult("secret")), played)
    }

    @Test fun clearDuringPlaybackDropsRestAndIgnoresOldCompletion() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        queue.enqueue(ReaderResult("secret"))
        queue.clear()
        completions[0](true)
        queue.flush()
        assertEquals(listOf(ReaderResult("matched")), played)
        queue.enqueue(ReaderResult("private"))
        queue.enqueue(ReaderResult("matched", "credit"))
        completions[0](false)
        assertEquals(2, played.size)
        completions[1](true)
        assertEquals(3, played.size)
    }

    @Test fun eachWaitingArrivalExpiresFromItsOwnArrivalTime() {
        var now = 0L
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { now })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        queue.enqueue(ReaderResult("secret"))
        now = 1L
        queue.enqueue(ReaderResult("private"))
        now = 600_001L
        completions[0](true)
        assertEquals(listOf(ReaderResult("matched"), ReaderResult("private")), played)
    }

    @Test fun boundDropsOldestWaitingArrivalsWithoutInterruptingPlayback() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        val arrivals = (0..10).map { ReaderResult("matched", sender = "$it") }
        queue.onInitialized()
        arrivals.forEach(queue::enqueue)
        assertEquals(listOf(arrivals[0]), played)
        for (index in 0..7) completions[index](true)
        assertEquals(listOf(arrivals[0]) + arrivals.takeLast(8), played)
        completions.last()(true)
        queue.flush()
        assertEquals(9, played.size)
    }

    @Test fun interruptionWithoutCompletionCanContinueOnFlush() {
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            played += result; completions += complete; Playback.STARTED
        }, now = { 0L })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        queue.enqueue(ReaderResult("secret"))
        queue.onInterrupted()
        queue.flush()
        assertEquals(listOf(ReaderResult("matched"), ReaderResult("secret")), played)
        queue.enqueue(ReaderResult("private"))
        completions[0](false)
        assertEquals(2, played.size)
        completions[1](true)
        assertEquals(3, played.size)
    }

    @Test fun rejectedPlaybackKeepsItsPlaceAndIgnoresLateFailure() {
        var available = false
        val played = mutableListOf<ReaderResult>()
        val completions = mutableListOf<(Boolean) -> Unit>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { result, complete ->
            completions += complete
            if (available) { played += result; Playback.STARTED } else { complete(false); Playback.RETRY }
        }, now = { 0L })
        queue.enqueue(ReaderResult("matched"))
        queue.enqueue(ReaderResult("secret"))
        queue.onInitialized()
        assertTrue(played.isEmpty())
        available = true
        queue.flush()
        completions[0](false)
        assertEquals(listOf(ReaderResult("matched")), played)
        completions[1](true)
        assertEquals(listOf(ReaderResult("matched"), ReaderResult("secret")), played)
    }

    @Test fun quarantinedPendingReadingCannotSpeakAfterInitialization() {
        var played = false
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { _, _ -> played = true; Playback.STARTED }, now = { 0L })
        queue.enqueue(ReaderResult("matched"))
        queue.clear()
        queue.onInitialized()
        assertFalse(played)
    }
    @Test fun coldStartArrivalWaitsForActualAudioInitialization() {
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ true }, { ReaderPreferences() }, play = { result, complete -> played += result; complete(true); Playback.STARTED }, now = { 0L })
        val alert = ReaderResult("secret")
        queue.enqueue(alert)
        assertTrue(played.isEmpty())
        queue.onInitialized()
        assertEquals(listOf(alert), played)
        queue.onInitialized()
        assertEquals(1, played.size)
    }

    @Test fun unlockAndAudioReadinessCanArriveInEitherOrder() {
        for (initializeFirst in listOf(true, false)) {
            var locked = true
            var played = 0
            val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = true) }, play = { _, _ -> played++; Playback.STARTED }, now = { 0L })
            queue.enqueue(ReaderResult("matched"))
            if (initializeFirst) queue.onInitialized()
            assertEquals(0, played)
            locked = false
            queue.flush()
            if (!initializeFirst) queue.onInitialized()
            assertEquals(1, played)
        }
    }

    @Test fun failedLocalVoiceCanBeRetriedWithoutASecondNotification() {
        var available = false
        var played = 0
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { _, _ -> if (available) { played++; Playback.STARTED } else Playback.RETRY }, now = { 0L })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        assertEquals(0, played)
        available = true
        queue.flush()
        assertEquals(1, played)
    }

    @Test fun waitingKeepsArrivalOrderAndNeverAutoRepeatsDuplicates() {
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { result, complete -> played += result; complete(true); Playback.STARTED }, now = { 0L })
        queue.enqueue(ReaderResult("matched", "debit"))
        queue.enqueue(ReaderResult("secret"))
        queue.enqueue(ReaderResult("duplicate"))
        queue.onInitialized()
        assertEquals(listOf(ReaderResult("matched", "debit"), ReaderResult("secret")), played)
    }

    @Test fun arrivalDecisionUsesBothLockStateAndReaderPreference() {
        for (onlyAfterUnlock in listOf(false, true)) for (locked in listOf(false, true)) {
            var played = 0
            val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = onlyAfterUnlock) }, play = { _, _ -> played++; Playback.STARTED }, now = { 0L })
            queue.onInitialized()
            queue.enqueue(ReaderResult("matched"))
            assertEquals("onlyAfterUnlock=$onlyAfterUnlock locked=$locked", if (onlyAfterUnlock && locked) 0 else 1, played)
        }
    }

    @Test fun initializationDropsArrivalsOlderThanTenMinutesButIncludesBoundary() {
        for (age in listOf(600_000L, 600_001L)) {
            var now = 1_000L
            var played = 0
            val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { _, _ -> played++; Playback.STARTED }, now = { now })
            queue.enqueue(ReaderResult("matched"))
            now += age
            queue.onInitialized()
            assertEquals("age=$age", if (age <= 600_000) 1 else 0, played)
        }
    }

    @Test fun unlockDropsStaleArrivalAndNewArrivalGetsItsOwnExpiry() {
        var now = 0L
        var locked = true
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = true) }, { result, _ -> played += result; Playback.STARTED }, now = { now })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched", "debit"))
        now = 600_001
        locked = false
        queue.flush()
        assertTrue(played.isEmpty())
        val fresh = ReaderResult("matched", "credit")
        queue.enqueue(fresh)
        assertEquals(listOf(fresh), played)
    }

    @Test fun failedVoiceRetryDoesNotRenewArrivalAge() {
        var now = 0L
        var voiceReady = false
        var played = 0
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { _, _ -> if (voiceReady) { played++; Playback.STARTED } else Playback.RETRY }, now = { now })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        now = 600_000
        queue.flush()
        now++
        voiceReady = true
        queue.flush()
        assertEquals(0, played)
    }
}
