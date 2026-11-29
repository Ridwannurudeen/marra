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
class RestoreResetTest {
    @get:Rule val compose = createComposeRule()

    @Test fun failedRestoreRequiresExplicitConfirmationBeforeReset() {
        var resets = 0
        compose.setContent { MarraTheme { Column { RestoreReset(true, false) { resets++ } } } }
        compose.onNodeWithText("Reset this phone").assertIsDisplayed().performClick()
        compose.runOnIdle { assertEquals(0, resets) }
        compose.onNodeWithText("This erases the library, preferences, sender pairings and balance saved on this phone, then syncs the public library again.").assertIsDisplayed()
        compose.onNodeWithText("Erase and resync").performClick()
        compose.runOnIdle { assertEquals(1, resets) }
        compose.onNodeWithText("Erase and resync").assertDoesNotExist()
    }

    @Test fun cancelKeepsStateAndHealthyRestoreOffersNoReset() {
        val failed = mutableStateOf(true)
        var resets = 0
        compose.setContent { MarraTheme { Column { RestoreReset(failed.value, false) { resets++ } } } }
        compose.onNodeWithText("Reset this phone").performClick()
        compose.onNodeWithText("Cancel").performClick()
        compose.onNodeWithText("Erase and resync").assertDoesNotExist()
        compose.runOnIdle { assertEquals(0, resets); failed.value = false }
        compose.onNodeWithText("Reset this phone").assertDoesNotExist()
    }

    @Test fun busyStateDisablesBothOpeningAndConfirmingReset() {
        val busy = mutableStateOf(true)
        var resets = 0
        compose.setContent { MarraTheme { Column { RestoreReset(true, busy.value) { resets++ } } } }
        compose.onNodeWithText("Reset this phone").assertIsNotEnabled()
        compose.runOnIdle { busy.value = false }
        compose.onNodeWithText("Reset this phone").performClick()
        compose.runOnIdle { busy.value = true }
        compose.onNodeWithText("Erase and resync").assertIsNotEnabled()
        compose.onNodeWithText("Cancel").performClick()
        compose.runOnIdle { assertEquals(0, resets) }
    }
}
