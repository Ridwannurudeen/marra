package xyz.marra.device

import java.util.concurrent.ConcurrentHashMap
import marra.EngineError
import marra.senderDigest

class NotificationPackageCache {
    class Intake internal constructor() {
        internal val observedPackages = ConcurrentHashMap.newKeySet<String>()
    }

    @Volatile var intake: Intake? = Intake()
        private set
    private class Bindings(val hashes: Set<String>, val enabled: Set<String>) {
        val decisions = ConcurrentHashMap<String, Boolean>()
    }

    @Volatile private var bindings = Bindings(emptySet(), emptySet())
    @Volatile var messaging: Set<String> = emptySet()
        private set

    fun replaceMessaging(packages: Set<String>) { messaging = packages.toSet() }

    fun suspendIntake() {
        intake = null
        replaceBoundSenders(emptySet(), emptySet())
    }

    fun resumeIntake() { intake = Intake() }

    fun replaceBoundSenders(senderHashes: Set<String>, enabledPackages: Set<String>) {
        bindings = Bindings(senderHashes.toSet(), enabledPackages.toSet())
    }

    fun accepts(packageName: String): Boolean {
        if (packageName in messaging) return true
        val current = bindings
        return current.decisions.computeIfAbsent(packageName) {
            it in current.enabled || try { senderDigest("app:$it") in current.hashes }
                catch (_: EngineError) { false }
        }
    }
}
