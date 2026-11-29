package xyz.marra.android

import android.app.Application
import android.content.Intent
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28], application = Application::class)
class SharedTextIntentTest {
    @Test fun sharedTextIsDeliveredOnlyOnce() {
        val intent = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "A bank alert")
        assertEquals("A bank alert", consumeSharedText(intent))
        assertNull(consumeSharedText(intent))
    }

    @Test fun rotationDoesNotRedeliverEvenWhenAndroidRestoresTheOriginalPayload() {
        val original = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "A bank alert")
        val recreatedIntent = Intent(original)
        assertEquals("A bank alert", consumeSharedText(original))
        assertNull(consumeSharedText(recreatedIntent, restored = true))
    }

    @Test fun aFreshShareCanDeliverTheSameTextAgain() {
        val first = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "A bank alert")
        val fresh = Intent(first)
        assertEquals("A bank alert", consumeSharedText(first))
        assertEquals("A bank alert", consumeSharedText(fresh))
        assertNull(consumeSharedText(fresh))
    }

    @Test fun nonTextAndNonShareIntentsCannotEnterTheReader() {
        for ((action, type) in listOf(Intent.ACTION_SEND to "image/png", Intent.ACTION_VIEW to "text/plain", Intent.ACTION_SEND_MULTIPLE to "text/plain")) {
            val intent = Intent(action).setType(type).putExtra(Intent.EXTRA_TEXT, "A bank alert")
            assertNull("action=$action type=$type", consumeSharedText(intent))
        }
    }

    @Test fun shareWithoutTextDoesNotDeliverAnAlert() {
        assertNull(consumeSharedText(Intent(Intent.ACTION_SEND).setType("text/plain")))
    }

    @Test fun historyLaunchDoesNotReplayTheOriginalShare() {
        val intent = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "A bank alert")
            .addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)
        assertNull(consumeSharedText(intent))
    }
}
