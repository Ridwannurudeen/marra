package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import java.net.URI

fun requireTimestamp(value: JsonElement?) {
    require(exactKeys(value, listOf("\$timestamp")))
    val timestamp = (value as JsonObject).obj("\$timestamp")
    require(exactKeys(timestamp, listOf("seconds", "nanoseconds")))
    val seconds = timestamp.long("seconds")
    require(seconds in -62135596800L..253402300799L && timestamp.int("nanoseconds") in 0..999999999)
}

fun modelContext(key: String, manifest: JsonObject): JsonObject {
    require(Regex("[A-Za-z0-9._-]{1,128}").matches(key))
    require(exactKeys(manifest, listOf("provider", "modelName", "modelVersion", "requestedTemperature", "temperatureZeroVerified", "enabled", "checkedAt", "gateDigest")))
    require(manifest.str("provider") == "google-ai" && Regex("[A-Za-z0-9./_-]{1,128}").matches(manifest.str("modelName")) && Regex("[A-Za-z0-9./_-]{1,128}").matches(manifest.str("modelVersion")))
    require(manifest["enabled"] == JsonPrimitive(true) && manifest["temperatureZeroVerified"] == JsonPrimitive(true) && manifest["requestedTemperature"] == JsonPrimitive(0))
    requireTimestamp(manifest["checkedAt"]); requireHash(manifest.str("gateDigest"))
    return obj("key" to key, "modelVersion" to manifest["modelVersion"], "enabled" to true, "requestedTemperature" to 0, "temperatureZeroVerified" to true)
}

fun tariffContext(id: String, manifest: JsonObject): JsonObject {
    require(Regex("[A-Za-z0-9_-]{1,64}").matches(id))
    require(exactKeys(manifest, listOf("pdfUrl", "institution", "senderKeys", "pdfSha256", "pageCount", "verifiedAt", "enabled")))
    val urlText = manifest.str("pdfUrl")
    val url = URI(urlText)
    require(url.scheme == "https" && !url.host.isNullOrEmpty() && url.userInfo == null && utf8(urlText).size <= 1024)
    require(utf8(manifest.str("institution")).size in 1..128 && manifest["enabled"] == JsonPrimitive(true))
    val keys = manifest.strings("senderKeys")
    require(keys.size <= 32 && manifest.int("pageCount") in 1..2000)
    keys.forEach(::validateSender)
    requireHash(manifest.str("pdfSha256")); requireTimestamp(manifest["verifiedAt"])
    return obj("id" to id, "enabled" to true, "pageCount" to manifest["pageCount"], "senderKeys" to keys)
}

fun validateContributionSettings(security: JsonObject, contracts: JsonObject): JsonObject {
    require(exactKeys(security, listOf("version", "writesEnabled")) && security.str("version") == "security-a" && security["writesEnabled"] == JsonPrimitive(true)) { "Contributions are frozen" }
    val fixed = obj("version" to "contracts-a", "canonicalVersion" to "MARRA-A", "unicodeVersion" to "UNICODE-FIFTEEN-ONE", "lexiconVersion" to "LEXICON-A",
        "typingVersion" to "TYPING-A", "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "libraryRevision" to "library-a", "us" to US, "rs" to RS)
    require(contracts.size == 14 && fixed.all { contracts[it.key] == it.value })
    require(contracts.strings("languages") == SetupQr.languages && Regex("[A-Za-z0-9._-]{1,128}").matches(contracts.str("modelKey")))
    val names = contracts.obj("verifiedSenderNames")
    require(names.size <= 32)
    require(contracts.obj("readingKinds").keys == setOf("credit", "debit", "failed", "fee", "loan_due", "reversal", "token"))
    for ((key, value) in names) {
        validateSender(key)
        validateVerifiedNames(value.jsonArray.map { require(it.jsonPrimitive.isString); it.jsonPrimitive.content })
    }
    return contracts
}
