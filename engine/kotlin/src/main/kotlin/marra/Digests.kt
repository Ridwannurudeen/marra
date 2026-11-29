package marra

import java.security.MessageDigest
import kotlinx.serialization.json.*

fun isHash(value: String?): Boolean =
    value != null && value.length == 64 && value.all { it in "0123456789ABCDEF" }

fun isHash(value: JsonElement?): Boolean =
    value is JsonPrimitive && value.isString && isHash(value.content)

fun sha256(input: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(input).joinToString("") {
        "%02X".format(it.toInt() and 255)
    }

fun sha256(input: String): String = sha256(utf8(input))

fun skeletonHash(anchors: List<String>): String = sha256(serialize(anchors))

fun typingCanonical(plan: JsonObject): String {
    validateTyping(plan)
    return "TYPING-A${US}${plan.str("direction")}${US}${plan.str("moneyProfile")}${RS}${plan.strings("slots").joinToString(US)}"
}

fun typingDigest(plan: JsonObject): String = sha256(typingCanonical(plan))

fun readingCanonical(reading: JsonObject, plan: JsonObject, context: JsonObject? = null): String {
    validateReading(reading, plan, context)
    val prefix =
        listOf(
                reading.str("version"),
                reading.str("hash"),
                reading.str("typingDigest"),
                reading.str("promptVersion"),
                reading.str("phrasebookVersion"),
                reading.str("modelKey"),
                reading.str("modelVersion"),
                "ZERO",
                reading.str("kind"),
                reading.str("effect"),
                reading.str("feeMode"),
                reading.str("tariffId"),
                reading
                    .getValue("tariffPage")
                    .jsonPrimitive
                    .content
                    .toBigDecimal()
                    .stripTrailingZeros()
                    .toPlainString(),
            )
            .joinToString(US)
    return prefix +
        RS +
        reading.array("steps").joinToString(US) {
            val step = it.jsonObject
            "${step.str("phrase")}=${step.str("slot")}"
        }
}

fun readingDigest(reading: JsonObject, plan: JsonObject, context: JsonObject? = null): String {
    if (typingDigest(plan) != reading.stringOrNull("typingDigest")) reject("reading")
    val canonical = readingCanonical(reading, plan, context)
    if (utf8(canonical).size > 2048) reject("reading")
    return sha256(canonical)
}

private fun validateUid(uid: String) {
    if (uid.isEmpty() || uid.contains(US) || uid.contains(RS)) reject("identity")
    utf8(uid)
}

fun accountTag(hash: String, uid: String): String {
    if (!isHash(hash)) reject("identity")
    validateUid(uid)
    return sha256("MARRA-READING-A${RS}${hash}${RS}${uid}")
}

fun senderDigest(key: String): String {
    validateSender(key)
    return sha256("MARRA-SENDER-A${RS}${key}")
}

fun behaviourDigest(senderHash: String, candidateHash: String, uid: String): String {
    if (!isHash(senderHash) || !isHash(candidateHash)) reject("identity")
    validateUid(uid)
    return sha256("MARRA-BEHAVIOUR-A${RS}${senderHash}${RS}${candidateHash}${RS}${uid}")
}
