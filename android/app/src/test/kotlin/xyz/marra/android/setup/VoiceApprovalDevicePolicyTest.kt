package xyz.marra.android.setup

import androidx.activity.ComponentActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import xyz.marra.device.LocalSpeech

@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28])
class VoiceApprovalDevicePolicyTest {
    @Test fun oldAndroidRefusesWithoutStartingCloudRecognition() = runTest {
        Dispatchers.setMain(UnconfinedTestDispatcher(testScheduler))
        val controller = Robolectric.buildActivity(ComponentActivity::class.java).setup()
        val speech = LocalSpeech(controller.get())
        val errors = mutableListOf<String>()
        val approval = VoiceApproval(controller.get(), speech, errors::add)
        try {
            val result = approval.requestConsent("value-free-payload", "Say yes to send this shape.")
            assertFalse(result.approved)
            assertFalse(result.spokenPromptCompleted)
            assertEquals("value-free-payload", result.reviewedPayload)
            assertTrue(errors.single().contains("on-device speech recognizer"))
        } finally {
            approval.close()
            speech.close()
            controller.pause().stop().destroy()
            Dispatchers.resetMain()
        }
    }
}
