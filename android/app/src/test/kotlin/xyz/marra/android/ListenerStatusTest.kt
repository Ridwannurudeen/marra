package xyz.marra.android

import android.app.Application
import android.app.NotificationManager
import android.content.ComponentName
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import xyz.marra.android.ui.MarraTheme
import xyz.marra.ai.ModelRelease
import xyz.marra.device.DeviceStateStore
import xyz.marra.device.MarraNotificationListener

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class ListenerStatusTest {
    @get:Rule val compose = createComposeRule()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private lateinit var graph: AppGraph

    @Before fun setup() {
        val store = object : DeviceStateStore {
            private val values = mutableMapOf<String, String>()
            override fun read(name: String): String? = values[name]
            override fun write(name: String, value: String) { values[name] = value }
            override fun reset() { values.clear() }
        }
        graph = AppGraph(RuntimeEnvironment.getApplication(), store, scope = scope)
    }

    @After fun close() {
        scope.cancel()
        graph.speech.close()
    }

    @Test fun disconnectedListenerWithoutAccessOpensTheExistingSettingsAction() {
        var settings = 0
        var fixes = 0
        compose.setContent {
            MarraTheme {
                HelperScreen(AppState(), ModelRelease.STABLE, false, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = { settings++ }, onFixListener = { fixes++ },
                    onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("Off").assertIsDisplayed()
        compose.onNodeWithText("Open alert access").performScrollTo().assertHeightIsAtLeast(48.dp).performClick()
        compose.runOnIdle { assertEquals(1, settings); assertEquals(0, fixes) }
    }

    @Test fun disconnectedGrantedListenerUsesRepairAndReconnectKeepsOneSettingsButton() {
        val context = RuntimeEnvironment.getApplication()
        shadowOf(context.getSystemService(NotificationManager::class.java)).setNotificationListenerAccessGranted(
            ComponentName(context, MarraNotificationListener::class.java), true)
        val connected = mutableStateOf(false)
        var settings = 0
        var fixes = 0
        compose.setContent {
            MarraTheme {
                HelperScreen(AppState(), ModelRelease.STABLE, connected.value, onRelease = {}, onBack = {}, onPrivacy = {},
                    onQr = {}, onPermissions = {}, onNotificationAccess = { settings++ }, onFixListener = { fixes++ },
                    onSignIn = {}, graph = graph)
            }
        }
        compose.onNodeWithText("Off").assertIsDisplayed()
        compose.onNodeWithText("Open alert access").performScrollTo().performClick()
        compose.runOnIdle { assertEquals(1, fixes); assertEquals(0, settings) }
        compose.runOnIdle { connected.value = true }
        compose.onNodeWithText("On").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Off").assertDoesNotExist()
        compose.onAllNodesWithText("Open alert access").assertCountEquals(1)
        compose.onNodeWithText("Open alert access").performScrollTo().performClick()
        compose.runOnIdle { assertEquals(1, fixes); assertEquals(1, settings) }
    }
}
