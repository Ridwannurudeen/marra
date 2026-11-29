package xyz.marra.android.data

import kotlinx.serialization.json.*
import marra.*
import xyz.marra.protocol.*

data class ReadingTarget(val hash: String, val parent: JsonObject, val modelManifest: JsonObject, val member: String, val blind: JsonObject?,
    val hasOwnProposal: Boolean = false)
data class ReadingPage(val items: List<Pair<String, JsonObject>>, val cursor: String?)
internal class ActiveReadingTeacherRequired : IllegalArgumentException("Active teacher required")

interface ReadingProtocol {
    suspend fun loadReadingTarget(hash: String, approve: ApproveOutbound): ReadingTarget
    suspend fun listProposalTags(hash: String, cursor: String?, approve: ApproveOutbound): ReadingPage
    suspend fun listConfirmedReadings(hash: String, cursor: String?, approve: ApproveOutbound): ReadingPage
    suspend fun getConfirmedReading(hash: String, digest: String, approve: ApproveOutbound): JsonObject
    suspend fun proposeReading(hash: String, reading: JsonObject, approve: ApproveOutbound): List<Operation>
    suspend fun blindReading(hash: String, reading: JsonObject, approve: ApproveOutbound): List<Operation>
    suspend fun revealReading(hash: String, proposerTag: String, reading: JsonObject, approve: ApproveOutbound): List<Operation>
    suspend fun castSenderVote(hash: String, key: String, plan: JsonObject, approve: ApproveOutbound): List<Operation>
    suspend fun readingMember(): String
}

internal suspend fun loadOwnReadingProposal(hash: String, member: String, records: Map<String, JsonObject?>,
    read: suspend (String) -> JsonObject?): Map<String, JsonObject?> {
    if (records[teacherPath(hash, member)]?.get("withdrawn") != JsonPrimitive(false)) throw ActiveReadingTeacherRequired()
    val path = records["usage/$member"]?.let { "readings/$hash/proposals/${saltedAccountTag(hash, member, storedTagSalt(it))}" }
        ?: return records
    return records + (path to read(path))
}

fun validateReadingTarget(target: ReadingTarget): JsonObject {
    requireHash(target.hash); requireHash(target.member)
    val wire = requireReady(target.parent)
    val typing = requireNotNull(verifyPublicTemplate(target.hash, target.parent))
    val count = target.parent.int("teacherCount")
    require(count in 2..1024 && target.parent.obj("typeSupport").getValue(wire.str("digest")).jsonPrimitive.content.toBigDecimal() <= count.toBigDecimal())
    modelContext("gemini-nano-stable-a", target.modelManifest)
    target.blind?.let { blind ->
        require(exactKeys(blind, listOf("digest", "accountTag", "createdAt")))
        requireHash(blind.str("digest")); requireHash(blind.str("accountTag")); requireTimestamp(blind["createdAt"])
    }
    return typing
}

internal fun readingTargetFromRecords(hash: String, member: String, records: Map<String, JsonObject?>): ReadingTarget {
    requireHash(hash); requireHash(member)
    val contracts = validateContributionSettings(requireNotNull(records["settings/security"]), requireNotNull(records["settings/contracts"]))
    require(contracts.str("modelKey") == "gemini-nano-stable-a") { "Reading model registry changed" }
    if (records[teacherPath(hash, member)]?.get("withdrawn") != JsonPrimitive(false)) throw ActiveReadingTeacherRequired()
    val proposalPath = records["usage/$member"]?.let { "readings/$hash/proposals/${saltedAccountTag(hash, member, storedTagSalt(it))}" }
    val hasOwnProposal = proposalPath?.let {
        require(it in records) { "Server own-proposal lookup required" }
        records[it] != null
    } ?: false
    return ReadingTarget(hash, requireNotNull(records["templates/$hash"]), requireNotNull(records["models/gemini-nano-stable-a"]), member,
        records["readings/$hash/confirmations/$member"], hasOwnProposal).also(::validateReadingTarget)
}

fun confirmedSenderPlan(target: ReadingTarget, record: JsonObject): JsonObject {
    val typing = validateReadingTarget(target)
    val digest = record.str("digest")
    checkConfirmed(record, target.hash, digest)
    val reading = record.obj("payload")
    val context = obj("hash" to target.hash, "typingDigest" to typingDigest(typing), "model" to modelContext("gemini-nano-stable-a", target.modelManifest))
    require(reading.str("tariffId") == "none") { "Tariff notes are disabled" }
    validateReading(reading, typing, context)
    assertKindEvidence(target.parent.strings("anchors"), reading.str("kind"), typing)
    require(readingDigest(reading, typing, context) == digest && readingCanonical(reading, typing, context) == record.str("canonical"))
    return obj("readingDigest" to digest, "typingDigest" to reading["typingDigest"], "kind" to reading["kind"], "effect" to reading["effect"], "feeMode" to reading["feeMode"])
}

internal fun composeReadingSenderVote(hash: String, key: String, plan: JsonObject, state: ProtocolState, records: Map<String, JsonObject?>): List<Operation> {
    val contracts = validateContributionSettings(requireNotNull(records["settings/security"]), requireNotNull(records["settings/contracts"]))
    require(contracts.str("modelKey") == "gemini-nano-stable-a") { "Reading model registry changed" }
    val target = ReadingTarget(hash, requireNotNull(state.parent), requireNotNull(records["models/gemini-nano-stable-a"]), state.uid, null)
    val record = requireNotNull(records["readings/$hash/confirmed/${plan.str("readingDigest")}"])
    require(confirmedSenderPlan(target, record) == plan) { "Confirmed sender plan changed" }
    return composeSenderVote(hash, key, plan, record, state)
}

internal fun validatedReadingPage(hash: String, collection: String, documents: List<Pair<String, JsonObject>>, cursor: String?): ReadingPage {
    requireHash(hash); cursor?.let(::requireHash)
    require(collection in listOf("proposalTags", "confirmed"))
    require(documents.size <= 50 && documents.zipWithNext().all { (left, right) -> left.first < right.first } &&
        documents.all { cursor == null || it.first > cursor }) { "Reading page cursor did not advance" }
    for ((id, record) in documents) {
        requireHash(id)
        if (collection == "confirmed") checkConfirmed(record, hash, id)
        else {
            require(exactKeys(record, listOf("createdAt")))
            requireTimestamp(record["createdAt"])
        }
    }
    return ReadingPage(documents, if (documents.size == 50) documents.last().first else null)
}
