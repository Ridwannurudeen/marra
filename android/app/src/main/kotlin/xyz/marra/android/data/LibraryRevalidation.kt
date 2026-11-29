package xyz.marra.android.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import marra.array
import marra.exactKeys
import marra.identifySource
import marra.MONEY_PROFILES
import marra.obj
import marra.selectReading
import marra.str
import marra.strings
import marra.typingDigest
import marra.validateVerifiedNames
import java.time.Instant

class LibraryRevalidationRequired(
    val hashes: Set<String>,
    val documentPath: String,
    cause: Throwable? = null,
) : IllegalStateException("Server library evidence could not be revalidated; quarantine cached trust", cause)

internal class LibrarySyncAborted(message: String) : IllegalStateException(message)

internal class OutboundActionDeclined : IllegalStateException("Outbound action declined")
internal class OutboundAccountChanged : IllegalStateException("Account changed during outbound review")

fun recordLibraryRefresh(previous: JsonObject?, refreshed: JsonObject, checkedAt: String = refreshed.str("generatedAt")): JsonObject {
    Instant.parse(checkedAt)
    require(refreshed.str("version") == "MARRA-READER-A")
    if (previous == null) return refreshed
    val history = (previous["localQuarantine"] as? JsonArray)?.map { it.jsonObject }?.toMutableList() ?: mutableListOf()
    var approvals = ((refreshed["localPairingApprovals"] ?: previous["localPairingApprovals"]) as? JsonArray).orEmpty().map { it.jsonObject }
    val current = refreshed.array("templates").map { it.jsonObject }
    for (value in previous.array("templates")) {
        val template = value.jsonObject
        val hash = template.str("hash")
        val now = current.singleOrNull { it.str("hash") == hash }
        val currentDigests = now?.array("readings")?.map { it.jsonObject.str("digest") }?.toSet().orEmpty()
        val removed = template.array("readings").map { it.jsonObject.str("digest") }.filter { it !in currentDigests }
        if (now == null || removed.isNotEmpty()) {
            val older = history.singleOrNull { it.str("hash") == hash }
            val digests = (older?.strings("readingDigests").orEmpty() + removed).distinct().takeLast(50)
            history.removeAll { it.str("hash") == hash }
            history += obj("hash" to hash, "readingDigests" to digests, "checkedAt" to checkedAt)
            approvals = approvals.mapNotNull { approval ->
                if (approval.str("hash") != hash) approval
                else if (approval["checkedAt"] != older?.get("checkedAt") || approval.str("readingDigest") in removed) null
                else JsonObject(approval + obj("checkedAt" to checkedAt))
            }
        }
    }
    val retained = history.takeLast(256)
    approvals = approvals.filter { approval ->
        retained.any { it["hash"] == approval["hash"] && it["checkedAt"] == approval["checkedAt"] &&
            approval.str("readingDigest") in it.strings("readingDigests") }
    }
    return JsonObject(refreshed + obj("localQuarantine" to retained, "localPairingApprovals" to approvals))
}

fun filterLocalPairings(snapshot: JsonObject, pairings: JsonArray): JsonArray {
    require(snapshot.str("version") == "MARRA-READER-A")
    val templates = snapshot.array("templates").map { it.jsonObject }
    val suspended = if ("localSuspended" in snapshot) snapshot.strings("localSuspended").toSet() else emptySet()
    val bindings = snapshot.array("bindings").map { it.jsonObject }
    val quarantine = (snapshot["localQuarantine"] as? JsonArray).orEmpty().map { it.jsonObject }
    val approvals = (snapshot["localPairingApprovals"] as? JsonArray).orEmpty().map { it.jsonObject }
    return JsonArray(pairings.filter { value ->
        val pairing = value as? JsonObject ?: return@filter false
        val template = templates.singleOrNull { it["hash"] == pairing["hash"] }
            ?: return@filter false
        if (template.str("hash") in suspended) return@filter false
        try {
            require(exactKeys(pairing, listOf("originatingAddress", "hash", "plan", "currency", "verifiedNames", "tariffId")))
            val plan = pairing.obj("plan")
            require(bindings.any { it["hash"] == pairing["hash"] && it["plan"] == plan })
            val retired = quarantine.singleOrNull { it["hash"] == pairing["hash"] && plan.str("readingDigest") in it.strings("readingDigests") }
            require(retired == null || approvals.any { it["originatingAddress"] == pairing["originatingAddress"] && it["hash"] == pairing["hash"] &&
                it["readingDigest"] == plan["readingDigest"] && it["checkedAt"] == retired["checkedAt"] })
            require(identifySource(obj("kind" to "sms", "originProof" to "receiver", "originatingAddress" to pairing["originatingAddress"])).str("status") == "local")
            validateVerifiedNames(pairing.strings("verifiedNames"))
            val typing = template.obj("typing")
            require(MONEY_PROFILES.getValue(typing.str("moneyProfile")).currency == pairing.str("currency"))
            val context = JsonObject(template.obj("context") + obj("hash" to template["hash"], "typingDigest" to typingDigest(typing)))
            val reading = selectReading(plan, template.array("readings"), typing, context)
            require(pairing.str("tariffId") == "none" || pairing.str("tariffId") == reading.str("tariffId"))
            true
        } catch (_: IllegalArgumentException) {
            false
        }
    })
}
