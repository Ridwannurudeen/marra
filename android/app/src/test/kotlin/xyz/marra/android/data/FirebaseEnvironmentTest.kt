package xyz.marra.android.data

import android.app.Application
import com.google.firebase.FirebaseApp
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import xyz.marra.android.BuildConfig
import xyz.marra.ai.AiMode
import xyz.marra.ai.FirebaseNanoSdk
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.TeacherError

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class)
class FirebaseEnvironmentTest {
    @Test fun directHybridFactoryRefusesAnUnreviewedBuildForBothReleaseStages() {
        val app = FirebaseApp.initializeApp(RuntimeEnvironment.getApplication(), firebaseOptions(true), "unknown-b2-test")
        try {
            for (release in ModelRelease.entries) {
                val error = assertThrows(TeacherError::class.java) {
                    FirebaseNanoSdk(app).session(AiMode.PREFER_ON_DEVICE, release)
                }
                assertEquals(TeacherError.Reason.UNAVAILABLE, error.reason)
            }
        } finally {
            app.delete()
        }
    }

    @Test fun productionOptionsSupplyTheNumericProjectNumberRequiredByPlayIntegrity() {
        val options = firebaseOptions(false)
        val projectNumber = options.applicationId.split(':')[1]
        assertEquals(projectNumber, options.gcmSenderId)
        assertEquals(projectNumber.toLong(), options.gcmSenderId!!.toLong())
        assertEquals(BuildConfig.FIREBASE_PROJECT_ID, options.projectId)
        assertEquals(BuildConfig.FIREBASE_APP_ID, options.applicationId)
        assertTrue(options.apiKey == BuildConfig.FIREBASE_API_KEY)
    }

    @Test fun emulatorOptionsKeepTheDemoProjectWithoutAnAttestationProjectNumber() {
        val options = firebaseOptions(true)
        assertEquals("demo-marra-android", options.projectId)
        assertEquals("1:000000000000:android:0000000000000000", options.applicationId)
        assertEquals("demo-marra-android-placeholder", options.apiKey)
        assertNull(options.gcmSenderId)
    }
}
