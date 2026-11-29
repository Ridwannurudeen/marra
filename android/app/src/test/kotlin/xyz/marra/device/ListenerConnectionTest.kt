package xyz.marra.device

import marra.senderDigest
import org.junit.Assert.*
import org.junit.Test

class ListenerConnectionTest {
    @Test fun startupRequestsRebindOnlyWithAccessAndWithoutConnection() {
        val state = ListenerConnectionState()
        var requests = 0
        state.requestIfNeeded(false) { requests++ }
        assertEquals(0, requests)
        state.requestIfNeeded(true) { requests++ }
        assertEquals(1, requests)
        state.onConnected()
        state.requestIfNeeded(true) { requests++ }
        assertEquals(1, requests)
        assertTrue(state.connected.value)
    }

    @Test fun disconnectPublishesUnboundAndRequestsRebind() {
        val state = ListenerConnectionState()
        state.onConnected()
        var requests = 0
        state.onDisconnected(true) {
            assertFalse(state.connected.value)
            requests++
        }
        assertEquals(1, requests)
        state.onConnected()
        assertTrue(state.connected.value)
    }

    @Test fun packageCacheAcceptsOnlyMessagingBoundAndHelperEnabledPackages() {
        val cache = NotificationPackageCache()
        assertFalse(cache.accepts("com.android.mms"))
        assertFalse(cache.accepts("com.public.bank"))
        cache.replaceBoundSenders(setOf(senderDigest("app:com.public.bank")), setOf("com.helper.bank"))
        assertTrue(cache.accepts("com.public.bank"))
        assertTrue(cache.accepts("com.helper.bank"))
        assertFalse(cache.accepts("com.unrelated.chat"))
        cache.replaceMessaging(setOf("com.other.sms"))
        assertTrue(cache.accepts("com.other.sms"))
        assertFalse(cache.accepts("com.android.mms"))
        cache.replaceBoundSenders(emptySet(), emptySet())
        assertFalse(cache.accepts("com.public.bank"))
        assertFalse(cache.accepts("com.helper.bank"))
    }

    @Test fun unsupportedAppIdentityIsDroppedWithoutAnEngineIntakeFailure() {
        assertFalse(NotificationPackageCache().accepts("com.unrelated.app1234567"))
    }

    @Test fun unboundAttemptGetsOneFallbackAndRepeatedRequestsAreCoalesced() {
        val state = ListenerConnectionState()
        var requests = 0
        var attempt = 0L
        state.requestIfNeeded(true) { attempt = it; requests++ }
        state.onDisconnected(true) { requests++ }
        state.requestIfNeeded(true) { requests++ }
        var resets = 0
        state.recoverIfNeeded(attempt, true) { resets++ }
        state.recoverIfNeeded(attempt, true) { resets++ }
        assertEquals(1, requests)
        assertEquals(1, resets)
    }

    @Test fun recoveryCannotResetAfterConnectionOrAccessRevocation() {
        val state = ListenerConnectionState()
        var attempt = 0L
        state.requestIfNeeded(true) { attempt = it }
        state.onConnected()
        state.recoverIfNeeded(attempt, true) { fail("connected listener reset") }
        state.onDisconnected(true) { attempt = it }
        state.recoverIfNeeded(attempt, false) { fail("revoked listener reset") }
    }

    @Test fun staleRecoveryCannotResetANewerDisconnectAttempt() {
        val state = ListenerConnectionState()
        var first = 0L
        var second = 0L
        state.requestIfNeeded(true) { first = it }
        state.onConnected()
        state.onDisconnected(true) { second = it }
        state.recoverIfNeeded(first, true) { fail("stale timer reset") }
        var resets = 0
        state.recoverIfNeeded(second, true) { resets++ }
        assertEquals(1, resets)
    }

    @Test fun oldServiceDestructionAndDisconnectCannotUnbindItsReplacement() {
        val state = ListenerConnectionState()
        val oldService = Any()
        val replacement = Any()
        state.onConnected(oldService)
        var attempt = 0L
        state.onDisconnected(true, oldService) { attempt = it }
        state.recoverIfNeeded(attempt, true) {
            state.onConnected(replacement)
            state.onStopped(oldService)
        }
        state.onDisconnected(true, oldService) { fail("stale service requested rebind") }
        assertTrue(state.connected.value)
        state.onStopped(replacement)
        assertFalse(state.connected.value)
    }
}
