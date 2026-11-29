package xyz.marra.android.data

import com.google.firebase.remoteconfig.FirebaseRemoteConfig
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.*
import marra.utf8
import marra.validateSender
import xyz.marra.android.BuildConfig

data class TeachingPolicy(val enabled: Boolean, val blockedSenderKeys: Set<String>) {
    fun allows(sourceKey: String?): Boolean = enabled && (sourceKey == null || sourceKey !in blockedSenderKeys)
}

fun parseTeachingPolicy(enabled: String, blockedKeys: String): TeachingPolicy {
    require(enabled in listOf("true", "false"))
    require(utf8(blockedKeys).size <= 262144)
    val values = Json.parseToJsonElement(blockedKeys) as? JsonArray ?: error("Invalid public sender policy")
    require(values.size <= 1024)
    val keys = values.map { value -> require(value is JsonPrimitive && value.isString); value.content.also(::validateSender) }
    require(keys.toSet().size == keys.size)
    return TeachingPolicy(enabled == "true", keys.toSet())
}

class RemoteTeachingPolicy(private val environment: FirebaseEnvironment) {
    suspend fun requireAllowed(sourceKey: String?): Boolean {
        if (sourceKey != null) {
            try { validateSender(sourceKey) } catch (_: IllegalArgumentException) { return false }
        }
        // Remote Config has no local emulator. No SDK instance or network is used for demo policy.
        if (BuildConfig.USE_EMULATORS) return TeachingPolicy(true, emptySet()).allows(sourceKey)
        if (!environment.configured) return false
        return withTimeoutOrNull(15_000) {
            try {
                val config = FirebaseRemoteConfig.getInstance(environment.app)
                config.setDefaultsAsync(mapOf("contributions_enabled" to false, "blocked_sender_keys" to "[]")).await()
                config.fetchAndActivate().await()
                val enabled = config.getValue("contributions_enabled")
                val blocked = config.getValue("blocked_sender_keys")
                if (enabled.source != FirebaseRemoteConfig.VALUE_SOURCE_REMOTE || blocked.source != FirebaseRemoteConfig.VALUE_SOURCE_REMOTE) false
                else parseTeachingPolicy(enabled.asString(), blocked.asString()).allows(sourceKey)
            } catch (_: Exception) {
                currentCoroutineContext().ensureActive()
                false
            }
        } ?: false
    }
}
