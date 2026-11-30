package xyz.marra.android

import android.Manifest
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import java.util.Locale
import org.junit.Assert.*
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowTextToSpeech

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = MarraApplication::class, qualifiers = "w375dp-h812dp-mdpi")
@GraphicsMode(GraphicsMode.Mode.LEGACY)
class SetupRecoveryTest {
    @get:Rule val compose = createAndroidComposeRule<MainActivity>()
    private val graph get() = (compose.activity.application as MarraApplication).graph
    private val allowLabel get() = if (BuildConfig.FLAVOR == "production") "Allow alerts and speech" else "Allow alerts, SMS and speech"
    private val requiredPermissions get() = buildList {
        if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS)
        if (BuildConfig.FLAVOR != "production") add(Manifest.permission.RECEIVE_SMS)
    }.toTypedArray()

    @Before fun denyAlertPermissions() {
        compose.waitUntil(5_000) { compose.runOnIdle { graph.state.value.restored && !graph.state.value.busy } }
        compose.runOnUiThread {
            shadowOf(compose.activity.application).denyPermissions(*requiredPermissions)
            shadowOf(compose.activity.getSystemService(NotificationManager::class.java)).setNotificationsEnabled(false)
            for (permission in requiredPermissions) {
                shadowOf(compose.activity.packageManager).setShouldShowRequestPermissionRationale(permission, false)
            }
        }
    }

    @Test fun firstPermissionRequestNamesItsPermissionsAndNeverRequestsTheMicrophone() {
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Not yet").assertIsDisplayed()
        compose.onNodeWithText(allowLabel).assertHeightIsAtLeast(48.dp).performClick()
        val request = requireNotNull(shadowOf(compose.activity).lastRequestedPermission)
        assertEquals(requiredPermissions.toSet(), request.requestedPermissions.toSet())
        assertFalse(Manifest.permission.RECORD_AUDIO in request.requestedPermissions)
    }

    @Test fun permanentDenialOffersAppSettingsAndReturnReflectsTheActualGrant() {
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText(allowLabel).performClick()
        val request = requireNotNull(shadowOf(compose.activity).lastRequestedPermission)
        compose.runOnUiThread {
            compose.activity.onRequestPermissionsResult(request.requestCode, request.requestedPermissions,
                IntArray(request.requestedPermissions.size) { PackageManager.PERMISSION_DENIED })
        }
        compose.onNodeWithText(if (BuildConfig.FLAVOR == "production") "Turn on notifications in app settings."
            else "Turn on notifications and SMS in app settings.").assertIsDisplayed()
        compose.onNodeWithText("Open app settings").assertHeightIsAtLeast(48.dp).performClick()
        val settings = requireNotNull(shadowOf(compose.activity).nextStartedActivity)
        assertEquals(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, settings.action)
        assertEquals("package:${compose.activity.packageName}", settings.dataString)
        compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
        shadowOf(compose.activity.application).grantPermissions(*requiredPermissions)
        shadowOf(compose.activity.getSystemService(NotificationManager::class.java)).setNotificationsEnabled(true)
        compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED)
        compose.onNodeWithText("Allowed").assertIsDisplayed()
        compose.onNodeWithText("Not yet").assertDoesNotExist()
        compose.onNodeWithText("Open app settings").assertDoesNotExist()
    }

    @Test fun grantCallbackUpdatesAllowedWithoutLeavingSetup() {
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText(allowLabel).performClick()
        val request = requireNotNull(shadowOf(compose.activity).lastRequestedPermission)
        compose.runOnUiThread {
            shadowOf(compose.activity.application).grantPermissions(*requiredPermissions)
            shadowOf(compose.activity.getSystemService(NotificationManager::class.java)).setNotificationsEnabled(true)
            compose.activity.onRequestPermissionsResult(request.requestCode, request.requestedPermissions,
                IntArray(request.requestedPermissions.size) { PackageManager.PERMISSION_GRANTED })
        }
        compose.onNodeWithText("Allowed").assertIsDisplayed()
        compose.onNodeWithText("Not yet").assertDoesNotExist()
    }

    @Test fun disabledNotificationsWithRuntimeGrantsStillOfferSettings() {
        compose.runOnUiThread { shadowOf(compose.activity.application).grantPermissions(*requiredPermissions) }
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Not yet").assertIsDisplayed()
        compose.onNodeWithText("Open app settings").performClick()
        assertEquals(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
        assertNull(shadowOf(compose.activity).lastRequestedPermission)
    }

    @Test @Config(sdk = [26]) fun disabledNotificationsOnOlderAndroidStillOfferSettings() {
        compose.runOnUiThread { shadowOf(compose.activity.application).grantPermissions(*requiredPermissions) }
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Not yet").assertIsDisplayed()
        compose.onNodeWithText("Open app settings").performClick()
        assertEquals(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
        assertNull(shadowOf(compose.activity).lastRequestedPermission)
    }

    @Test fun missingVoiceOpensSpeechSettingsAndDetectsAnInstalledOfflineVoiceOnReturn() {
        val voiceAction = "com.android.settings.TTS_SETTINGS"
        val component = ComponentName("android", "android.test.SpeechSettings")
        shadowOf(compose.activity.packageManager).addActivityIfNotPresent(component)
        shadowOf(compose.activity.packageManager).addIntentFilterForActivity(component,
            IntentFilter(voiceAction).apply { addCategory(Intent.CATEGORY_DEFAULT) })
        compose.runOnUiThread {
            shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
            graph.practice()
        }
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Voice: Missing").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Marra needs an offline English voice to speak.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Open voice settings").performScrollTo().assertHeightIsAtLeast(48.dp).performClick()
        assertEquals(voiceAction, requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
        compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED)
        ShadowTextToSpeech.addVoice(Voice("offline-en", Locale.ENGLISH, Voice.QUALITY_NORMAL,
            Voice.LATENCY_NORMAL, false, emptySet()))
        compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED)
        compose.onNodeWithText("Voice: Ready").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Open voice settings").assertDoesNotExist()
        assertTrue(graph.state.value.voiceReady)
    }

    @Test fun missingSpeechSettingsFallsBackToVoiceDataInstallation() {
        val component = ComponentName("android", "android.test.InstallVoice")
        shadowOf(compose.activity.packageManager).addActivityIfNotPresent(component)
        shadowOf(compose.activity.packageManager).addIntentFilterForActivity(component,
            IntentFilter(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA).apply { addCategory(Intent.CATEGORY_DEFAULT) })
        compose.runOnUiThread {
            shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
            graph.practice()
        }
        compose.onNodeWithText("Setup").performClick()
        shadowOf(compose.activity.application).checkActivities(true)
        compose.onNodeWithText("Open voice settings").performScrollTo().performClick()
        assertEquals(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA,
            requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
    }

    @Test fun missingSpeechAndInstallationActivitiesStillOpenSystemSettings() {
        val component = ComponentName("android", "android.test.GeneralSettings")
        shadowOf(compose.activity.packageManager).addActivityIfNotPresent(component)
        shadowOf(compose.activity.packageManager).addIntentFilterForActivity(component,
            IntentFilter(Settings.ACTION_SETTINGS).apply { addCategory(Intent.CATEGORY_DEFAULT) })
        compose.runOnUiThread {
            shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
            graph.practice()
        }
        compose.onNodeWithText("Setup").performClick()
        shadowOf(compose.activity.application).checkActivities(true)
        compose.onNodeWithText("Open voice settings").performScrollTo().performClick()
        assertEquals(Settings.ACTION_SETTINGS, requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
    }

    @Test fun missingAllSettingsActivitiesShowsManualVoiceInstructions() {
        compose.runOnUiThread {
            shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
            graph.practice()
        }
        compose.onNodeWithText("Setup").performClick()
        shadowOf(compose.activity.application).checkActivities(true)
        compose.onNodeWithText("Open voice settings").performScrollTo().performClick()
        compose.onNodeWithText("Open Android Settings, then Text-to-speech.").performScrollTo().assertIsDisplayed()
        assertEquals("Open Android Settings, then Text-to-speech.", graph.state.value.status)
        assertNull(shadowOf(compose.activity).nextStartedActivity)
    }

    @Test fun hiddenButLaunchableSpeechSettingsAreOpenedWithoutAResolverGate() {
        val voiceAction = "com.android.settings.TTS_SETTINGS"
        assertNull(Intent(voiceAction).resolveActivity(compose.activity.packageManager))
        shadowOf(compose.activity.application).checkActivities(false)
        compose.runOnUiThread {
            shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance()).onInitListener.onInit(TextToSpeech.SUCCESS)
            graph.practice()
        }
        compose.onNodeWithText("Setup").performClick()
        compose.onNodeWithText("Open voice settings").performScrollTo().performClick()
        assertEquals(voiceAction, requireNotNull(shadowOf(compose.activity).nextStartedActivity).action)
    }
}
