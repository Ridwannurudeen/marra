package xyz.marra.android

import android.speech.tts.TextToSpeech
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import java.io.File
import java.security.KeyStore
import java.security.Provider
import java.security.Security
import javax.crypto.KeyGenerator
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowTextToSpeech
import xyz.marra.device.EncryptedStateStore
import xyz.marra.device.ReaderPreferences

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = MarraApplication::class, qualifiers = "w320dp-h568dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class ClearLocalDataTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()
    private val graph get() = (compose.activity.application as MarraApplication).graph
    private val root get() = compose.activity.noBackupFilesDir
    private val alias = "marra-device-state-a"
    private lateinit var keys: KeyStore
    private lateinit var provider: Provider

    @Before fun seedLocalStorage() {
        compose.waitUntil(5_000) { graph.state.value.restored && !graph.state.value.busy }
        assertFalse(graph.state.value.restoreFailed)
        val backing = Security.getProvider("SunJCE").getService("KeyStore", "JCEKS").newInstance(null)
        provider = object : Provider("MarraClearFixture", 1.0, "In-memory test store") {
            init {
                putService(object : Service(this, "KeyStore", "AndroidKeyStore", backing.javaClass.name, emptyList(), emptyMap()) {
                    override fun newInstance(constructorParameter: Any?) = backing
                })
            }
        }
        assertTrue(Security.insertProviderAt(provider, 1) > 0)
        keys = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        for (name in listOf(alias, "other-fixture")) {
            keys.setKeyEntry(name, KeyGenerator.getInstance("AES").generateKey(), CharArray(0), null)
        }
        for (path in listOf("device-state/library", "device-state/preferences.bak", "device-state/balance.new",
            "device-state/pairings", "device-state/old/nested", "public-audio/en-fixture.wav",
            "public-audio/en-fixture.wav.new", "unrelated-fixture")) {
            File(root, path).apply { parentFile!!.mkdirs(); writeText("Kopa fixture") }
        }
    }

    @After fun removeTestProvider() { if (::provider.isInitialized) Security.removeProvider(provider.name) }

    private fun assertOnlyOwnedDataErased() {
        assertFalse(keys.containsAlias(alias))
        assertFalse(File(root, "device-state").exists())
        assertFalse(File(root, "public-audio").exists())
        assertTrue(keys.containsAlias("other-fixture"))
        assertEquals("Kopa fixture", File(root, "unrelated-fixture").readText())
    }

    @Test fun storeErasesItsAliasAndBothDirectoriesIncludingInterruptedWrites() {
        EncryptedStateStore(compose.activity).reset()
        assertOnlyOwnedDataErased()
    }

    @Test fun clearFromAnotherHostDisposesTheRetainedHelperAndPreservesTheOfflineVoiceWarning() {
        compose.runOnUiThread {
            val platform = ShadowTextToSpeech.getLastTextToSpeechInstance()
            shadowOf(platform).onInitListener.onInit(TextToSpeech.ERROR)
        }
        assertFalse(graph.state.value.voiceReady)
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        compose.onNodeWithText("Institution verified by helper").performScrollTo().performTextInput("Qelvorie")
        compose.runOnUiThread { graph.clearLocalData(true) }
        compose.waitUntil(5_000) { !graph.state.value.clearingLocalData }
        compose.onNodeWithText("No offline voice").assertIsDisplayed()
        compose.onNodeWithText("Setup").performClick()
        compose.onAllNodes(hasText("Qelvorie", substring = true)).assertCountEquals(0)
        assertOnlyOwnedDataErased()
    }

    @Test fun healthySetupConfirmsOnceAndReturnsToAFreshReader() {
        RuntimeEnvironment.setFontScale(2f)
        compose.activityRule.scenario.recreate()
        compose.runOnUiThread { graph.practice() }
        compose.onNodeWithText("Setup").performClick()
        val clear = compose.onNodeWithText("Clear local data")
        clear.performScrollTo().assertHeightIsAtLeast(48.dp).performClick()
        compose.onNodeWithText("Cancel").performClick()
        assertTrue(keys.containsAlias(alias))
        assertTrue(graph.state.value.practice)
        compose.onNodeWithText("Teach a new alert (needs a phone with Gemini Nano)").performScrollTo().performClick()
        compose.onNodeWithText("Institution verified by helper").performScrollTo().performTextInput("Vezqari")
        clear.performScrollTo().performClick()
        compose.onNodeWithText("Clear data").assertIsDisplayed().assertHeightIsAtLeast(48.dp).performClick()
        compose.waitUntil(5_000) { compose.onAllNodesWithText("Setup").fetchSemanticsNodes().isNotEmpty() }
        assertOnlyOwnedDataErased()
        assertEquals(ReaderPreferences(), graph.state.value.preferences)
        assertFalse(graph.state.value.restoreFailed)
        assertFalse(graph.state.value.practice)
        assertNull(graph.state.value.result)
        compose.onNodeWithText("Setup").performClick()
        compose.onAllNodes(hasText("Vezqari", substring = true)).assertCountEquals(0)
        EncryptedStateStore(compose.activity)
        xyz.marra.device.LocalSpeech(compose.activity).close()
        assertOnlyOwnedDataErased()
    }
}
