package xyz.marra.android

import android.app.Activity
import android.os.Build
import android.view.WindowManager
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [26, 27], application = android.app.Application::class)
class LockScreenVisibilityTest {
    @Test fun lockScreenPermissionCanBeRevokedWithoutClearingUnrelatedWindowFlags() {
        val controller = Robolectric.buildActivity(Activity::class.java).create()
        val activity = controller.get()
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        activity.setReaderShowWhenLocked(true)
        if (Build.VERSION.SDK_INT == 26) {
            assertNotEquals(0, activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
        } else assertTrue(Shadows.shadowOf(activity).showWhenLocked)
        activity.setReaderShowWhenLocked(false)
        assertEquals(0, activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED)
        if (Build.VERSION.SDK_INT >= 27) assertFalse(Shadows.shadowOf(activity).showWhenLocked)
        assertNotEquals(0, activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        controller.destroy()
    }
}
