package xyz.marra.android.ui

import android.app.Application
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import marra.obj
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import xyz.marra.device.ReaderResult

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class ReaderRenderTest {
    @get:Rule val compose = createComposeRule()

    private fun render(result: ReaderResult) {
        compose.setContent {
            MarraTheme { ReaderScreen(result, "en", true, false, true, {}, {}, {}) }
        }
        compose.onNodeWithContentDescription("Hear it again").assertIsDisplayed()
        compose.onAllNodes(hasText("999999", substring = true)).assertCountEquals(0)
    }

    @Test fun normalPhoneSlipKeepsBalanceOffScreen() {
        render(ReaderResult("matched", "credit", fields = obj("amount" to "840000", "currency" to "NGN",
            "counterparty" to "Cedar", "balance" to "999999"), sender = "Kite Bank"))
        compose.onNodeWithText("Money came in").assertIsDisplayed()
        compose.onNodeWithText("Kite Bank").assertIsDisplayed()
    }

    @Test fun secretPhoneSlipCannotExposeOriginalCode() {
        render(ReaderResult("secret", fields = obj("reference" to "741852")))
        compose.onNodeWithText("Secret code").assertIsDisplayed()
        compose.onAllNodes(hasText("741852", substring = true)).assertCountEquals(0)
    }

    @Test
    @Config(qualifiers = "w320dp-h568dp-mdpi")
    fun largeFrenchReaderUsesTheSelectedLanguageAndKeepsActionsReachable() {
        val language = mutableStateOf("en")
        compose.setContent {
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 2f)) {
                MarraTheme { ReaderScreen(null, language.value, false, true, true, {}, {}, {}) }
            }
        }
        compose.onNodeWithText("Setup").assertHasClickAction()
        compose.runOnIdle { language.value = "fr" }
        compose.onNodeWithText("Configuration").assertIsDisplayed().assertHeightIsAtLeast(48.dp)
        compose.onNodeWithText("Preuve").assertIsDisplayed().assertHasClickAction()
        compose.onNodeWithText("Prêt à écouter").assertExists()
        compose.onNodeWithText("Ready to listen").assertDoesNotExist()
        compose.onNodeWithContentDescription("Réécouter").assertIsDisplayed().assertWidthIsEqualTo(Counterfoil.replay)
    }

    @Test fun lockedReaderDisablesSetupAndProof() {
        compose.setContent { MarraTheme { ReaderScreen(null, "en", true, false, true, {}, {}, {}) } }
        compose.onNodeWithText("Setup").assertIsNotEnabled()
        compose.onNodeWithText("Proof").assertIsNotEnabled()
    }

    @Test fun failedIdleReplayShowsTheOfflineVoiceWarning() {
        compose.setContent { MarraTheme { ReaderScreen(null, "en", false, false, false, {}, {}, {}) } }
        compose.onNodeWithText("No offline voice").assertIsDisplayed()
        compose.onNodeWithContentDescription("Hear it again").assertIsDisplayed()
    }

    @Test fun overlappingFramesShowCautionWithoutNumericReading() {
        render(ReaderResult("overlap", "debit", fields = obj("amount" to "998877", "currency" to "NGN"),
            warnings = listOf("overlapping-frames")))
        compose.onNodeWithText("Check this alert").assertIsDisplayed()
        compose.onNodeWithText("More than one reading fits. Ask a helper.").assertIsDisplayed()
        compose.onAllNodes(hasText("9,988.77", substring = true)).assertCountEquals(0)
    }

    @Test fun senderConflictShowsCautionWithoutNumericReading() {
        render(ReaderResult("conflict", "debit", fields = obj("amount" to "998877", "currency" to "NGN"),
            warnings = listOf("sender-conflict")))
        compose.onNodeWithText("Readings disagree for this sender. Ask a helper.").assertIsDisplayed()
        compose.onAllNodes(hasText("9,988.77", substring = true)).assertCountEquals(0)
    }

    @Test fun suspendedReadingShowsItsStatusWithoutNumericReading() {
        render(ReaderResult("suspended", "debit", fields = obj("amount" to "998877", "currency" to "NGN"),
            warnings = listOf("template-suspended")))
        compose.onNodeWithText("Reading suspended").assertIsDisplayed()
        compose.onAllNodes(hasText("9,988.77", substring = true)).assertCountEquals(0)
    }

    @Test
    @Config(qualifiers = "w320dp-h568dp-mdpi")
    fun cautionSmallPhoneKeepsReplayVisible() {
        render(ReaderResult("matched", "debit", fields = obj("amount" to "125000000", "currency" to "NGN"),
            warnings = listOf("balance-mismatch"), sender = "Kite Bank"))
        compose.onNodeWithText("Check this alert").assertIsDisplayed()
    }

    @Test
    @Config(qualifiers = "w800dp-h1000dp-mdpi")
    fun tabletUsesTheSameSlip() {
        render(ReaderResult("matched", "credit", fields = obj("amount" to "840000", "currency" to "NGN"),
            sender = "Kite Bank"))
    }
}
