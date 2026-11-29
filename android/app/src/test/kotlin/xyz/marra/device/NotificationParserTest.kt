package xyz.marra.device

import android.app.Notification
import android.content.Context
import marra.*
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class NotificationParserTest {
    private val context: Context get() = RuntimeEnvironment.getApplication()
    private fun notification(text: String?, title: String = "PUBLICBANK"): Notification = Notification.Builder(context, "test")
        .setContentTitle(title).setContentText(text).build()

    @Test fun smsTitleIsNeverOriginatingAddress() {
        val alert = NotificationParser.parse(notification("Public bank debit 10"), "com.android.mms", 1000, setOf("com.android.mms"))!!
        assertEquals("unknown", identifySource(alert.source).str("status"))
        assertEquals("com.android.mms", alert.packageName)
        assertFalse(alert.source.toString().contains("PUBLICBANK"))
    }
    @Test fun moneyAppRetainsActualPackage() {
        val alert = NotificationParser.parse(notification("Public bank debit 10"), "com.public.bank", 1000, emptySet())!!
        assertEquals("app:com.public.bank", identifySource(alert.source).str("key"))
    }
    @Test fun otpFlagUsesEngineLexicon() {
        val alert = NotificationParser.parse(notification("Your code is 741852"), "com.android.mms", 1000, setOf("com.android.mms"))!!
        assertTrue(alert.flags.otp)
    }
    @Test fun isolatedDigitsAreUncertain() {
        assertTrue(NotificationParser.parse(notification("741852"), "com.android.mms", 1000, setOf("com.android.mms"))!!.flags.uncertainCode)
    }
    @Test fun hiddenTextRemainsRedactedAndIsNotRecoveredFromTitle() {
        val alert = NotificationParser.parse(notification(null, "741852"), "com.android.mms", 1000, setOf("com.android.mms"))!!
        assertTrue(alert.flags.redacted)
        assertEquals("", alert.text)
    }
    @Test fun summaryDoesNotReadTwice() {
        val summary = notification("Public bank debit 10").apply { flags = flags or Notification.FLAG_GROUP_SUMMARY }
        assertNull(NotificationParser.parse(summary, "com.public.bank", 1000, emptySet()))
    }
}
