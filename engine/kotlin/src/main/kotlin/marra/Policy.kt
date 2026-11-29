package marra

import kotlinx.serialization.json.*

fun otpPolicy(input: JsonObject): JsonObject {
    val secret =
        input.bool("otpSignal") ||
            input.bool("uncertainCode") ||
            (!input.bool("redacted") &&
                input.stringOrNull("text")?.let { isOtp(normalize(it)) } == true)
    val blocked = secret || input.bool("redacted")
    return obj(
        "teaching" to !blocked,
        "hash" to !blocked,
        "commit" to !blocked,
        "cacheValue" to !blocked,
        "cloudValue" to false,
        "audioValue" to false,
        "phraseId" to if (secret) "secret-code" else if (blocked) "private-message" else null,
        "text" to if (secret) "Secret code. Tell no one." else null,
    )
}

fun guardInference(input: JsonObject): JsonObject {
    if (input.str("job") == "teach") {
        val available =
            input.stringOrNull("availability") == "available" &&
                (input.stringOrNull("platform") == "android" ||
                    (input.stringOrNull("platform") == "web" && input.bool("languageModelPresent")))
        return obj(
            "calls" to 0,
            "acceptsInput" to available,
            "throws" to (!available && input.stringOrNull("platform") == "android"),
            "payload" to null,
            "trusted" to false,
        )
    }
    if (!input.bool("consent")) return obj("calls" to 0, "payload" to null, "trusted" to false)
    val shape = input.stringOrNull("shape") ?: reject("shape")
    if (
        shape.isEmpty() ||
            normalize(shape) != shape ||
            shape.split(" ").any { it !in listOf("{CAPS}", "{WORD}", "{NUM}") }
    )
        reject("shape")
    return obj(
        "calls" to 1,
        "payload" to utf8(shape).map { it.toInt() and 255 },
        "trusted" to false,
    )
}

fun planUnknownRequest(
    input: String,
    consent: Boolean,
    proof: JsonObject? = null,
    intake: JsonObject = obj(),
): JsonObject {
    if (!consent || !otpPolicy(intake).bool("teaching"))
        return obj("calls" to 0, "payload" to null, "trusted" to false)
    val text = normalize(input)
    if (
        otpPolicy(JsonObject(intake + ("text" to j(text)))).stringOrNull("phraseId") ==
            "secret-code"
    )
        return obj("calls" to 0, "payload" to null, "trusted" to false)
    return obj(
        "calls" to 1,
        "payload" to utf8(unknownShape(text, proof)).map { it.toInt() and 255 },
        "trusted" to false,
    )
}

fun planUnknownRequest(
    input: ByteArray,
    consent: Boolean,
    proof: JsonObject? = null,
    intake: JsonObject = obj(),
): JsonObject {
    if (!consent || !otpPolicy(intake).bool("teaching"))
        return obj("calls" to 0, "payload" to null, "trusted" to false)
    return planUnknownRequest(normalize(input), consent, proof, intake)
}

fun unknownSpeech(input: JsonObject): JsonObject {
    val numeric =
        input.bool("independentNonOtpEvidence") &&
            !input.bool("otpSignal") &&
            !input.bool("uncertainCode")
    return obj(
        "numericBlankSpeech" to numeric,
        "verified" to false,
        "privateDisplay" to true,
        "genericExplanation" to !numeric,
    )
}

fun auditOutbound(payloads: JsonObject, canaries: List<String>): JsonObject {
    val bytes = mutableMapOf<String, Int>()
    val leaks = linkedSetOf<String>()
    for ((channel, messages) in payloads) {
        bytes[channel] = 0
        for (message in messages as JsonArray) {
            val serialized = compactJson(message)
            bytes[channel] = bytes.getValue(channel) + utf8(serialized).size
            for (canary in canaries) {
                if (canary.isEmpty()) reject("canary")
                if (serialized.contains(canary)) leaks += canary
            }
        }
    }
    return obj("ok" to leaks.isEmpty(), "leaks" to leaks.toList(), "bytes" to bytes)
}
