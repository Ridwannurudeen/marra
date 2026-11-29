package xyz.marra.android.data

import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import java.io.IOException
import kotlinx.coroutines.tasks.await
import kotlinx.serialization.json.*
import marra.*
import xyz.marra.protocol.*

data class OutboundReview(
    val phase: String,
    val purpose: String,
    val accountId: String,
    val readPaths: List<String>,
    val serialized: String,
    val bytes: Int,
    val byteAccounting: String = "application-json-not-transport",
)
typealias ApproveOutbound = suspend (OutboundReview) -> Boolean

internal class ContributionReviewRequired : IllegalStateException("Contribution state changed. Review again before sending.")

internal suspend fun probeRetirement(read: suspend () -> JsonObject?): RetirementProbe = try {
    read()?.let(RetirementProbe::Present) ?: RetirementProbe.Absent
} catch (error: FirebaseFirestoreException) {
    if (error.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) throw error
    RetirementProbe.Denied
}

private fun retirementProbe(records: Map<String, JsonObject?>, hash: String): RetirementProbe {
    val path = "retired/$hash"
    return if (path !in records) RetirementProbe.Denied else records[path]?.let(RetirementProbe::Present) ?: RetirementProbe.Absent
}

internal class ReviewedContribution(
    before: Map<String, JsonObject?>,
    private val usagePath: String?,
    private val compose: (Map<String, JsonObject?>, String?) -> List<Operation>,
) {
    private val salt = usagePath?.let { path -> before[path]?.let(::storedTagSalt) ?: createTagSalt() }
    val operations = compose(before, salt).also(::requireSeparateWithdrawals)

    fun revalidate(current: Map<String, JsonObject?>): List<Operation> {
        val currentSalt = usagePath?.let { path -> current[path]?.let(::storedTagSalt) ?: salt }
        if (currentSalt != salt) throw ContributionReviewRequired()
        val refreshed = compose(current, salt).also(::requireSeparateWithdrawals)
        if (refreshed != operations) throw ContributionReviewRequired()
        return refreshed
    }
}

class FirebaseProtocolClient(
    private val environment: FirebaseEnvironment,
    private val onOutbound: (OutboundReview) -> Unit = {},
) : LibrarySync, ReadingProtocol {
    private val auth get() = environment.auth
    private val db get() = environment.firestore
    private fun account(uid: String) { if (auth.currentUser?.uid != uid) throw OutboundAccountChanged() }
    private suspend fun reader(): String = requireNotNull(auth.currentUser) { "Reader authentication required" }.uid
    private data class Contributor(val uid: String, val member: String)
    private fun account(identity: Contributor) {
        account(identity.uid)
        val providers = requireNotNull(auth.currentUser).providerData.filter { it.providerId == "google.com" }
        if (providers.size != 1 || googleMember(providers.single().uid) != identity.member) throw OutboundAccountChanged()
    }
    private suspend fun contributor(): Contributor {
        val user = requireNotNull(auth.currentUser) { "Verified Google sign-in required" }
        check(!user.isAnonymous)
        val token = user.getIdToken(true).await()
        check(token.signInProvider == "google.com" && token.claims["email_verified"] == true) { "Reauthenticate with a verified Google account" }
        val firebase = token.claims["firebase"] as? Map<*, *> ?: error("Verified Google provider claims required")
        val identities = firebase["identities"] as? Map<*, *> ?: error("Verified Google identities required")
        val subjects = identities["google.com"] as? List<*> ?: error("Verified Google subject required")
        check(subjects.size == 1 && subjects.single() is String && (subjects.single() as String).isNotEmpty())
        account(user.uid)
        return Contributor(user.uid, googleMember(subjects.single() as String)).also(::account)
    }
    private suspend fun review(uid: String, phase: String, purpose: String, paths: List<String>, payload: JsonObject, approve: ApproveOutbound,
        bytes: Int = utf8(payload.toString()).size): OutboundReview {
        val serialized = payload.toString()
        val event = OutboundReview(phase, purpose, uid, paths, serialized, bytes,
            if (phase == "write") "application-json-not-transport-private-usage-redacted" else "application-json-not-transport")
        if (!approve(event)) throw OutboundActionDeclined()
        account(uid)
        return event
    }
    private suspend fun readMany(uid: String, paths: List<String>, purpose: String, approve: ApproveOutbound, identity: Contributor? = null): Map<String, JsonObject?> {
        val event = review(uid, "read", purpose, paths, obj("phase" to "read", "purpose" to purpose, "accountId" to uid,
            "requests" to paths.map { obj("method" to "GET", "path" to it) }), approve)
        identity?.let(::account)
        onOutbound(event)
        val result = linkedMapOf<String, JsonObject?>()
        for (path in paths) {
            account(uid)
            identity?.let(::account)
            val snapshot = db.document(path).get(Source.SERVER).await()
            account(uid)
            identity?.let(::account)
            if (snapshot.metadata.isFromCache) throw IOException("Server confirmation required")
            result[path] = snapshot.data?.let { FirebaseCodec.decode(it).jsonObject }
        }
        return result
    }
    private suspend fun mutate(uid: String, paths: List<String>, purpose: String, canaries: List<String>, approve: ApproveOutbound, identity: Contributor? = null,
        markerHash: String? = null, trustDropOnly: Boolean = false,
        compose: (Map<String, JsonObject?>, String?) -> List<Operation>): List<Operation> {
        identity?.let(::account)
        val markerPath = markerHash?.let { "retired/$it" }
        val before = linkedMapOf<String, JsonObject?>()
        if (markerPath != null && !trustDropOnly) {
            val marker = probeRetirement { readMany(uid, listOf(markerPath), "$purpose-retirement-probe", approve)[markerPath] }
            when (marker) {
                RetirementProbe.Denied -> Unit
                RetirementProbe.Absent -> before[markerPath] = null
                is RetirementProbe.Present -> {
                    if (marker.marker["admin"] == JsonPrimitive(true)) throw AdminRetirementRequired()
                    before[markerPath] = marker.marker
                }
            }
        }
        val parentPath = markerHash?.let { "templates/$it" }
        if (purpose == "commit" && before[markerPath]?.keys == setOf("retiredAt") && parentPath != null) {
            try {
                before.putAll(readMany(uid, listOf(parentPath), purpose, approve))
            } catch (error: FirebaseFirestoreException) {
                if (error.code != FirebaseFirestoreException.Code.PERMISSION_DENIED) throw error
            }
            before.putAll(readMany(uid, paths.filterNot { it == parentPath }, purpose, approve))
        } else before.putAll(readMany(uid, paths, purpose, approve))
        val parent = markerHash?.let { before["templates/$it"] }
        if (markerPath != null && trustDropOnly && parent?.get("trusted") == JsonPrimitive(true) && parent.int("teacherCount") <= 2) {
            when (probeRetirement { readMany(uid, listOf(markerPath), "$purpose-retirement-probe", approve)[markerPath] }) {
                RetirementProbe.Denied -> Unit
                RetirementProbe.Absent -> before[markerPath] = null
                is RetirementProbe.Present -> throw RetiredTemplateRequired()
            }
        }
        val readPaths = before.keys.toList()
        val usagePath = identity?.member?.let { "usage/$it" }?.takeIf { it in paths }
        val contribution = ReviewedContribution(before, usagePath, compose)
        val prepared = contribution.operations
        val payload = writePayload(uid, readPaths, prepared)
        rejectCanaries(prepared, canaries)
        val event = review(uid, "write", purpose, readPaths, payload, approve, utf8(writeEnvelope(uid, readPaths, prepared, false).toString()).size)
        identity?.let(::account)
        db.runTransaction { transaction ->
            account(uid)
            identity?.let(::account)
            val current = readPaths.associateWith { path -> transaction.get(db.document(path)).data?.let { FirebaseCodec.decode(it).jsonObject } }
            val operations = contribution.revalidate(current)
            account(uid)
            identity?.let(::account)
            operations.forEach { operation ->
                val updates = operation.fieldUpdates
                if (operation.delete) transaction.delete(db.document(operation.path))
                else if (updates == null) transaction.set(db.document(operation.path), FirebaseCodec.encodeDocument(operation.data))
                else if (updates.isNotEmpty()) {
                    val values = fieldValues(updates)
                    transaction.update(db.document(operation.path), values[0] as FieldPath, values[1], *values.drop(2).toTypedArray())
                }
            }
        }.await()
        account(uid)
        onOutbound(event)
        return prepared
    }
    private suspend fun contribute(hash: String, purpose: String, charged: Boolean = true, extraPaths: (String) -> List<String> = { emptyList() },
        canaries: List<String> = emptyList(), approve: ApproveOutbound, compose: (ProtocolState, Map<String, JsonObject?>) -> List<Operation>): List<Operation> {
        requireHash(hash)
        val identity = contributor()
        val member = identity.member
        val paths = listOf("templates/$hash", teacherPath(hash, member)) +
            (if (charged) listOf("usage/$member", "settings/security", "settings/contracts") else emptyList()) + extraPaths(member)
        return mutate(identity.uid, paths, purpose, canaries, approve, identity,
            markerHash = hash.takeIf { purpose == "commit" || purpose == "withdraw" }, trustDropOnly = purpose == "withdraw") { records, salt ->
            if (charged) validateContributionSettings(requireNotNull(records["settings/security"]), requireNotNull(records["settings/contracts"]))
            compose(ProtocolState(member, FirebaseCodec.requestTime, if (charged) usedCount(records["usage/$member"]) else 0,
                records["templates/$hash"], records[teacherPath(hash, member)], salt, retirementProbe(records, hash)), records)
        }
    }
    private suspend fun charged(purpose: String, extraPaths: (String) -> List<String> = { emptyList() }, approve: ApproveOutbound,
        compose: (ProtocolState, JsonObject, Map<String, JsonObject?>) -> List<Operation>): List<Operation> {
        val identity = contributor()
        val member = identity.member
        val paths = listOf("usage/$member", "settings/security", "settings/contracts") + extraPaths(member)
        return mutate(identity.uid, paths, purpose, emptyList(), approve, identity) { records, salt ->
            val contracts = validateContributionSettings(requireNotNull(records["settings/security"]), requireNotNull(records["settings/contracts"]))
            compose(ProtocolState(member, FirebaseCodec.requestTime, usedCount(records["usage/$member"]), tagSalt = salt), contracts, records)
        }
    }
    suspend fun startTemplate(hash: String, source: String = "listener", audit: Boolean, canaries: List<String> = emptyList(), approve: ApproveOutbound): List<Operation> {
        requireHash(hash)
        require(source == "listener" && audit) { "New templates require an audited listener source" }
        val identity = contributor()
        val member = identity.member
        val paths = firstCommitReadPaths(hash, member)
        return mutate(identity.uid, paths, "start-template", canaries, approve, identity, markerHash = hash) { records, salt ->
            validateContributionSettings(requireNotNull(records["settings/security"]), requireNotNull(records["settings/contracts"]))
            val state = ProtocolState(member, FirebaseCodec.requestTime, usedCount(records["usage/$member"]), null, records[teacherPath(hash, member)], salt, retirementProbe(records, hash))
            composeCommit(hash, source, null, audit, state)
        }
    }
    suspend fun commitTemplate(hash: String, source: String, anchors: List<String>?, audit: Boolean, canaries: List<String> = emptyList(), approve: ApproveOutbound) =
        contribute(hash, "commit", canaries = canaries, approve = approve) { state, records ->
            if ("templates/$hash" !in records) composeRetrustCommit(hash, source, anchors, audit, state)
            else {
                checkNotNull(state.parent) { "Join requires an existing template" }
                composeCommit(hash, source, anchors, audit, state)
            }
        }
    suspend fun castTypeVote(hash: String, plan: JsonObject, approve: ApproveOutbound) =
        contribute(hash, "type", approve = approve) { state, _ -> composeTypeVote(hash, plan, state) }
    suspend fun lockTyping(hash: String, approve: ApproveOutbound) = contribute(hash, "lock", approve = approve) { state, _ -> composeLock(hash, state) }
    suspend fun withdrawTemplate(hash: String, approve: ApproveOutbound) = contribute(hash, "withdraw", charged = false, approve = approve) { state, _ -> composeWithdrawal(hash, state) }
    override suspend fun castSenderVote(hash: String, key: String, plan: JsonObject, approve: ApproveOutbound): List<Operation> {
        requireHash(plan.str("readingDigest")); validateSender(key)
        val path = "readings/$hash/confirmed/${plan.str("readingDigest")}"
        return contribute(hash, "sender", extraPaths = { listOf(path, "models/gemini-nano-stable-a") }, approve = approve) { state, records ->
            composeReadingSenderVote(hash, key, plan, state, records)
        }
    }
    override suspend fun readingMember(): String = contributor().member
    override suspend fun loadReadingTarget(hash: String, approve: ApproveOutbound): ReadingTarget {
        requireHash(hash)
        val identity = contributor()
        val member = identity.member
        val paths = listOf("templates/$hash", teacherPath(hash, member), "settings/contracts", "settings/security",
            "models/gemini-nano-stable-a", "readings/$hash/confirmations/$member", "usage/$member")
        val records = readMany(identity.uid, paths, "reading-target", approve, identity)
        val withProposal = loadOwnReadingProposal(hash, member, records) { path ->
            readMany(identity.uid, listOf(path), "own-reading-proposal", approve, identity)[path]
        }
        account(identity)
        return readingTargetFromRecords(hash, member, withProposal)
    }
    override suspend fun listProposalTags(hash: String, cursor: String?, approve: ApproveOutbound): ReadingPage =
        readingPage(hash, "proposalTags", cursor, approve)
    override suspend fun listConfirmedReadings(hash: String, cursor: String?, approve: ApproveOutbound): ReadingPage =
        readingPage(hash, "confirmed", cursor, approve)
    private suspend fun readingPage(hash: String, collection: String, cursor: String?, approve: ApproveOutbound): ReadingPage {
        requireHash(hash); cursor?.let(::requireHash)
        val identity = contributor()
        val path = "readings/$hash/$collection"
        val querySpec = obj("orderBy" to "documentId", "limit" to 50, "startAfter" to cursor)
        val spec = if (collection == "confirmed") JsonObject(querySpec + obj("status" to "confirmed")) else querySpec
        val purpose = if (collection == "confirmed") "confirmed-readings" else "proposal-tags"
        val payload = obj("phase" to "read", "purpose" to purpose, "accountId" to identity.uid,
            "requests" to listOf(obj("method" to "QUERY", "path" to path, "query" to spec)))
        val event = review(identity.uid, "read", purpose, listOf(path), payload, approve)
        account(identity)
        onOutbound(event)
        var query = db.collection(path).orderBy(FieldPath.documentId()).limit(50)
        if (collection == "confirmed") query = query.whereEqualTo("status", "confirmed")
        cursor?.let { query = query.startAfter(it) }
        account(identity)
        val snapshot = query.get(Source.SERVER).await()
        account(identity)
        if (snapshot.metadata.isFromCache) throw IOException("Server confirmation required")
        return validatedReadingPage(hash, collection, snapshot.documents.map { it.id to FirebaseCodec.decode(requireNotNull(it.data)).jsonObject }, cursor)
    }
    override suspend fun getConfirmedReading(hash: String, digest: String, approve: ApproveOutbound): JsonObject {
        requireHash(hash); requireHash(digest)
        val identity = contributor()
        val path = "readings/$hash/confirmed/$digest"
        val record = requireNotNull(readMany(identity.uid, listOf(path), "confirmed-reading", approve, identity)[path]) { "Confirmed reading not found" }
        account(identity)
        checkConfirmed(record, hash, digest)
        return record
    }
    override suspend fun proposeReading(hash: String, reading: JsonObject, approve: ApproveOutbound) = readingAction(hash, reading, "reading-propose", approve) { state, context, _ -> composeProposal(hash, reading, context, state) }
    override suspend fun blindReading(hash: String, reading: JsonObject, approve: ApproveOutbound) = readingAction(hash, reading, "reading-blind", approve) { state, context, _ -> composeBlind(hash, reading, context, state) }
    override suspend fun revealReading(hash: String, proposerTag: String, reading: JsonObject, approve: ApproveOutbound): List<Operation> {
        requireHash(proposerTag)
        return readingAction(hash, reading, "reading-confirm", approve, { uid -> listOf("readings/$hash/proposalTags/$proposerTag", "readings/$hash/confirmations/$uid") }) { state, context, records ->
            composeReveal(hash, proposerTag, records["readings/$hash/proposalTags/$proposerTag"]?.get("createdAt"), records["readings/$hash/confirmations/${state.uid}"], reading, context, state)
        }
    }
    private suspend fun readingAction(hash: String, reading: JsonObject, purpose: String, approve: ApproveOutbound,
        extra: (String) -> List<String> = { emptyList() }, compose: (ProtocolState, JsonObject, Map<String, JsonObject?>) -> List<Operation>): List<Operation> {
        val modelKey = reading.str("modelKey")
        val tariffId = reading.str("tariffId")
        require(Regex("[A-Za-z0-9._-]{1,128}").matches(modelKey) && Regex("[A-Za-z0-9_-]{1,64}").matches(tariffId))
        return contribute(hash, purpose, extraPaths = { listOf("models/$modelKey") + (if (tariffId == "none") emptyList() else listOf("tariffs/$tariffId")) + extra(it) }, approve = approve) { state, records ->
            val contracts = requireNotNull(records["settings/contracts"])
            check(contracts.str("modelKey") == modelKey)
            val context = context(hash, reading.str("typingDigest"), modelKey, tariffId, records)
            compose(state, context, records)
        }
    }
    suspend fun createPractice(session: String, anchors: List<String>, approve: ApproveOutbound): List<Operation> {
        requireSession(session)
        return charged("practice", approve = approve) { state, _, _ -> composePractice(session, anchors, state) }
    }
    suspend fun addPracticeTemplate(session: String, anchors: List<String>, approve: ApproveOutbound): List<Operation> {
        requireSession(session)
        return charged("practice", extraPaths = { listOf("practice/$session") }, approve = approve) { state, _, records ->
            composePractice(session, anchors, state, requireNotNull(records["practice/$session"]))
        }
    }
    suspend fun enrolSender(key: String, approve: ApproveOutbound) = charged("enrol", approve = approve) { state, _, _ -> composeEnrol(key, state) }
    suspend fun withdrawSender(key: String, approve: ApproveOutbound): List<Operation> {
        val senderHash = senderDigest(key)
        val identity = contributor()
        val path = "senderGroups/$senderHash/teachers/${identity.member}"
        return mutate(identity.uid, listOf(path), "withdraw-sender", emptyList(), approve, identity) { records, _ -> composeWithdrawSender(key, requireNotNull(records[path]), ProtocolState(identity.member, FirebaseCodec.requestTime)) }
    }
    suspend fun createCandidate(key: String, anchors: List<String>, plan: JsonObject, approve: ApproveOutbound) = charged("candidate", approve = approve) { state, contracts, _ ->
        val names = contracts.obj("verifiedSenderNames")[key]?.jsonArray?.map { it.jsonPrimitive.content } ?: emptyList()
        composeCandidate(key, anchors, plan, names, state)
    }
    suspend fun confirmBehaviour(senderHash: String, candidateHash: String, plan: JsonObject, checkedSamples: Int, approve: ApproveOutbound): List<Operation> {
        requireHash(senderHash); requireHash(candidateHash)
        val path = "senderGroups/$senderHash/candidates/$candidateHash/typings/${typingDigest(plan)}"
        return charged("behaviour", extraPaths = { listOf(path) }, approve = approve) { state, _, records -> composeBehaviour(senderHash, candidateHash, requireNotNull(records[path]), plan, checkedSamples, state) }
    }
    override suspend fun syncLibrary(hashes: List<String>, languages: List<String>, cachedHashes: Set<String>, approve: ApproveOutbound): LibraryRefresh {
        if (auth.currentUser == null) auth.signInAnonymously().await()
        val uid = reader()
        val download = LibraryDownload(
            read = { path, purpose -> readMany(uid, listOf(path), purpose, approve)[path] },
            page = { cursor ->
                val payload = obj("phase" to "read", "purpose" to "library-query", "accountId" to uid, "requests" to listOf(obj("method" to "QUERY", "path" to "templates", "query" to obj("revealed" to true, "trusted" to true, "orderBy" to "documentId", "limit" to 50, "startAfter" to cursor))))
                val event = review(uid, "read", "library-query", listOf("templates"), payload, approve)
                onOutbound(event)
                var query = db.collection("templates").whereEqualTo("revealed", true).whereEqualTo("trusted", true).orderBy(FieldPath.documentId()).limit(50)
                cursor?.let { query = query.startAfter(it) }
                val docs = query.get(Source.SERVER).await()
                account(uid)
                if (docs.metadata.isFromCache) throw IOException("Server confirmation required")
                docs.documents.map { document -> document.id to { FirebaseCodec.decode(requireNotNull(document.data)).jsonObject } }
            },
        )
        return download.load(hashes, languages, cachedHashes).also { account(uid) }
    }
    private fun context(hash: String, digest: String, modelKey: String, tariffId: String, records: Map<String, JsonObject?>): JsonObject {
        val context = obj("hash" to hash, "typingDigest" to digest, "model" to modelContext(modelKey, requireNotNull(records["models/$modelKey"])))
        return if (tariffId == "none") context else JsonObject(context + obj("tariff" to tariffContext(tariffId, requireNotNull(records["tariffs/$tariffId"]))))
    }
    companion object {
        fun fieldValues(updates: List<FieldUpdate>): List<Any?> = updates.flatMap {
            val value = it.value
            listOf(FieldPath.of(*it.path.toTypedArray()), if (value == null) FieldValue.delete() else FirebaseCodec.encode(value))
        }
        fun firstCommitReadPaths(hash: String, uid: String): List<String> =
            listOf(teacherPath(hash, uid), "usage/$uid", "settings/security", "settings/contracts")
        fun usedCount(value: JsonObject?): Int = if (value == null) 0 else value.int("used").also { require(it in 1..256) }
        fun writePayload(uid: String, paths: List<String>, operations: List<Operation>): JsonObject {
            requireSeparateWithdrawals(operations)
            return writeEnvelope(uid, paths, operations, true)
        }
        private fun writeEnvelope(uid: String, paths: List<String>, operations: List<Operation>, redactSalt: Boolean): JsonObject = obj("phase" to "write", "accountId" to uid, "readPaths" to paths,
            "operations" to operations.map { operation ->
                val usage = redactSalt && operation.path.startsWith("usage/")
                var value = if (operation.delete) obj("path" to operation.path, "delete" to true)
                    else obj("path" to operation.path, "data" to if (usage) JsonObject(operation.data - "tagSalt") else operation.data)
                operation.fieldUpdates?.let { updates ->
                    value = JsonObject(value + obj("fieldUpdates" to updates.filterNot { usage && it.path.first() == "tagSalt" }.map { update ->
                        if (update.value == null) obj("path" to update.path, "delete" to true)
                        else obj("path" to update.path, "value" to update.value)
                    }))
                }
                value
            })
        fun rejectCanaries(operations: List<Operation>, canaries: List<String>) {
            fun contains(value: JsonElement, canary: String, content: Boolean = false): Boolean = when (value) {
                is JsonPrimitive -> value.isString && content && canary in value.content
                is JsonArray -> value.any { contains(it, canary, content) }
                is JsonObject -> value.any { (key, item) -> contains(item, canary, Regex("^(anchors|canonical)$|text$", RegexOption.IGNORE_CASE).containsMatchIn(key)) }
            }
            require(canaries.none { it.isEmpty() || operations.any { op -> contains(op.data, it) } }) { "Outbound canary rejected" }
        }
    }
}
