package xyz.marra.android

import android.app.Application
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import com.google.firebase.FirebaseApp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.*
import marra.*
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowTextToSpeech
import xyz.marra.android.data.LibraryRefresh
import xyz.marra.android.data.LibrarySync
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.TeacherError
import xyz.marra.device.*
import xyz.marra.protocol.SetupQr
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class AppGraphSetupStateTest {
    private val dispatcher = StandardTestDispatcher()
    private var signedInUser = false
    private var signOutFailure: Throwable? = null
    private var signOuts = 0
    private val hasSignedInUser: () -> Boolean = {
        signedInUser
    }
    private fun recordSignOut() { signOuts++; signOutFailure?.let { throw it }; signedInUser = false }
    private val snapshot = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-29T00:00:00Z", "languages" to listOf("en"),
        "templates" to emptyList<String>(), "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>())
    private val server = LibrarySync { _, _, _, _ -> LibraryRefresh(snapshot, emptySet(), emptySet()) }
    private class MemoryStore : DeviceStateStore {
        val values = ConcurrentHashMap<String, String>()
        override fun read(name: String) = values[name]
        override fun write(name: String, value: String) { values[name] = value }
        override fun reset() { values.clear() }
    }

    @Before fun before() { Dispatchers.setMain(dispatcher) }
    @After fun after() {
        FirebaseApp.getApps(RuntimeEnvironment.getApplication()).forEach { it.delete() }
        Dispatchers.resetMain()
    }

    @Test fun restoreRecognizesAnExistingNonAnonymousFirebaseUser() = runTest(dispatcher) {
        signedInUser = true
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        assertTrue(graph.environment.configured)
        graph.state.first { it.signedIn }
        assertTrue(graph.state.value.signedIn)
        graph.speech.close()
    }

    @Test fun anonymousFirebaseUserIsNotShownAsConnected() = runTest(dispatcher) {
        signedInUser = false
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        runCurrent()
        assertFalse(graph.state.value.signedIn)
        graph.speech.close()
    }

    @Test fun failedSignOutKeepsTheExistingAccountVisible() = runTest(dispatcher) {
        signedInUser = true
        signOutFailure = IllegalStateException("fixture sign-out failure")
        val store = MemoryStore().apply { write("balance", "corrupt") }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        graph.state.first { it.signedIn }
        graph.clearLocalData(true)
        graph.state.first { !it.clearingLocalData }
        assertTrue(graph.state.value.restoreFailed)
        assertTrue(graph.state.value.signedIn)
        assertTrue(store.values.isEmpty())
        assertNull(graph.notificationPackages.intake)
        assertEquals(1, signOuts)
        signOutFailure = null
        graph.clearLocalData(true)
        graph.state.first { !it.clearingLocalData }
        assertFalse(graph.state.value.signedIn)
        assertFalse(graph.state.value.restoreFailed)
        assertNotNull(graph.notificationPackages.intake)
        assertEquals(2, signOuts)
        graph.speech.close()
    }

    @Test fun authInitializationFailureCannotFailLocalRestoreOrErasure() = runTest(dispatcher) {
        var authReads = 0
        val store = MemoryStore().apply {
            write("preferences", obj("onlyAfterUnlock" to false, "language" to "en", "packages" to emptyList<String>()).toString())
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope,
            getAuth = { authReads++; throw BootstrapMethodError("fixture auth initialization failure") })
        graph.state.first { it.restored && !it.busy }
        runCurrent()
        assertFalse(graph.state.value.signedIn)
        assertFalse(graph.state.value.restoreFailed)
        assertEquals("Ready on this phone", graph.state.value.status)
        assertEquals(1, authReads)
        assertEquals(ReaderPreferences(), graph.state.value.preferences)
        assertNotNull(graph.notificationPackages.intake)
        graph.clearLocalData(true)
        graph.state.first { !it.clearingLocalData }
        assertTrue(store.values.isEmpty())
        assertFalse(graph.state.value.signedIn)
        assertFalse(graph.state.value.restoreFailed)
        assertNotNull(graph.notificationPackages.intake)
        assertEquals(2, authReads)
        graph.onAlert(DeviceAlert("A private message arrived", "fixture.sms",
            obj("kind" to "sms", "originatingAddress" to "KOPA", "originProof" to "receiver"), 1000))
        graph.state.first { it.reads == 1 }
        graph.speech.close()
    }

    @Test fun authInitializationFailureCannotFailResetAndResync() = runTest(dispatcher) {
        val store = MemoryStore().apply { write("balance", "corrupt") }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope,
            getAuth = { throw BootstrapMethodError("fixture auth initialization failure") })
        graph.state.first { it.restored && !it.busy }
        runCurrent()
        assertTrue(graph.state.value.restoreFailed)
        graph.resetLocalState(true)
        runCurrent()
        graph.state.first { !it.busy }
        assertFalse(graph.state.value.signedIn)
        assertFalse(graph.state.value.restoreFailed)
        assertNotNull(graph.notificationPackages.intake)
        assertNull(store.read("balance"))
        assertEquals(snapshot.array("templates"), requireNotNull(graph.state.value.library).array("templates"))
        graph.speech.close()
    }

    @Test fun signOutErrorIsHandledDuringClearAndReset() = runTest(dispatcher) {
        for (reset in listOf(false, true)) {
            signedInUser = true
            signOutFailure = BootstrapMethodError("fixture sign-out failure")
            val store = MemoryStore().apply { write("balance", "corrupt") }
            val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope,
                ::recordSignOut, hasSignedInUser = hasSignedInUser)
            graph.state.first { it.restored && !it.busy }
            graph.state.first { it.signedIn }
            if (reset) graph.resetLocalState(true) else graph.clearLocalData(true)
            runCurrent()
            graph.state.first { !it.busy && !it.clearingLocalData }
            assertTrue(graph.state.value.restoreFailed)
            assertTrue(graph.state.value.signedIn)
            assertNull(graph.notificationPackages.intake)
            assertTrue(store.values.isEmpty())
            assertEquals(if (reset) "Stopped: IllegalStateException. Review setup and try again."
                else "Could not clear local data. Try again.", graph.state.value.status)
            signOutFailure = null
            graph.clearLocalData(true)
            graph.state.first { !it.clearingLocalData }
            assertFalse(graph.state.value.signedIn)
            assertFalse(graph.state.value.restoreFailed)
            assertNotNull(graph.notificationPackages.intake)
            graph.speech.close()
        }
    }

    @Test fun restoredUnreviewedFrenchPreferenceFallsBackToEnglish() = runTest(dispatcher) {
        val store = MemoryStore().apply {
            write("preferences", obj("onlyAfterUnlock" to false, "language" to "fr", "packages" to emptyList<String>()).toString())
        }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        assertEquals("en", graph.state.value.preferences.language)
        graph.speech.close()
    }

    @Test fun practiceCodeCannotSelectUnreviewedHausaAndNextAlertIsSpoken() = runTest(dispatcher) {
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        ShadowTextToSpeech.addVoice(Voice("offline-en", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
        val voice = Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
        voice.onInitListener.onInit(TextToSpeech.SUCCESS)
        graph.setup(SetupQr.decode(SetupQr.encode(SetupQr.practice("ha", "a".repeat(22)))))
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("en", graph.state.value.preferences.language)
        val count = voice.spokenTextList.size
        val state = graph.state as kotlinx.coroutines.flow.MutableStateFlow<AppState>
        state.value = state.value.copy(voiceReady = false)
        graph.onAlert(DeviceAlert("A private message arrived", "fixture.sms", obj("kind" to "sms", "originatingAddress" to "KOPA", "originProof" to "receiver"), 1000))
        graph.state.first { it.reads == 1 && it.voiceReady }
        assertTrue(voice.spokenTextList.size > count)
        assertTrue(graph.state.value.voiceReady)
        graph.speech.close()
    }

    @Test fun productionCodeCannotSelectUnreviewedHausaAndNextAlertIsSpoken() = runTest(dispatcher) {
        val snapshot = obj("version" to "MARRA-READER-A", "generatedAt" to "2026-11-29T00:00:00Z", "languages" to listOf("en"),
            "templates" to emptyList<String>(), "bindings" to emptyList<String>(), "bindingConflicts" to emptyList<String>())
        val sync = LibrarySync { _, _, _, _ -> LibraryRefresh(snapshot, emptySet(), emptySet()) }
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), sync, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        ShadowTextToSpeech.addVoice(Voice("offline-en", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
        val voice = Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
        voice.onInitListener.onInit(TextToSpeech.SUCCESS)
        graph.setup(SetupQr.production("ha", listOf("en", "ha"), emptyList()))
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("en", graph.state.value.preferences.language)
        val state = graph.state as kotlinx.coroutines.flow.MutableStateFlow<AppState>
        state.value = state.value.copy(voiceReady = false)
        graph.onAlert(DeviceAlert("A private message arrived", "fixture.sms", obj("kind" to "sms", "originatingAddress" to "KOPA", "originProof" to "receiver"), 1000))
        graph.state.first { it.reads == 1 && it.voiceReady }
        assertTrue(voice.spokenTextList.isNotEmpty())
        assertTrue(graph.state.value.voiceReady)
        graph.speech.close()
    }

    @Test fun savingPartialReviewedLanguageFallsBackAndCompletePhrasebookRemainsAvailable() = runTest(dispatcher) {
        val store = MemoryStore()
        val graph = AppGraph(RuntimeEnvironment.getApplication(), store, server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        graph.setPreferences(false, "fr")
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("en", graph.state.value.preferences.language)
        assertEquals("en", kotlinx.serialization.json.Json.parseToJsonElement(requireNotNull(store.read("preferences"))).let { it as kotlinx.serialization.json.JsonObject }.str("language"))
        val pcm = byteArrayOf(0, 0)
        graph.speech.cacheReviewedClip(ReviewedClip("fr", "private-message", pcm, sha256(pcm)))
        graph.setPreferences(false, "fr")
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("en", graph.state.value.preferences.language)
        for (id in ENGLISH_PHRASES.keys) {
            graph.speech.cacheReviewedClip(ReviewedClip("fr", id, pcm, sha256(pcm)))
        }
        graph.setPreferences(false, "fr")
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("fr", graph.state.value.preferences.language)
        graph.speech.close()
    }

    @Test fun missingOfflineVoiceStaysMissingAfterResumeUntilAVoiceIsInstalled() = runTest(dispatcher) {
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        val voice = Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
        voice.onInitListener.onInit(TextToSpeech.SUCCESS)
        assertFalse(graph.state.value.voiceReady)
        graph.refreshVoice()
        assertFalse(graph.state.value.voiceReady)
        ShadowTextToSpeech.addVoice(Voice("installed-en", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
        Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
        graph.refreshVoice()
        assertTrue(graph.state.value.voiceReady)
        graph.speech.close()
    }

    @Test fun modelAndFailureStatusesKeepDiagnosticReasons() = runTest(dispatcher) {
        val graph = AppGraph(RuntimeEnvironment.getApplication(), MemoryStore(), server, backgroundScope, ::recordSignOut, hasSignedInUser = hasSignedInUser)
        graph.state.first { it.restored && !it.busy }
        assertFalse(androidx.lifecycle.ProcessLifecycleOwner.get().lifecycle.currentState.isAtLeast(androidx.lifecycle.Lifecycle.State.STARTED))
        graph.checkModel(ModelRelease.STABLE)
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals(ModelAvailability.UNAVAILABLE, graph.state.value.availability)
        assertEquals("STABLE: UNAVAILABLE", graph.state.value.status)
        graph.action("Teaching on this phone") { throw TeacherError(TeacherError.Reason.BACKGROUND) }
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("Stopped: BACKGROUND. Review setup and try again.", graph.state.value.status)
        graph.action("Working on this phone") { throw IllegalStateException("fixture detail") }
        runCurrent()
        graph.state.first { !it.busy }
        assertEquals("Stopped: IllegalStateException. Review setup and try again.", graph.state.value.status)
        graph.speech.close()
    }
}
