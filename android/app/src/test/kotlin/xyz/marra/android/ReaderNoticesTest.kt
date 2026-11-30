package xyz.marra.android

import android.app.Application
import android.app.Notification
import android.app.NotificationManager
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import marra.obj
import xyz.marra.device.ReaderResult
import xyz.marra.android.ui.displayMoney

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class ReaderNoticesTest {
    private val context get() = RuntimeEnvironment.getApplication()
    private val manager get() = context.getSystemService(NotificationManager::class.java)
    private val result = ReaderResult("matched", "debit", fields = obj("amount" to "1000", "currency" to "NGN", "balance" to "998877"))

    @Test fun defaultArrivalSlipIsPublicButContainsNoBalance() {
        ReaderNotices(context).show(result)
        val notice = shadowOf(manager).getNotification(1)
        assertEquals(Notification.VISIBILITY_PUBLIC, notice.visibility)
        assertFalse(notice.extras.toString().contains("998877"))
    }

    @Test fun onlyAfterUnlockAlsoHidesTheNotificationSlip() {
        ReaderNotices(context).show(result, showWhileLocked = false)
        assertEquals(Notification.VISIBILITY_SECRET, shadowOf(manager).getNotification(1).visibility)
    }

    @Test fun secretNotificationCannotExposeAProvidedCode() {
        ReaderNotices(context).show(ReaderResult("secret", fields = obj("reference" to "741852")))
        assertFalse(shadowOf(manager).getNotification(1).extras.toString().contains("741852"))
    }

    @Test fun quarantineRemovesThePreviousSlip() {
        val notices = ReaderNotices(context)
        notices.show(result)
        notices.clear()
        assertNull(shadowOf(manager).getNotification(1))
    }

    @Test fun amountUsesTheReadersLanguageIncludingFrenchDecimalComma() {
        val amount = ReaderResult("matched", "debit", fields = obj("amount" to "1050", "currency" to "NGN"))
        for (language in listOf("en", "ha", "sw", "hi", "fr")) {
            ReaderNotices(context).show(amount, language = language)
            val body = shadowOf(manager).getNotification(1).extras.getCharSequence(Notification.EXTRA_TEXT).toString()
            assertEquals(language, displayMoney("1050", "NGN", language), body)
            if (language == "fr") assertTrue(body, body.contains("10,5"))
        }
    }

    @Test fun localPairingTitleShowsTheHonestNumberPhrase() {
        val local = ReaderResult("matched", "debit", fields = obj("amount" to "1000", "currency" to "NGN"),
            sender = "A number your helper named Kopa Bank")
        ReaderNotices(context).show(local)
        val title = shadowOf(manager).getNotification(1).extras.getCharSequence(Notification.EXTRA_TITLE).toString()
        assertEquals("A number your helper named Kopa Bank", title)
    }

    @Test fun publicBindingTitleKeepsThePlainBankName() {
        val public = ReaderResult("matched", "debit", fields = obj("amount" to "1000", "currency" to "NGN"), sender = "Kopa Bank")
        ReaderNotices(context).show(public)
        val title = shadowOf(manager).getNotification(1).extras.getCharSequence(Notification.EXTRA_TITLE).toString()
        assertEquals("Kopa Bank", title)
    }
}
