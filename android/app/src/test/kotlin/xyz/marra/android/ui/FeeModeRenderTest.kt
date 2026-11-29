package xyz.marra.android.ui

import android.app.Application
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.junit4.createComposeRule
import marra.array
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
class FeeModeRenderTest {
    @get:Rule val compose = createComposeRule()

    private fun render(language: String, charged: String, treatment: String, replay: String) {
        val fee = obj("phrase" to "fee-mode-unconfirmed", "slot" to "fee", "value" to "100")
        val result = ReaderResult("duplicate", "debit", fields = obj("amount" to "1000", "fee" to "100", "currency" to "NGN"),
            events = array(emptyList<Any>()), replayEvents = array(listOf(fee)))
        compose.setContent { MarraTheme { ReaderScreen(result, language, false, false, true, {}, {}, {}) } }
        compose.onNodeWithText(charged).assertIsDisplayed()
        compose.onNodeWithText(displayMoney("100", "NGN", language)).assertIsDisplayed()
        compose.onNodeWithText(treatment).assertIsDisplayed()
        compose.onNodeWithContentDescription(replay).assertIsDisplayed()
        compose.onAllNodes(hasText("11.00", substring = true)).assertCountEquals(0)
    }

    @Test fun englishDisclosureIsVisibleOnPhone() {
        render("en", "A fee was charged.", "Whether it was added to the amount or included in it is not confirmed.", "Hear it again")
    }

    @Test
    @Config(qualifiers = "w320dp-h568dp-mdpi")
    fun frenchDisclosureIsVisibleOnSmallPhone() {
        render("fr", "Des frais ont été prélevés.", "Il n’est pas confirmé s’ils ont été ajoutés au montant ou inclus dans celui-ci.", "Réécouter")
    }
}
