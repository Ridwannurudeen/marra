package xyz.marra.device

import android.app.Application
import android.app.Notification
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.ResolveInfo
import android.net.Uri
import android.os.Process
import android.os.Looper
import android.service.notification.StatusBarNotification
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowTelephony.ShadowSms
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import android.content.Context
import android.provider.Telephony
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@Implements(Telephony.Sms::class)
class RecordingDefaultSms {
    companion object {
        val threads = CopyOnWriteArrayList<Thread>()
        @Volatile var started: CountDownLatch? = null
        @Volatile var release: CountDownLatch? = null
        @JvmStatic @Implementation fun getDefaultSmsPackage(context: Context): String {
            threads += Thread.currentThread()
            started?.countDown()
            release?.let { check(it.await(10, TimeUnit.SECONDS)) { "Test did not release the SMS lookup" } }
            return "com.default.sms"
        }
    }
}

class IntakeTestApplication : Application(), DeviceHost {
    val alerts = CopyOnWriteArrayList<DeviceAlert>()
    @Volatile var gaps = 0
    val packages = CopyOnWriteArrayList<String>()
    override val deviceIntake = object : DeviceIntake {
        override val notificationPackages = NotificationPackageCache()
        override fun onPackageObserved(packageName: String, intake: NotificationPackageCache.Intake?) { packages += packageName }
        override fun onAlert(alert: DeviceAlert, intake: NotificationPackageCache.Intake?) { alerts += alert }
        override fun onCoverageGap() { gaps++ }
    }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = IntakeTestApplication::class)
class NotificationServiceTest {
    private var nextBarrier = 0
    private fun awaitCondition(condition: () -> Boolean) {
        val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(30)
        while (!condition() && System.nanoTime() < deadline) {
            shadowOf(Looper.getMainLooper()).idle()
            Thread.sleep(1)
        }
        assertTrue("Asynchronous notification processing did not finish", condition())
    }

    private fun drain(app: IntakeTestApplication, service: MarraNotificationListener) {
        val barrierPackage = "com.test.barrier.p${nextBarrier++}"
        @Suppress("DEPRECATION")
        val barrier = StatusBarNotification(barrierPackage, barrierPackage, 1, null, 1000, 1000, 0,
            Notification().apply { extras = null }, Process.myUserHandle(), 1000)
        service.onNotificationPosted(barrier)
        awaitCondition { barrierPackage in app.packages }
    }

    @Test fun changingSmsDefaultWhileConnectedRejectsFormerDefaultAndAdmitsNewDefault() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        ShadowSms.setDefaultSmsPackage("com.old.sms")
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        awaitCondition { app.deviceIntake.notificationPackages.messaging == setOf("com.old.sms") }
        ShadowSms.setDefaultSmsPackage("com.new.sms")
        val notification = Notification.Builder(app, "test").setContentText("Public bank credit NGN10").build()
        for (source in listOf("com.old.sms", "com.new.sms")) {
            @Suppress("DEPRECATION")
            val sbn = StatusBarNotification(source, source, 1, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
            service.onNotificationPosted(sbn)
        }
        drain(app, service)
        assertEquals(listOf("com.new.sms"), app.alerts.map { it.packageName })
        assertEquals(kotlinx.serialization.json.JsonPrimitive("sms"), app.alerts.single().source["kind"])
    }

    @Test @Config(shadows = [RecordingDefaultSms::class])
    fun freshSmsLookupRunsOffMainAndPreservesAcceptedOrderThroughAnUnrelatedFlood() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        RecordingDefaultSms.threads.clear()
        RecordingDefaultSms.started = null
        RecordingDefaultSms.release = null
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        awaitCondition { app.deviceIntake.notificationPackages.messaging == setOf("com.default.sms") }
        val started = CountDownLatch(1)
        val release = CountDownLatch(1)
        RecordingDefaultSms.started = started
        RecordingDefaultSms.release = release
        try {
            repeat(100) { index ->
                val notification = Notification.Builder(app, "test").setContentText("Public bank credit NGN$index").build()
                @Suppress("DEPRECATION")
                val sbn = StatusBarNotification("com.default.sms", "com.default.sms", index, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
                service.onNotificationPosted(sbn)
                repeat(10) { flood ->
                    @Suppress("DEPRECATION")
                    val unrelated = StatusBarNotification("com.whatsapp", "com.whatsapp", index * 10 + flood, null, 1000, 1000, 0,
                        Notification().apply { extras = null }, Process.myUserHandle(), 1000)
                    service.onNotificationPosted(unrelated)
                }
            }
            awaitCondition { started.count == 0L }
            assertTrue("Text must wait for the fresh role lookup", app.alerts.isEmpty())
            release.countDown()
            drain(app, service)
            assertEquals((0 until 100).map { "Public bank credit NGN$it" }, app.alerts.map { it.text })
            assertTrue(app.alerts.all { it.packageName == "com.default.sms" })
            assertEquals(0, app.gaps)
            assertFalse(RecordingDefaultSms.threads.isEmpty())
            assertTrue(RecordingDefaultSms.threads.all { it !== Looper.getMainLooper().thread })
        } finally {
            release.countDown()
            RecordingDefaultSms.release = null
            RecordingDefaultSms.started = null
            service.onDestroy()
        }
    }

    @Test fun smstoResolverWithoutDefaultSmsRoleCannotFloodIntake() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val resolver = ResolveInfo().apply { activityInfo = ActivityInfo().apply { packageName = "com.whatsapp" } }
        @Suppress("DEPRECATION")
        shadowOf(app.packageManager).addResolveInfoForIntent(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")), resolver)
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        app.deviceIntake.notificationPackages.replaceMessaging(messagingPackages(app))
        val notification = Notification().apply { extras = null }
        repeat(1000) { index ->
            @Suppress("DEPRECATION")
            val sbn = StatusBarNotification("com.whatsapp", "com.whatsapp", index, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
            service.onNotificationPosted(sbn)
        }
        drain(app, service)
        assertTrue(app.alerts.isEmpty())
        assertEquals(0, app.gaps)
        app.deviceIntake.notificationPackages.replaceBoundSenders(setOf(marra.senderDigest("app:com.whatsapp")), emptySet())
        val boundNotification = Notification.Builder(app, "test").setContentText("Public bank credit NGN10").build()
        @Suppress("DEPRECATION")
        val bound = StatusBarNotification("com.whatsapp", "com.whatsapp", 1001, null, 1000, 1000, 0, boundNotification, Process.myUserHandle(), 1000)
        service.onNotificationPosted(bound)
        drain(app, service)
        assertEquals(kotlinx.serialization.json.JsonPrimitive("app"), app.alerts.single().source["kind"])
    }

    @Test fun onlyCurrentDefaultSmsPackageIsImplicitlyAdmitted() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val cache = app.deviceIntake.notificationPackages
        assertFalse(cache.accepts("com.android.mms"))
        ShadowSms.setDefaultSmsPackage("com.default.sms")
        cache.replaceMessaging(messagingPackages(app))
        assertEquals(setOf("com.default.sms"), cache.messaging)
        assertTrue(cache.accepts("com.default.sms"))
        assertFalse(cache.accepts("com.android.mms"))
        ShadowSms.setDefaultSmsPackage("com.new.sms")
        cache.replaceMessaging(messagingPackages(app))
        assertFalse(cache.accepts("com.default.sms"))
        assertTrue(cache.accepts("com.new.sms"))
    }

    @Test fun unrelatedFloodNeverEntersIntakeOrResetsCoverage() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        val notification = Notification.Builder(app, "test").setContentText("chatty unrelated update").build()
        repeat(1000) { index ->
            @Suppress("DEPRECATION")
            val sbn = StatusBarNotification("com.unrelated.chat", "com.unrelated.chat", index, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
            service.onNotificationPosted(sbn)
        }
        drain(app, service)
        assertTrue(app.alerts.isEmpty())
        assertEquals(1, app.packages.count { it == "com.unrelated.chat" })
        assertEquals(0, app.gaps)
    }

    @Test fun unrelatedNotificationIsRejectedBeforeExtrasAreRead() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        val notification = Notification().apply { extras = null }
        @Suppress("DEPRECATION")
        val sbn = StatusBarNotification("com.unrelated.chat", "com.unrelated.chat", 1, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
        service.onNotificationPosted(sbn)
        drain(app, service)
        assertTrue(app.alerts.isEmpty())
        assertEquals(0, app.gaps)
    }

    @Test fun aFreshIntakeCanObserveTheSamePackageAgainAfterADataClear() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        val cache = app.deviceIntake.notificationPackages
        @Suppress("DEPRECATION")
        val posted = StatusBarNotification("xyz.kopa.bank", "xyz.kopa.bank", 1, null, 1000, 1000, 0,
            Notification().apply { extras = null }, Process.myUserHandle(), 1000)
        service.onNotificationPosted(posted)
        drain(app, service)
        cache.suspendIntake()
        service.onNotificationPosted(posted)
        cache.resumeIntake()
        service.onNotificationPosted(posted)
        service.onNotificationPosted(posted)
        drain(app, service)
        assertEquals(2, app.packages.count { it == "xyz.kopa.bank" })
    }

    @Test fun boundAppReachesIntakeAndRemovalImmediatelyBlocksFurtherText() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        val cache = app.deviceIntake.notificationPackages
        cache.replaceBoundSenders(setOf(marra.senderDigest("app:com.public.bank")), emptySet())
        val notification = Notification.Builder(app, "test").setContentText("Public bank credit NGN10").build()
        @Suppress("DEPRECATION")
        val sbn = StatusBarNotification("com.public.bank", "com.public.bank", 1, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
        service.onNotificationPosted(sbn)
        drain(app, service)
        assertEquals(1, app.alerts.size)
        assertEquals("com.public.bank", app.alerts.single().packageName)
        cache.replaceBoundSenders(emptySet(), emptySet())
        notification.extras = null
        service.onNotificationPosted(sbn)
        drain(app, service)
        assertEquals(1, app.alerts.size)
        assertEquals(0, app.gaps)
    }

    @Test fun serviceHandsOffObservedPackageAndFlagsWithoutTitleTrust() {
        val app = RuntimeEnvironment.getApplication() as IntakeTestApplication
        ShadowSms.setDefaultSmsPackage("com.android.mms")
        val service = Robolectric.buildService(MarraNotificationListener::class.java).create().get()
        app.deviceIntake.notificationPackages.replaceMessaging(setOf("com.android.mms"))
        val notification = Notification.Builder(app, "test").setContentTitle("PUBLICBANK").setContentText("Your code is 741852").build()
        @Suppress("DEPRECATION")
        val sbn = StatusBarNotification("com.android.mms", "com.android.mms", 1, null, 1000, 1000, 0, notification, Process.myUserHandle(), 1000)
        service.onNotificationPosted(sbn)
        drain(app, service)
        assertEquals(1, app.alerts.size)
        assertEquals("com.android.mms", app.alerts.single().packageName)
        assertTrue(app.alerts.single().flags.otp)
        assertFalse(app.alerts.single().source.toString().contains("PUBLICBANK"))
        service.onListenerConnected()
        assertTrue(ListenerConnection.connected.value)
        val before = org.robolectric.shadows.ShadowNotificationListenerService.getRebindRequestCount()
        service.onListenerDisconnected()
        assertFalse(ListenerConnection.connected.value)
        assertEquals(before, org.robolectric.shadows.ShadowNotificationListenerService.getRebindRequestCount())
        assertEquals(2, app.gaps)
    }
}



