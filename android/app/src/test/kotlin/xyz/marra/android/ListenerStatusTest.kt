package xyz.marra.android

import android.app.Application
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import xyz.marra.android.ui.MarraTheme

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class ListenerStatusTest {
    @get:Rule val compose = createComposeRule()

    @Test fun disconnectedListenerShowsStatusAndInvokesTheFixAction() {
        var fixes = 0
        compose.setContent { MarraTheme { Column { ListenerStatus(false) { fixes++ } } } }
        compose.onNodeWithText("Listener not connected").assertIsDisplayed()
        compose.onNodeWithText("Fix listener connection").assertIsDisplayed().performClick()
        compose.runOnIdle { assertEquals(1, fixes) }
    }

    @Test fun connectedListenerShowsStatusWithoutAnUnneededFixAction() {
        var fixes = 0
        compose.setContent { MarraTheme { Column { ListenerStatus(true) { fixes++ } } } }
        compose.onNodeWithText("Listener connected").assertIsDisplayed()
        compose.onAllNodes(hasText("Fix listener connection")).assertCountEquals(0)
        compose.runOnIdle { assertEquals(0, fixes) }
    }

    @Test fun reconnectingUpdatesStatusAndRemovesTheFixAction() {
        val connected = mutableStateOf(false)
        var fixes = 0
        compose.setContent { MarraTheme { Column { ListenerStatus(connected.value) { fixes++ } } } }
        compose.onNodeWithText("Listener not connected").assertIsDisplayed()
        compose.onNodeWithText("Fix listener connection").performClick()
        compose.runOnIdle { connected.value = true }
        compose.onNodeWithText("Listener connected").assertIsDisplayed()
        compose.onAllNodes(hasText("Listener not connected")).assertCountEquals(0)
        compose.onAllNodes(hasText("Fix listener connection")).assertCountEquals(0)
        compose.runOnIdle { assertEquals(1, fixes) }
    }
}
