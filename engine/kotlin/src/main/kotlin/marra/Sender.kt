package marra

import kotlinx.serialization.json.*

val MESSAGING_PACKAGES: List<String> =
    java.util.Collections.unmodifiableList(
        listOf(
            "com.google.android.apps.messaging",
            "com.android.mms",
            "com.samsung.android.messaging",
            "com.android.messaging",
            "com.google.android.dialer",
            "com.android.dialer",
            "com.samsung.android.dialer",
        )
    )

fun validateSender(key: String, osMessagingPackages: List<String> = emptyList()) {
    if (utf8(key).size > 144 || key.count { it in '0'..'9' } > 6) reject("sender")
    when {
        key.startsWith("app:") -> {
            val name = key.substring(4)
            val parts = name.split('.')
            if (
                name.length !in 3..128 ||
                    parts.size < 2 ||
                    parts.any { part ->
                        part.isEmpty() ||
                            part[0] !in 'a'..'z' ||
                            part.any { it !in "abcdefghijklmnopqrstuvwxyz0123456789_" }
                    } ||
                    name in MESSAGING_PACKAGES ||
                    name in osMessagingPackages
            )
                reject("sender")
        }
        key.startsWith("sms-id:") -> {
            val id = key.substring(7)
            if (
                id.length !in 2..16 ||
                    id.none { it in 'A'..'Z' } ||
                    id.any { it !in "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" }
            )
                reject("sender")
        }
        key.startsWith("sms-code:") -> {
            val code = key.substring(9)
            if (code.length !in 3..6 || code.any { it !in '0'..'9' }) reject("sender")
        }
        else -> reject("sender")
    }
}

fun identifySource(observation: JsonObject): JsonObject {
    if (observation.stringOrNull("kind") == "sms") {
        val origin = observation.stringOrNull("originatingAddress")
        if (
            observation.stringOrNull("originProof") !in listOf("receiver", "p4") ||
                origin.isNullOrEmpty()
        )
            return obj("status" to "unknown")
        val key = if (origin.all { it in '0'..'9' }) "sms-code:$origin" else "sms-id:$origin"
        try {
            validateSender(key)
            return obj("status" to "public", "key" to key)
        } catch (error: EngineError) {
            if (error.stage != "sender") throw error
        }
        val digits = origin.count { it in '0'..'9' }
        val phone =
            origin.withIndex().all { (index, scalar) ->
                scalar in "0123456789 -()" || index == 0 && scalar == '+'
            }
        return obj("status" to if (phone && digits in 7..15) "local" else "unknown")
    }
    if (observation.stringOrNull("kind") == "app" && observation.stringOrNull("package") != null) {
        val key = "app:${observation.str("package")}"
        try {
            validateSender(
                key,
                if (observation.containsKey("osMessagingPackages"))
                    observation.strings("osMessagingPackages")
                else emptyList(),
            )
            return obj("status" to "public", "key" to key)
        } catch (error: EngineError) {
            if (error.stage != "sender") throw error
        }
    }
    return obj("status" to "unknown")
}

fun validateVerifiedNames(names: List<String>) {
    if (names.size !in 1..4 || names.toSet().size != names.size) reject("sender-name")
    for (name in names) {
        if (
            utf8(name).size !in 1..128 ||
                nfc(name) != name ||
                name.startsWith(" ") ||
                name.endsWith(" ") ||
                name.contains("  ") ||
                scalarValues(name).any { it != 32 && category(it).first() !in "LM" }
        )
            reject("sender-name")
    }
}
