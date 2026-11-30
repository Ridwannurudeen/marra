package xyz.marra.android

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import xyz.marra.protocol.SetupQr

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = MarraApplication::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class SetupNavigationTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()

    @Test fun oneTapOpensSetupWithPracticeImmediatelyVisible() {
        compose.onNodeWithText("Setup").assertIsDisplayed().assertHeightIsAtLeast(48.dp).performClick()
        compose.onNodeWithText("Set up this phone").assertIsDisplayed()
        compose.onNodeWithText("Try a practice alert").assertIsDisplayed().performClick()
        compose.onNodeWithText("Practice").assertIsDisplayed()
        val result = (compose.activity.application as MarraApplication).graph.state.value.result
        assertEquals("credit", result?.kind)
        assertEquals(0, result?.modelCalls)
    }

    @Test fun pasteRejectsInvalidCodesAndReturnsToReaderForAValidLinkWithoutCameraPermission() {
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Scan or paste a helper's code").performScrollTo().assertHeightIsAtLeast(48.dp).performClick()
        assertNull(shadowOf(compose.activity).lastRequestedPermission)
        val field = compose.onNode(hasSetTextAction() and hasText("Setup code or link"))
        val useCode = compose.onNodeWithText("Use setup code")
        useCode.assertIsNotEnabled()
        field.performTextInput("MARRA1-invalid")
        useCode.assertHeightIsAtLeast(48.dp).performClick()
        compose.onNodeWithText("Invalid setup code. Copy the full code or link and try again.").assertIsDisplayed()
        val code = SetupQr.encode(SetupQr.practice("en", "a".repeat(22)))
        field.performTextReplacement("https://example.invalid/reader#$code")
        useCode.performClick()
        compose.onNodeWithText("Setup").assertIsDisplayed()
        compose.onNodeWithText("Use setup code").assertDoesNotExist()
        assertNull(shadowOf(compose.activity).lastRequestedPermission)
    }
}
