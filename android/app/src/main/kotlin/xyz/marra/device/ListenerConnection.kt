package xyz.marra.device

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.service.notification.NotificationListenerService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

class ListenerConnectionState {
    private val mutable = MutableStateFlow(false)
    val connected: StateFlow<Boolean> = mutable

    private var nextAttempt = 0L
    private var pendingAttempt: Long? = null
    private var connectedOwner: Any? = null

    fun onConnected(owner: Any? = null) {
        connectedOwner = owner
        mutable.value = true
        pendingAttempt = null
    }
    fun onStopped(owner: Any? = null) {
        if (connectedOwner !== owner) return
        connectedOwner = null
        mutable.value = false
    }

    fun onDisconnected(accessGranted: Boolean, owner: Any? = null, requestRebind: (Long) -> Unit) {
        if (connectedOwner != null && connectedOwner !== owner) return
        connectedOwner = null
        mutable.value = false
        requestIfNeeded(accessGranted, requestRebind)
    }

    fun requestIfNeeded(accessGranted: Boolean, requestRebind: (Long) -> Unit) {
        if (accessGranted && !connected.value && pendingAttempt == null) {
            val attempt = ++nextAttempt
            pendingAttempt = attempt
            requestRebind(attempt)
        }
    }

    fun recoverIfNeeded(attempt: Long, accessGranted: Boolean, resetComponent: () -> Unit) {
        if (pendingAttempt != attempt) return
        pendingAttempt = null
        if (accessGranted && !connected.value) resetComponent()
    }
}

object ListenerConnection {
    private val state = ListenerConnectionState()
    val connected: StateFlow<Boolean> = state.connected

    fun onConnected(listener: MarraNotificationListener? = null) = state.onConnected(listener)
    fun onStopped(listener: MarraNotificationListener? = null) = state.onStopped(listener)

    fun onDisconnected(context: Context) = state.onDisconnected(accessGranted(context), context as? MarraNotificationListener) { attempt ->
        requestRebind(context, attempt)
    }

    fun accessGranted(context: Context): Boolean {
        val component = ComponentName(context, MarraNotificationListener::class.java)
        return if (Build.VERSION.SDK_INT >= 27) {
            context.getSystemService(NotificationManager::class.java).isNotificationListenerAccessGranted(component)
        } else {
            Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
                ?.split(':')?.any { ComponentName.unflattenFromString(it) == component } == true
        }
    }

    fun requestIfNeeded(context: Context) {
        state.requestIfNeeded(accessGranted(context)) { attempt -> requestRebind(context, attempt) }
    }

    private fun requestRebind(context: Context, attempt: Long) {
        val application = context.applicationContext
        val component = ComponentName(context, MarraNotificationListener::class.java)
        NotificationListenerService.requestRebind(component)
        Handler(Looper.getMainLooper()).postDelayed({
            state.recoverIfNeeded(attempt, accessGranted(application)) {
                val packages = application.packageManager
                try {
                    packages.setComponentEnabledSetting(component, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP)
                } finally {
                    packages.setComponentEnabledSetting(component, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
                }
            }
        }, 5_000L)
    }
}


