package xyz.marra.device

import android.app.Notification
import android.content.Context
import android.provider.Telephony
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.*
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonObject
import marra.isOtp
import marra.normalize
import marra.obj

data class IntakeFlags(val otp: Boolean = false, val uncertainCode: Boolean = false, val redacted: Boolean = false) {
    fun json(): JsonObject = obj("otpSignal" to otp, "uncertainCode" to uncertainCode, "redacted" to redacted)
}

fun classifyIntake(text: String, redacted: Boolean = text.isBlank()): IntakeFlags {
    if (redacted) return IntakeFlags(redacted = true)
    val normalized = normalize(text)
    val otp = isOtp(normalized)
    // This is a conservative intake signal, never a source of structural tokenization.
    val uncertain = !otp && Regex("(?<![0-9])[0-9]{4,8}(?![0-9])").containsMatchIn(normalized) &&
        marra.detectDiscriminators(normalized)["roles"]?.toString() == "[]"
    return IntakeFlags(otp, uncertain, false)
}

data class DeviceAlert(
    val text: String,
    val packageName: String,
    val source: JsonObject,
    val receivedAt: Long,
    val flags: IntakeFlags = IntakeFlags(),
)

interface DeviceIntake {
    val notificationPackages: NotificationPackageCache
    fun onPackageObserved(packageName: String, intake: NotificationPackageCache.Intake? = notificationPackages.intake)
    fun onAlert(alert: DeviceAlert, intake: NotificationPackageCache.Intake? = notificationPackages.intake)
    fun onCoverageGap()
}

interface DeviceHost {
    val deviceIntake: DeviceIntake
}

object NotificationParser {
    fun parse(
        notification: Notification,
        packageName: String,
        receivedAt: Long,
        messagingPackages: Set<String>,
    ): DeviceAlert? {
        if (notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
        val extras = notification.extras
        val body = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
            ?: extras.getCharSequence(Notification.EXTRA_TEXT)
        val redacted = body.isNullOrBlank()
        val text = body?.toString().orEmpty()
        // Titles and MessagingStyle display names are never originating-address evidence.
        val sms = packageName in messagingPackages
        val source = if (sms) obj("kind" to "sms") else obj(
            "kind" to "app", "package" to packageName, "osMessagingPackages" to messagingPackages.toList(),
        )
        return DeviceAlert(text, packageName, source, receivedAt, classifyIntake(text, redacted))
    }
}

class MarraNotificationListener : NotificationListenerService() {
    private val intake: DeviceIntake? get() = (application as? DeviceHost)?.deviceIntake
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val admission = Mutex()

    override fun onCreate() {
        super.onCreate()
        refreshMessagingPackages()
    }

    private fun refreshMessagingPackages() {
        scope.launch(start = CoroutineStart.UNDISPATCHED) {
            admission.withLock {
                withContext(Dispatchers.IO) {
                    intake?.notificationPackages?.replaceMessaging(messagingPackages(this@MarraNotificationListener))
                }
            }
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName == packageName) return
        val target = intake ?: return
        val session = target.notificationPackages.intake ?: return
        val receivedAt = System.currentTimeMillis()
        // Enter the fair lock before dispatching so callbacks retain their arrival order.
        scope.launch(start = CoroutineStart.UNDISPATCHED) {
            admission.withLock {
                withContext(Dispatchers.IO) {
                    val messaging = messagingPackages(this@MarraNotificationListener)
                    if (target.notificationPackages.intake !== session) return@withContext
                    target.notificationPackages.replaceMessaging(messaging)
                    if (session.observedPackages.add(sbn.packageName)) target.onPackageObserved(sbn.packageName, session)
                    // A role change while connected must not admit the former default or lose the new one.
                    if (!target.notificationPackages.accepts(sbn.packageName)) return@withContext
                    try {
                        NotificationParser.parse(sbn.notification, sbn.packageName, receivedAt, messaging)
                            ?.let { target.onAlert(it, session) }
                    } catch (_: marra.EngineError) {
                        target.onCoverageGap()
                    }
                }
            }
        }
    }

    override fun onListenerDisconnected() {
        intake?.onCoverageGap()
        ListenerConnection.onDisconnected(this)
    }

    override fun onListenerConnected() {
        ListenerConnection.onConnected(this)
        refreshMessagingPackages()
        // Rebinding never proves the listener saw every alert during the gap.
        intake?.onCoverageGap()
    }

    override fun onDestroy() {
        scope.cancel()
        ListenerConnection.onStopped(this)
        super.onDestroy()
    }
}

fun messagingPackages(context: Context): Set<String> = buildSet {
    Telephony.Sms.getDefaultSmsPackage(context)?.let(::add)
}



