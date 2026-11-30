package xyz.marra.android

import android.content.Intent
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.text.LinkAnnotation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = MarraApplication::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class PrivacyPolicyTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()

    @Test fun firstRunPolicyOpensLocallyAndProviderLinksNeedATap() {
        val activity = shadowOf(compose.activity)
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Privacy policy").performScrollTo().performClick()
        val policy = compose.onNodeWithText("Marra privacy policy", substring = true)
        policy.assertIsDisplayed()
        compose.onNodeWithText("Clearing data and withdrawing support").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Account deletion is handled separately", substring = true).performScrollTo().assertIsDisplayed()
        assertNull(activity.lastRequestedPermission)
        assertNull(activity.nextStartedActivity)

        val url = "https://firebase.google.com/support/privacy"
        compose.onNodeWithText("Firebase privacy and security", substring = true).performScrollTo()
            .performFirstLinkClick { (it.item as? LinkAnnotation.Url)?.url == url }
        val opened = activity.nextStartedActivity
        assertEquals(Intent.ACTION_VIEW, opened.action)
        assertEquals(url, opened.dataString)
        compose.onNodeWithText("Close").performClick()
        policy.assertDoesNotExist()
        compose.onNodeWithText("1. Let Marra speak and show alerts").assertExists()
        compose.onNodeWithText(if (BuildConfig.FLAVOR == "production") "Allow alerts and speech"
            else "Allow alerts, SMS and speech").assertExists()
        assertNull(activity.lastRequestedPermission)
        assertNull(activity.nextStartedActivity)
    }
}
