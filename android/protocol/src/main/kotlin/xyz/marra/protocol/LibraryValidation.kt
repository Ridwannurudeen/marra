package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import java.time.Instant
import java.math.BigDecimal

internal fun JsonObject.supportCount(key: String): Int {
    val value = getValue(key).jsonPrimitive
    require(!value.isString)
    return BigDecimal(value.content).intValueExact()
}

fun activeSenderPlans(parent: JsonObject): Map<String, JsonObject> {
    val wire = requireReady(parent)
    val count = parent.int("teacherCount")
    require(count in 2..1024)
    val support = parent.obj("senderSupport")
    val plans = parent.obj("senderPlans")
    require(support.size <= 32 && support.keys == plans.keys)
    for (key in support.keys) {
        require(key.length == 129 && key[64] == ':' && isHash(key.substring(0, 64)) && isHash(key.substring(65)))
        require(support.supportCount(key) in 1..count)
        val plan = plans.obj(key)
        require(exactKeys(plan, listOf("readingDigest", "typingDigest", "kind", "effect", "feeMode")))
        require(plan.str("readingDigest") == key.substring(65) && plan.str("typingDigest") == wire.str("digest"))
    }
    require(support.keys.sumOf { support.supportCount(it) } <= count)
    return support.keys.filter { support.supportCount(it) >= 2 }.groupBy { it.substring(0, 64) }
        .filterValues { it.size == 1 }.mapValues { (_, pairs) -> plans.obj(pairs.single()) }
}

/** Validates released bytes independently of a server's trust flags. */
fun verifyPublicTemplate(hash: String, parent: JsonObject): JsonObject? {
    requireHash(hash)
    if (!parent.bool("revealed")) return null
    val anchors = parent.strings("anchors")
    admit(anchors)
    require(serialize(anchors) == parent.str("canonical") && skeletonHash(anchors) == hash)
    val wire = parent["typing"] as? JsonObject ?: return null
    val base = baseTyping(wire)
    validateTyping(base, anchors.size - 1)
    require(typingCanonical(base) == wire.str("canonical") && typingDigest(base) == wire.str("digest"))
    assertSemanticEvidence(anchors, base.str("direction"))
    return base
}

fun checkConfirmed(record: JsonObject, hash: String, digest: String) {
    requireHash(hash); requireHash(digest)
    require(exactKeys(record, listOf("status", "digest", "proposerTag", "createdAt", "confirmation", "payload", "canonical")))
    require(record.str("status") == "confirmed" && record.str("digest") == digest && record.obj("payload").str("hash") == hash)
    requireHash(record.str("proposerTag"))
    requireTimestamp(record["createdAt"])
    val confirmation = record.obj("confirmation")
    val payload = record.obj("payload")
    require(exactKeys(confirmation, listOf("accountTag", "digest", "promptVersion", "modelKey", "modelVersion", "temperature", "confirmedAt")))
    requireHash(confirmation.str("accountTag"))
    require(confirmation.str("accountTag") != record.str("proposerTag") && confirmation.str("digest") == digest &&
        listOf("promptVersion", "modelKey", "modelVersion").all { confirmation[it] == payload[it] } && confirmation["temperature"] == JsonPrimitive(0) &&
        confirmation["confirmedAt"] != null && confirmation["confirmedAt"] != JsonNull)
    requireTimestamp(confirmation["confirmedAt"])
}

/** Call with server-fetched manifests; QR selections never carry trust evidence. */
fun verifyLibraryEntry(hash: String, parent: JsonObject, records: List<JsonObject>, context: JsonObject) {
    val wire = requireReady(parent)
    val typing = requireNotNull(verifyPublicTemplate(hash, parent))
    require(parent.obj("typeSupport").supportCount(wire.str("digest")) in 2..parent.int("teacherCount"))
    val support = parent.obj("senderSupport")
    val plans = parent.obj("senderPlans")
    require(support.isNotEmpty())
    activeSenderPlans(parent)
    require(records.map { it.str("digest") }.toSet().size == records.size)
    val expected = plans.values.map { it.jsonObject.str("readingDigest") }.toSet()
    require(records.map { it.str("digest") }.toSet() == expected)
    for (key in support.keys) {
        val plan = plans.obj(key)
        val record = records.single { it.str("digest") == plan.str("readingDigest") }
        checkConfirmed(record, hash, record.str("digest"))
        val payload = record.obj("payload")
        require(listOf("typingDigest", "kind", "effect", "feeMode").all { plan[it] == payload[it] })
        assertKindEvidence(parent.strings("anchors"), payload.str("kind"), typing)
        require(readingDigest(payload, typing, context) == record.str("digest") && readingCanonical(payload, typing, context) == record.str("canonical"))
    }
}

data class LibraryEntry(val hash: String, val parent: JsonObject, val records: List<JsonObject>, val context: JsonObject)

fun buildLibrarySnapshot(generatedAt: String, languages: List<String>, entries: List<LibraryEntry>, verifiedSenderNames: Map<String, List<String>>): JsonObject {
    Instant.parse(generatedAt)
    require(languages.size in 1..5 && "en" in languages && languages.toSet().size == languages.size && languages.all { it in SetupQr.languages })
    require(entries.size <= 100 && entries.map { it.hash }.toSet().size == entries.size)
    val namesBySenderHash = verifiedSenderNames.mapKeys { (key, _) -> senderDigest(key) }
    val templates = mutableListOf<JsonObject>()
    val bindings = mutableListOf<JsonObject>()
    val conflicts = mutableListOf<JsonObject>()
    for (entry in entries.sortedBy { it.hash }) {
        val (hash, parent, records, context) = entry
        verifyLibraryEntry(hash, parent, records, context)
        require(records.size in 1..50 && records.map { it.obj("payload").str("tariffId") }.toSet().size == 1)
        templates += obj("hash" to hash, "canonical" to parent["canonical"], "typing" to baseTyping(requireReady(parent)),
            "readings" to records.map { obj("status" to "confirmed", "digest" to it["digest"], "payload" to it["payload"]) }, "context" to context)
        val support = parent.obj("senderSupport")
        val active = activeSenderPlans(parent)
        val quorums = support.keys.filter { support.supportCount(it) >= 2 }.groupBy { it.substring(0, 64) }
        for ((senderHash, pairs) in quorums.toSortedMap()) {
            if (pairs.size > 1) {
                conflicts += obj("senderHash" to senderHash, "hash" to hash)
                continue
            }
            val names = namesBySenderHash[senderHash] ?: emptyList()
            if (names.isNotEmpty()) validateVerifiedNames(names)
            bindings += obj("senderHash" to senderHash, "verifiedNames" to names, "hash" to hash, "plan" to active.getValue(senderHash))
        }
    }
    require(bindings.size <= 400)
    require(conflicts.size <= 400)
    return obj("version" to "MARRA-READER-A", "generatedAt" to generatedAt, "languages" to languages, "templates" to templates,
        "bindings" to bindings, "bindingConflicts" to conflicts)
}
