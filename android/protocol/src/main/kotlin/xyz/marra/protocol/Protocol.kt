package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*

data class FieldUpdate(val path: List<String>, val value: JsonElement?)
data class Operation(val path: String, val data: JsonObject, val fieldUpdates: List<FieldUpdate>? = null, val delete: Boolean = false)

sealed interface RetirementProbe {
    data object Denied : RetirementProbe
    data object Absent : RetirementProbe
    data class Present(val marker: JsonObject) : RetirementProbe
}
class RetiredTemplateRequired : IllegalStateException("Retired; needs Admin or quorum re-trust")
class AdminRetirementRequired : IllegalStateException("An Admin retirement marker blocks this join")

fun requireSeparateWithdrawals(operations: List<Operation>) {
    val memberships = operations.filter { Regex("^(templates|senderGroups)/[^/]+/teachers/[^/]+$").matches(it.path) && !it.delete }
    val withdrawals = memberships.count { it.data["withdrawn"] == JsonPrimitive(true) }
    val joins = memberships.count { it.data["withdrawn"] == JsonPrimitive(false) && it.fieldUpdates == null }
    require(withdrawals <= 1 && (withdrawals == 0 || joins == 0)) { "Submit one withdrawal of any kind per batch, separately from joins" }
}

private fun updateOperation(path: String, before: JsonObject, after: JsonObject): Operation {
    val updates = mutableListOf<FieldUpdate>()
    fun changed(prefix: List<String>, old: JsonObject, next: JsonObject) {
        for (key in old.keys + next.keys) {
            val previous = old[key]
            val value = next[key]
            if (previous == value) continue
            val field = prefix + key
            if (previous is JsonObject && value is JsonObject) changed(field, previous, value)
            else updates += FieldUpdate(field, value)
        }
    }
    changed(emptyList(), before, after)
    return Operation(path, after, updates)
}
data class ProtocolState(
    val uid: String,
    val now: JsonElement,
    val used: Int = 0,
    val parent: JsonObject? = null,
    val teacher: JsonObject? = null,
    val tagSalt: String? = null,
    val retirementProbe: RetirementProbe = RetirementProbe.Denied,
) {
    init { requireHash(uid); tagSalt?.let(::requireHash) }
}

fun requireHash(hash: String) { require(isHash(hash)) { "Invalid hash" } }
fun requireSession(session: String) { require(Regex("[A-Za-z0-9_-]{22}").matches(session)) }
fun teacherPath(hash: String, uid: String): String {
    requireHash(hash)
    requireHash(uid)
    return "templates/$hash/teachers/$uid"
}
private fun JsonObject.with(vararg values: Pair<String, Any?>) = JsonObject(this + obj(*values))
private fun JsonObject.record(key: String) = this[key] as? JsonObject ?: obj()
private fun JsonObject.optional(key: String) = this[key] as? JsonObject
private val actions = setOf("commit", "type", "sender", "lock", "reading-propose", "reading-blind", "reading-confirm", "practice", "enrol", "candidate", "behaviour")
fun usageOperation(state: ProtocolState, action: String, target: String): Operation {
    require(state.used in 0..255) { "Contribution budget exhausted" }
    require(action in actions)
    val salt = requireNotNull(state.tagSalt) { "Private usage salt required" }
    return Operation("usage/${state.uid}", obj("used" to state.used + 1, "updatedAt" to state.now, "action" to action, "target" to target, "tagSalt" to salt))
}
private fun active(state: ProtocolState): Pair<JsonObject, JsonObject> {
    val parent = requireNotNull(state.parent)
    val teacher = requireNotNull(state.teacher)
    require(parent.bool("revealed") && !teacher.bool("withdrawn")) { "Active teacher required" }
    return parent to teacher
}
fun requireReady(parent: JsonObject): JsonObject {
    val typing = requireNotNull(parent.optional("typing"))
    val support = parent.record("typeSupport")
    require(parent.bool("revealed") && parent.bool("trusted") && parent.int("teacherCount") >= 2 &&
        typing.str("digest") in support && support.supportCount(typing.str("digest")) >= 2) { "Template is not ready" }
    return typing
}
fun baseTyping(wire: JsonObject) = obj("version" to wire["version"], "direction" to wire["direction"], "moneyProfile" to wire["moneyProfile"], "slots" to wire["slots"])
fun wireTyping(plan: JsonObject, blankCount: Int? = null): JsonObject {
    validateTyping(plan, blankCount)
    return plan.with("canonical" to typingCanonical(plan), "digest" to typingDigest(plan))
}
fun composeCommit(hash: String, source: String, anchors: List<String>?, audit: Boolean, state: ProtocolState): List<Operation> {
    val marker = (state.retirementProbe as? RetirementProbe.Present)?.marker
    if (marker?.get("admin") == JsonPrimitive(true)) throw AdminRetirementRequired()
    val target = teacherPath(hash, state.uid)
    require(audit) { "Verified on-device audit required" }
    require(source in listOf("listener", "paste"))
    require(state.teacher == null) { "Account already contributed" }
    val old = state.parent
    val parent = when {
        old == null || (!old.bool("revealed") && old.int("teacherCount") == 0) -> {
            require(source == "listener") { "A paste cannot start a production template" }
            obj("revealed" to false, "teacherCount" to 1, "trusted" to false)
        }
        !old.bool("revealed") -> {
            require(old.int("teacherCount") == 1 && anchors != null)
            admit(anchors)
            require(skeletonHash(anchors) == hash)
            obj("revealed" to true, "teacherCount" to 2, "trusted" to true, "canonical" to serialize(anchors), "anchors" to anchors,
                "typeSupport" to obj(), "typing" to null, "senderSupport" to obj(), "senderPlans" to obj())
        }
        else -> {
            require(old.int("teacherCount") < 1024)
            old.with("teacherCount" to old.int("teacherCount") + 1, "trusted" to (old.int("teacherCount") + 1 >= 2))
        }
    }
    val teacher = obj("hash" to hash, "source" to source, "auditVersion" to "audit-a", "createdAt" to state.now,
        "withdrawn" to false, "withdrawnAt" to null, "typeVote" to null, "senderVote" to null)
    val unretire = marker?.keys == setOf("retiredAt") && old != null && !old.bool("trusted") && old.int("teacherCount") == 1 &&
        parent.bool("trusted") && parent.int("teacherCount") == 2
    return listOf(if (old == null) Operation("templates/$hash", parent) else updateOperation("templates/$hash", old, parent), Operation(target, teacher), usageOperation(state, "commit", target)) +
        if (unretire) listOf(Operation("retired/$hash", obj(), delete = true)) else emptyList()
}
fun composeRetrustCommit(hash: String, source: String, anchors: List<String>?, audit: Boolean, state: ProtocolState): List<Operation> {
    val marker = (state.retirementProbe as? RetirementProbe.Present)?.marker
    if (marker?.get("admin") == JsonPrimitive(true)) throw AdminRetirementRequired()
    require(marker?.keys == setOf("retiredAt") && state.parent == null) { "Client retirement marker required for denied-parent re-trust" }
    anchors?.let { admit(it); require(skeletonHash(it) == hash) }
    val writes = composeCommit(hash, source, null, audit, state.copy(parent = obj("revealed" to true, "trusted" to false, "teacherCount" to 1)))
    return listOf(writes.first().copy(data = obj("teacherCount" to 2, "trusted" to true))) + writes.drop(1)
}
fun composeTypeVote(hash: String, plan: JsonObject, state: ProtocolState): List<Operation> {
    val (parent, teacher) = active(state)
    require(teacher.optional("typeVote") == null)
    val typing = wireTyping(plan, parent.strings("anchors").size - 1)
    assertSemanticEvidence(parent.strings("anchors"), typing.str("direction"))
    val support = parent.record("typeSupport")
    val digest = typing.str("digest")
    val count = (if (digest in support) support.supportCount(digest) else 0) + 1
    val next = support.with(digest to count)
    require(next.size <= 32)
    val target = teacherPath(hash, state.uid)
    return listOf(updateOperation("templates/$hash", parent, parent.with("typeSupport" to next, "typing" to (parent.optional("typing") ?: typing.takeIf { count >= 2 && count * 2 > parent.int("teacherCount") }))),
        updateOperation(target, teacher, teacher.with("typeVote" to typing)), usageOperation(state, "type", target))
}
fun composeLock(hash: String, state: ProtocolState): List<Operation> {
    requireHash(hash)
    val (parent, teacher) = active(state)
    val vote = requireNotNull(teacher.optional("typeVote"))
    val support = parent.record("typeSupport").supportCount(vote.str("digest"))
    require(parent.optional("typing") == null && support >= 2 && support * 2 > parent.int("teacherCount"))
    val target = "templates/$hash"
    return listOf(updateOperation(target, parent, parent.with("typing" to vote)), usageOperation(state, "lock", target))
}
fun composeSenderVote(hash: String, key: String, plan: JsonObject, reading: JsonObject, state: ProtocolState): List<Operation> {
    require(exactKeys(plan, listOf("readingDigest", "typingDigest", "kind", "effect", "feeMode")))
    requireHash(plan.str("readingDigest")); requireHash(plan.str("typingDigest"))
    val (parent, teacher) = active(state)
    val typing = requireReady(parent)
    validateSender(key)
    require(teacher.str("source") == "listener" && teacher.optional("senderVote") == null && teacher.optional("typeVote")?.str("digest") == typing.str("digest"))
    val payload = reading.obj("payload")
    require(reading.str("status") == "confirmed" && plan.str("readingDigest") == reading.str("digest") && plan.str("typingDigest") == typing.str("digest") && payload.str("hash") == hash &&
        listOf("typingDigest", "kind", "effect", "feeMode").all { payload[it] == plan[it] })
    val plans = parent.record("senderPlans")
    val pair = senderPair(key, plan.str("readingDigest"))
    require(plans[pair] == null || plans[pair] == plan)
    val support = parent.record("senderSupport")
    val next = support.with(pair to ((if (pair in support) support.supportCount(pair) else 0) + 1))
    require(next.size <= 32)
    val target = teacherPath(hash, state.uid)
    return listOf(updateOperation("templates/$hash", parent, parent.with("senderSupport" to next, "senderPlans" to plans.with(pair to plan))),
        updateOperation(target, teacher, teacher.with("senderVote" to obj("key" to key, "plan" to plan))), usageOperation(state, "sender", target))
}
private fun decrement(support: JsonObject, key: String): JsonObject {
    val count = support.supportCount(key)
    require(count >= 1)
    return if (count == 1) JsonObject(support - key) else support.with(key to count - 1)
}
fun composeWithdrawal(hash: String, state: ProtocolState): List<Operation> {
    val parent = requireNotNull(state.parent)
    val teacher = requireNotNull(state.teacher)
    require(!teacher.bool("withdrawn") && parent.int("teacherCount") >= 1)
    val count = parent.int("teacherCount") - 1
    var next = parent.with("teacherCount" to count, "trusted" to (parent.bool("revealed") && count >= 2))
    teacher.optional("typeVote")?.let { next = next.with("typeSupport" to decrement(parent.record("typeSupport"), it.str("digest"))) }
    teacher.optional("senderVote")?.let {
        val key = senderPair(it.str("key"), it.obj("plan").str("readingDigest"))
        val support = decrement(parent.record("senderSupport"), key)
        next = next.with("senderSupport" to support)
        if (key !in support) next = next.with("senderPlans" to JsonObject(parent.record("senderPlans") - key))
    }
    val retirement = if (parent.bool("trusted") && !next.bool("trusted")) when (state.retirementProbe) {
        RetirementProbe.Denied -> emptyList()
        RetirementProbe.Absent -> listOf(Operation("retired/$hash", obj("retiredAt" to state.now)),
            Operation("retirementRequests/${state.uid}", obj("hash" to hash, "updatedAt" to state.now)))
        is RetirementProbe.Present -> throw RetiredTemplateRequired()
    } else emptyList()
    return listOf(updateOperation("templates/$hash", parent, next), updateOperation(teacherPath(hash, state.uid), teacher, teacher.with("withdrawn" to true, "withdrawnAt" to state.now))) + retirement
}
data class PreparedReading(val digest: String, val canonical: String, val tag: String)
fun prepareReading(hash: String, reading: JsonObject, context: JsonObject, state: ProtocolState): PreparedReading {
    val (parent) = active(state)
    val typing = requireReady(parent)
    require(reading.str("hash") == hash && reading.str("typingDigest") == typing.str("digest"))
    require(reading["temperature"] == JsonPrimitive(0))
    val base = baseTyping(typing)
    assertKindEvidence(parent.strings("anchors"), reading.str("kind"), base)
    return PreparedReading(readingDigest(reading, base, context), readingCanonical(reading, base, context), saltedAccountTag(hash, state.uid, requireNotNull(state.tagSalt)))
}
fun composeProposal(hash: String, reading: JsonObject, context: JsonObject, state: ProtocolState): List<Operation> {
    val (digest, _, tag) = prepareReading(hash, reading, context, state)
    val target = "readings/$hash/proposals/$tag"
    return listOf(Operation(target, obj("status" to "pending", "digest" to digest, "proposerTag" to tag, "createdAt" to state.now, "confirmation" to null)),
        Operation("readings/$hash/proposalTags/$tag", obj("createdAt" to state.now)), usageOperation(state, "reading-propose", target))
}
fun composeBlind(hash: String, reading: JsonObject, context: JsonObject, state: ProtocolState): List<Operation> {
    val (digest, _, tag) = prepareReading(hash, reading, context, state)
    val target = "readings/$hash/confirmations/${state.uid}"
    return listOf(Operation(target, obj("digest" to digest, "accountTag" to tag, "createdAt" to state.now)), usageOperation(state, "reading-blind", target))
}
fun composeReveal(hash: String, proposerTag: String, proposalCreatedAt: JsonElement?, blind: JsonObject?, reading: JsonObject, context: JsonObject, state: ProtocolState): List<Operation> {
    requireHash(proposerTag)
    val (digest, canonical, tag) = prepareReading(hash, reading, context, state)
    require(proposerTag != tag && blind?.str("digest") == digest && blind.str("accountTag") == tag && proposalCreatedAt != null && proposalCreatedAt != JsonNull)
    val target = "readings/$hash/confirmed/$digest"
    val confirmation = obj("accountTag" to tag, "digest" to digest, "promptVersion" to reading["promptVersion"], "modelKey" to reading["modelKey"],
        "modelVersion" to reading["modelVersion"], "temperature" to 0, "confirmedAt" to state.now)
    return listOf(Operation(target, obj("status" to "confirmed", "digest" to digest, "proposerTag" to proposerTag, "createdAt" to proposalCreatedAt,
        "confirmation" to confirmation, "payload" to reading, "canonical" to canonical)), usageOperation(state, "reading-confirm", target))
}
