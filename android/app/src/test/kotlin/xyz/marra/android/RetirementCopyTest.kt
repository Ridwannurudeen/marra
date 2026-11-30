package xyz.marra.android

import android.app.Application
import android.content.res.Configuration
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.*
import org.junit.Assert.*
import org.junit.After
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import xyz.marra.device.ENGLISH_PHRASES
import xyz.marra.device.DeviceStateStore
import xyz.marra.device.ReviewedClip
import marra.sha256
import xyz.marra.protocol.AdminRetirementRequired
import xyz.marra.protocol.RetiredTemplateRequired
import xyz.marra.protocol.SetupQr
import java.util.Locale

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class RetirementCopyTest {
    private val dispatcher = StandardTestDispatcher()

    @Before fun before() { Dispatchers.setMain(dispatcher) }
    @After fun after() { Dispatchers.resetMain() }

    @Test fun retirementMessagesExistInEveryShippedLanguageWithoutEnglishFallback() {
        val context = RuntimeEnvironment.getApplication()
        for (key in listOf("retired_template", "admin_retirement_warning", "library_refresh_incomplete")) {
            val id = context.resources.getIdentifier(key, "string", context.packageName)
            assertTrue("Missing resource $key", id != 0)
            val values = SetupQr.languages.map { language ->
                val configuration = Configuration(context.resources.configuration).apply { setLocale(Locale.forLanguageTag(language)) }
                context.createConfigurationContext(configuration).getString(id).also { assertTrue(it.isNotBlank()) }
            }
            assertEquals("Every shipped language needs its own $key copy", SetupQr.languages.size, values.toSet().size)
        }
    }

    @Test fun retiredAndAdminFailuresShowTheSelectedLanguageWarning() = runTest(dispatcher) {
        val context = RuntimeEnvironment.getApplication()
        val store = object : DeviceStateStore {
            private val values = mutableMapOf<String, String>()
            override fun read(name: String) = values[name]
            override fun write(name: String, value: String) { values[name] = value }
            override fun reset() { values.clear() }
        }
        val graph = AppGraph(context, store, scope = backgroundScope)
        runCurrent()
        graph.state.first { it.restored && !it.busy }
        val pcm = byteArrayOf(0, 0)
        for (id in ENGLISH_PHRASES.keys) {
            graph.speech.cacheReviewedClip(ReviewedClip("fr", id, pcm, sha256(pcm)))
        }
        graph.setPreferences(true, "fr")
        runCurrent()
        graph.state.first { !it.busy }
        val configuration = Configuration(context.resources.configuration).apply { setLocale(Locale.FRENCH) }
        val french = context.createConfigurationContext(configuration)
        for ((key, error) in listOf("retired_template" to RetiredTemplateRequired(), "admin_retirement_warning" to AdminRetirementRequired())) {
            graph.action("Reviewing contribution") { throw error }
            runCurrent()
            graph.state.first { !it.busy }
            val id = context.resources.getIdentifier(key, "string", context.packageName)
            assertTrue("Missing resource $key", id != 0)
            assertEquals(french.getString(id), graph.state.value.status)
            assertNull(graph.state.value.review)
        }
    }
}
