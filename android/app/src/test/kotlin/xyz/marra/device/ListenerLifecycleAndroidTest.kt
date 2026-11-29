package xyz.marra.device

import android.app.Application
import android.app.NotificationManager
import android.content.ComponentName
import android.content.pm.PackageManager
import android.os.Looper
import android.provider.Settings
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.shadows.ShadowApplicationPackageManager
import org.robolectric.shadows.ShadowNotificationListenerService
import java.time.Duration

@Implements(className = "android.app.ApplicationPackageManager", isInAndroidSdk = false)
class ThrowingDisablePackageManager : ShadowApplicationPackageManager() {
    @Implementation override fun setComponentEnabledSetting(component: ComponentName, state: Int, flags: Int) {
        super.setComponentEnabledSetting(component, state, flags)
        if (state == PackageManager.COMPONENT_ENABLED_STATE_DISABLED) throw IllegalStateException("Synthetic callback after disable")
    }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [26, 34], application = Application::class)
class ListenerLifecycleAndroidTest {
    private fun grantAccess() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        Settings.Secure.putString(context.contentResolver, "enabled_notification_listeners", component.flattenToString())
        if (android.os.Build.VERSION.SDK_INT >= 27) {
            shadowOf(context.getSystemService(NotificationManager::class.java)).setNotificationListenerAccessGranted(component, true)
        }
    }

    @Test fun unboundRebindFallsBackToComponentToggleAfterFiveSeconds() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onConnected()
        grantAccess()
        ListenerConnection.onDisconnected(context)
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5))
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_ENABLED, context.packageManager.getComponentEnabledSetting(component))
        ListenerConnection.onConnected()
    }

    @Test @Config(shadows = [ThrowingDisablePackageManager::class])
    fun fallbackReenablesComponentWhenDisableThrowsAfterTakingEffect() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onConnected()
        grantAccess()
        ListenerConnection.onDisconnected(context)
        assertThrows(IllegalStateException::class.java) {
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5))
        }
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_ENABLED, context.packageManager.getComponentEnabledSetting(component))
        ListenerConnection.onConnected()
    }

    @Test fun connectionBeforeTimerPreventsComponentReset() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onConnected()
        grantAccess()
        ListenerConnection.onDisconnected(context)
        ListenerConnection.onConnected()
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5))
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, context.packageManager.getComponentEnabledSetting(component))
    }

    @Test fun revokedAccessBeforeTimerPreventsComponentReset() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onConnected()
        grantAccess()
        ListenerConnection.onDisconnected(context)
        Settings.Secure.putString(context.contentResolver, "enabled_notification_listeners", "")
        if (android.os.Build.VERSION.SDK_INT >= 27) {
            shadowOf(context.getSystemService(NotificationManager::class.java)).setNotificationListenerAccessGranted(component, false)
        }
        shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(5))
        assertEquals(PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, context.packageManager.getComponentEnabledSetting(component))
        ListenerConnection.onConnected()
    }

    @Test fun systemDisconnectWithRevokedAccessDoesNotRequestRebind() {
        val context = RuntimeEnvironment.getApplication()
        ListenerConnection.onConnected()
        val before = ShadowNotificationListenerService.getRebindRequestCount()
        ListenerConnection.onDisconnected(context)
        assertFalse(ListenerConnection.connected.value)
        assertEquals(before, ShadowNotificationListenerService.getRebindRequestCount())
    }

    @Test fun startupUsesActualGrantedComponentAndRequestsPlatformRebind() {
        val context = RuntimeEnvironment.getApplication()
        val component = ComponentName(context, MarraNotificationListener::class.java)
        ListenerConnection.onDisconnected(context)
        val before = ShadowNotificationListenerService.getRebindRequestCount()
        ListenerConnection.requestIfNeeded(context)
        assertEquals(before, ShadowNotificationListenerService.getRebindRequestCount())
        Settings.Secure.putString(context.contentResolver, "enabled_notification_listeners", component.flattenToString())
        if (android.os.Build.VERSION.SDK_INT >= 27) {
            shadowOf(context.getSystemService(NotificationManager::class.java)).setNotificationListenerAccessGranted(component, true)
        }
        ListenerConnection.requestIfNeeded(context)
        assertEquals(before + 1, ShadowNotificationListenerService.getRebindRequestCount())
        ListenerConnection.onConnected()
        ListenerConnection.requestIfNeeded(context)
        assertEquals(before + 1, ShadowNotificationListenerService.getRebindRequestCount())
    }
}
