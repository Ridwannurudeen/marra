package xyz.marra.device

import org.junit.Assert.*
import org.junit.Test

class ArrivalSpeechQueueTest {
    @Test fun quarantinedPendingReadingCannotSpeakAfterInitialization() {
        var played = false
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { played = true; true }, now = { 0L })
        queue.enqueue(ReaderResult("matched"))
        queue.clear()
        queue.onInitialized()
        assertFalse(played)
    }
    @Test fun coldStartArrivalWaitsForActualAudioInitialization() {
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ true }, { ReaderPreferences() }, play = { played += it; true }, now = { 0L })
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
            val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = true) }, play = { played++; true }, now = { 0L })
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
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { if (available) { played++; true } else false }, now = { 0L })
        queue.onInitialized()
        queue.enqueue(ReaderResult("matched"))
        assertEquals(0, played)
        available = true
        queue.flush()
        assertEquals(1, played)
    }

    @Test fun waitingKeepsLatestAlertAndNeverAutoRepeatsDuplicates() {
        val played = mutableListOf<ReaderResult>()
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, play = { played += it; true }, now = { 0L })
        queue.enqueue(ReaderResult("matched", "debit"))
        queue.enqueue(ReaderResult("secret"))
        queue.enqueue(ReaderResult("duplicate"))
        queue.onInitialized()
        assertEquals(listOf(ReaderResult("secret")), played)
    }

    @Test fun arrivalDecisionUsesBothLockStateAndReaderPreference() {
        for (onlyAfterUnlock in listOf(false, true)) for (locked in listOf(false, true)) {
            var played = 0
            val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = onlyAfterUnlock) }, play = { played++; true }, now = { 0L })
            queue.onInitialized()
            queue.enqueue(ReaderResult("matched"))
            assertEquals("onlyAfterUnlock=$onlyAfterUnlock locked=$locked", if (onlyAfterUnlock && locked) 0 else 1, played)
        }
    }

    @Test fun initializationDropsArrivalsOlderThanTenMinutesButIncludesBoundary() {
        for (age in listOf(600_000L, 600_001L)) {
            var now = 1_000L
            var played = 0
            val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { played++; true }, now = { now })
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
        val queue = ArrivalSpeechQueue({ locked }, { ReaderPreferences(onlyAfterUnlock = true) }, { played += it; true }, now = { now })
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
        val queue = ArrivalSpeechQueue({ false }, { ReaderPreferences() }, { if (voiceReady) { played++; true } else false }, now = { now })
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
