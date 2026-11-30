package xyz.marra.device

import kotlinx.serialization.json.*
import marra.*

data class ReaderResult(
    val status: String,
    val kind: String = "unknown",
    val hash: String? = null,
    val fields: JsonObject? = null,
    val warnings: List<String> = emptyList(),
    val events: JsonArray = JsonArray(emptyList()),
    val sender: String? = null,
    val replayEvents: JsonArray = events,
) {
    val modelCalls: Int get() = 0
}

data class ReaderSlip(val status: String, val sender: String?, val amount: String?, val currency: String?, val party: String?)

fun lockSlip(result: ReaderResult): ReaderSlip {
    val visible = result.status in listOf("matched", "duplicate") && result.kind !in listOf("otp", "loan_due", "token")
    return ReaderSlip(result.status, result.sender,
        if (visible) result.fields?.stringOrNull("amount") ?: result.fields?.stringOrNull("fee") else null,
        if (visible) result.fields?.stringOrNull("currency") else null,
        if (visible) result.fields?.stringOrNull("counterparty") else null)
}

data class ReaderPreferences(val onlyAfterUnlock: Boolean = false, val language: String = "en") {
    fun speakOnArrival(locked: Boolean): Boolean = !onlyAfterUnlock || !locked
}

class DeviceReader {
    private data class Bound(val frame: InstalledFrame, val senderIdentity: String, val name: String?, val reading: JsonObject, val context: JsonObject, val localTariff: String? = null)
    private var bound = emptyList<Bound>()
    private var localBound = emptyList<Bound>()
    private var bindingConflicts = emptySet<Pair<String, String>>()
    private var templates = emptyMap<String, Triple<InstalledFrame, JsonArray, JsonObject>>()
    private var library = emptyList<LibraryEntry>()
    private var suspendedHashes = emptySet<String>()
    private var tracker = BalanceTracker()
    private var coverageGap = true

    @Synchronized
    fun reset() {
        bound = emptyList()
        localBound = emptyList()
        bindingConflicts = emptySet()
        templates = emptyMap()
        library = emptyList()
        suspendedHashes = emptySet()
        tracker = BalanceTracker()
        coverageGap = true
    }

    /** Call only with Rules-backed library data or authenticated local cache, never QR contents. */
    @Synchronized
    fun installVerified(snapshot: JsonObject) {
        require(snapshot.str("version") == "MARRA-READER-A")
        val frames = snapshot.array("templates").map { it as JsonObject }.associate { template ->
            val frame = installFrame(template)
            val context = JsonObject(template.obj("context") + obj("hash" to frame.hash, "typingDigest" to typingDigest(frame.typing)))
            require(template.array("readings").size in 1..50)
            template.array("readings").forEach { value ->
                val record = value as JsonObject
                require(record.str("status") == "confirmed")
                validateReading(record["payload"], frame.typing, context)
                require(readingDigest(record.obj("payload"), frame.typing, context) == record.str("digest"))
                assertKindEvidence(frame.anchors, record.obj("payload").str("kind"), frame.typing)
            }
            frame.hash to Triple(frame, template.array("readings"), context)
        }
        require(frames.size == snapshot.array("templates").size)
        val nextBound = snapshot.array("bindings").map { value ->
            val binding = value as JsonObject
            require(exactKeys(binding, listOf("senderHash", "verifiedNames", "hash", "plan")))
            require(isHash(binding["senderHash"]))
            val names = binding.strings("verifiedNames")
            if (names.isNotEmpty()) validateVerifiedNames(names)
            val (frame, readings, context) = requireNotNull(frames[binding.str("hash")])
            Bound(frame, binding.str("senderHash"), names.firstOrNull(), selectReading(binding.obj("plan"), readings, frame.typing, context), context)
        }
        require(nextBound.map { it.senderIdentity to it.frame.hash }.distinct().size == nextBound.size)
        val nextConflicts = snapshot.array("bindingConflicts").map { value ->
            val conflict = value as JsonObject
            require(exactKeys(conflict, listOf("senderHash", "hash")))
            require(isHash(conflict["senderHash"]) && isHash(conflict["hash"]) && conflict.str("hash") in frames)
            conflict.str("senderHash") to conflict.str("hash")
        }
        require(nextConflicts.distinct().size == nextConflicts.size)
        val suspended = if ("localSuspended" in snapshot) snapshot.strings("localSuspended").toSet() else emptySet()
        val skips = (snapshot["localSkipCounts"] as? JsonObject).orEmpty()
        require(skips.all { (hash, count) -> isHash(hash) && !count.jsonPrimitive.isString && count.jsonPrimitive.int in 1..3 })
        require(suspended.all { it in frames || skips[it] == JsonPrimitive(3) })
        library = frames.values.flatMap { (frame, readings, _) -> readings.map { LibraryEntry(frame, (it as JsonObject).obj("payload").str("kind")) } }
        suspendedHashes = suspended
        bound = nextBound
        bindingConflicts = nextConflicts.toSet()
        templates = frames
        // Pairings must be revalidated against a refreshed library and exact confirmed digest.
        localBound = emptyList()
    }

    @Synchronized
    fun hasBoundSenderFor(rawPublicKey: String): Boolean {
        val hash = try { senderDigest(rawPublicKey) } catch (error: EngineError) {
            if (error.stage != "sender") throw error
            return false
        }
        return bound.any { it.senderIdentity == hash && it.frame.hash !in suspendedHashes }
    }

    @Synchronized
    fun hasSenderEvidenceFor(rawPublicKey: String): Boolean {
        val hash = try { senderDigest(rawPublicKey) } catch (error: EngineError) {
            if (error.stage != "sender") throw error
            return false
        }
        return bound.any { it.senderIdentity == hash } || bindingConflicts.any { it.first == hash }
    }

    /** Input comes only from encrypted helper-approved local storage, never a setup QR. */
    @Synchronized
    fun installLocalPairings(pairings: JsonArray) {
        require(pairings.size <= 400)
        val next = pairings.map { value ->
            val pairing = value as JsonObject
            require(exactKeys(pairing, listOf("originatingAddress", "hash", "plan", "currency", "verifiedNames", "tariffId")))
            val origin = pairing.str("originatingAddress")
            require(identifySource(obj("kind" to "sms", "originProof" to "receiver", "originatingAddress" to origin)).str("status") == "local")
            val (frame, readings, context) = requireNotNull(templates[pairing.str("hash")])
            require(MONEY_PROFILES.getValue(frame.typing.str("moneyProfile")).currency == pairing.str("currency"))
            val names = pairing.strings("verifiedNames")
            validateVerifiedNames(names)
            val reading = selectReading(pairing.obj("plan"), readings, frame.typing, context)
            val tariffId = pairing.str("tariffId")
            require(tariffId == "none" || tariffId == reading.str("tariffId"))
            Bound(frame, "local-sms:$origin", names.first(), reading, context, tariffId.takeUnless { it == "none" })
        }
        require(next.map { it.senderIdentity to it.frame.hash }.distinct().size == next.size)
        localBound = next.filter { it.frame.hash !in suspendedHashes }
        markCoverageGap()
    }

    @Synchronized
    fun markCoverageGap() { coverageGap = true }

    @Synchronized
    fun restoreBalance(state: String, now: Long) {
        tracker = BalanceTracker.restoreState(state, now.toDouble(), coverageContinuous = false)
        coverageGap = true
    }

    @Synchronized
    fun exportBalance(now: Long): String = tracker.exportState(now.toDouble())

    @Synchronized
    fun read(alert: DeviceAlert): ReaderResult {
        try {
            val policy = otpPolicy(JsonObject(alert.flags.json() + obj("text" to alert.text)))
            if (alert.flags.redacted || alert.flags.uncertainCode) coverageGap = true
            if (!policy.bool("teaching")) return ReaderResult(
                if (policy.stringOrNull("phraseId") == "secret-code") "secret" else "private",
                events = array(listOf(obj("phrase" to policy.str("phraseId")))),
            )
            val suspended = library.firstOrNull { candidate ->
                if (candidate.frame.hash !in suspendedHashes) false
                else try {
                    matchLibrary(listOf(candidate), alert.text, alert.flags.json())
                    true
                } catch (error: EngineError) {
                    if (error.stage != "no-match") throw error
                    false
                }
            }
            if (suspended != null) {
                coverageGap = true
                return ReaderResult("suspended", hash = suspended.frame.hash, warnings = listOf("template-suspended"))
            }
            val source = identifySource(alert.source)
            val rawPublicKey = source.stringOrNull("key")
            val observedHash = rawPublicKey?.let(::senderDigest)
            val conflictHashes = bindingConflicts.filter { it.first == observedHash }.map { it.second }.toSet()
            val matchingConflict = library.filter { it.frame.hash in conflictHashes }.any { candidate ->
                try {
                    matchLibrary(listOf(candidate), alert.text, alert.flags.json())
                    true
                } catch (error: EngineError) {
                    if (error.stage != "no-match") throw error
                    false
                }
            }
            if (matchingConflict) {
                coverageGap = true
                return ReaderResult("conflict", warnings = listOf("sender-conflict"), events = array(listOf(obj("phrase" to "private-message"))))
            }
            val eligible = when (source.str("status")) {
                "public" -> bound.filter { it.senderIdentity == observedHash && it.frame.hash !in suspendedHashes }
                "local" -> localBound.filter { it.senderIdentity == "local-sms:${alert.source.str("originatingAddress")}" }
                else -> emptyList()
            }
            if (eligible.isEmpty()) {
                val match = try { matchLibrary(library, alert.text, alert.flags.json()) } catch (_: EngineError) { null }
                return ReaderResult("unknown", hash = match?.frame?.hash, fields = match?.result?.obj("fields"),
                    warnings = listOf("unknown-sender"), events = speechEvents(obj("kind" to "unknown", "verified" to false)))
            }
            val matchingFrames = eligible.mapNotNull { candidate ->
                try {
                    matchLibrary(listOf(LibraryEntry(candidate.frame, candidate.reading.str("kind"))), alert.text, alert.flags.json())
                } catch (error: EngineError) {
                    if (error.stage != "no-match") throw error
                    null
                }
            }
            if (matchingFrames.map { it.frame.hash }.distinct().size > 1) {
                coverageGap = true
                return ReaderResult("overlap", warnings = listOf("overlapping-frames"), events = array(listOf(obj("phrase" to "private-message"))))
            }
            val match = try {
                matchLibrary(eligible.map { LibraryEntry(it.frame, it.reading.str("kind")) }, alert.text, alert.flags.json())
            } catch (error: EngineError) {
                coverageGap = true
                throw error
            }
            val entry = eligible.first { it.frame === match.frame }
            val fields = match.result.obj("fields")
            // A number paired by hand on this phone is not a verified sender; never let it read like a bank.
            val sender = if (source.str("status") == "local" && entry.name != null) "A number your helper named ${entry.name}" else entry.name
            if (coverageGap) tracker = BalanceTracker.restoreState(tracker.exportState(alert.receivedAt.toDouble()), alert.receivedAt.toDouble(), false)
            val balance = tracker.ingest(obj(
                "sender" to entry.senderIdentity, "currency" to (fields.stringOrNull("currency") ?: ""), "account" to fields["account"],
                "profile" to entry.frame.typing.str("moneyProfile"),
                "message" to if ("redacted" in entry.frame.typing.strings("slots")) sha256(normalize(alert.text)) else alert.text,
                "receivedAt" to alert.receivedAt, "eventTime" to alert.receivedAt, "coverageGap" to coverageGap,
                "kind" to entry.reading.str("kind"), "effect" to entry.reading.str("effect"), "feeMode" to entry.reading.str("feeMode"),
                "amount" to fields["amount"], "fee" to fields["fee"], "balance" to fields["balance"], "knownSource" to true,
            ))
            coverageGap = false
            val mismatch = balance.str("comparison") == "warning"
            val duplicate = balance.bool("duplicate")
            val replayEvents = speechEvents(obj(
                "kind" to entry.reading.str("kind"), "fields" to fields, "verified" to true, "sender" to sender,
                "action" to "replay", "offlineNameVoice" to false, "reading" to entry.reading,
                "balanceMismatch" to mismatch,
                "tariffApplicable" to tariffApplies(obj("senderKey" to rawPublicKey, "tariffId" to entry.reading.str("tariffId"), "catalog" to entry.context["tariff"],
                    "localPairing" to entry.localTariff?.let { obj("verified" to true, "tariffId" to it) })),
            ))
            val events = if (duplicate) JsonArray(emptyList()) else replayEvents
            return ReaderResult(if (duplicate) "duplicate" else "matched", entry.reading.str("kind"), match.frame.hash, fields,
                if (mismatch) listOf("balance-mismatch") else emptyList(), events, sender, replayEvents)
        } catch (error: EngineError) {
            return ReaderResult("unmatched", warnings = listOf(if (error.stage in listOf("no-match", "ambiguous-reading")) "no-match" else "invalid-message"),
                events = array(listOf(obj("phrase" to "private-message"))))
        }
    }
}
