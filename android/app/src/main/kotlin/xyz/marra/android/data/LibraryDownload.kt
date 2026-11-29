package xyz.marra.android.data

import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.*
import marra.*
import xyz.marra.protocol.*
import xyz.marra.protocol.LibraryEntry as ProtocolLibraryEntry
import java.time.Instant
import java.io.IOException

data class LibraryRefresh(val snapshot: JsonObject, val quarantined: Set<String>, val skipped: Set<String>,
    val activePlans: Map<String, Map<String, JsonObject>> = emptyMap(), val retired: Set<String> = emptySet(),
    val failure: Exception? = null)

fun interface LibrarySync {
    suspend fun syncLibrary(hashes: List<String>, languages: List<String>, cachedHashes: Set<String>, approve: ApproveOutbound): LibraryRefresh
}

internal class LibraryDownload(
    private val read: suspend (path: String, purpose: String) -> JsonObject?,
    private val page: suspend (after: String?) -> List<Pair<String, () -> JsonObject>>,
) {
    suspend fun load(hashes: List<String>, languages: List<String>, cachedHashes: Set<String>): LibraryRefresh {
        require(hashes.size <= 100 && hashes.toSet().size == hashes.size)
        (hashes + cachedHashes).forEach(::requireHash)
        require(languages.size in 1..5 && "en" in languages && languages.toSet().size == languages.size && languages.all { it in SetupQr.languages })
        var failure: Exception? = null
        val registry = try {
            val contracts = requireNotNull(read("settings/contracts", "library-contracts"))
            validateContributionSettings(obj("version" to "security-a", "writesEnabled" to true), contracts)
            val modelKey = contracts.str("modelKey")
            val model = modelContext(modelKey, requireNotNull(read("models/$modelKey", "library-model")))
            val names = contracts.obj("verifiedSenderNames").mapValues { (_, value) -> value.jsonArray.map { it.jsonPrimitive.content } }
            model to names
        } catch (error: CancellationException) {
            throw error
        } catch (error: OutboundActionDeclined) {
            throw error
        } catch (error: OutboundAccountChanged) {
            throw error
        } catch (error: Exception) {
            failure = error
            null
        }
        val generatedAt = Instant.now().toString()
        val snapshots = mutableListOf<JsonObject>()
        val quarantined = mutableSetOf<String>()
        val retired = mutableSetOf<String>()
        val skipped = mutableSetOf<String>()
        val seen = mutableSetOf<String>()
        val activePlans = mutableMapOf<String, Map<String, JsonObject>>()

        suspend fun document(hash: String, path: String, purpose: String): JsonObject =
            read(path, purpose) ?: serverEvidenceThatHashIsRetired(hash, path)

        suspend fun inspect(hash: String, supplied: (() -> JsonObject)? = null) {
            if (!seen.add(hash)) return
            try {
                requireHash(hash)
                val parentRead = try {
                    Result.success(supplied?.invoke() ?: read("templates/$hash", "library-templates"))
                } catch (error: CancellationException) {
                    throw error
                } catch (error: OutboundActionDeclined) {
                    throw error
                } catch (error: OutboundAccountChanged) {
                    throw error
                } catch (error: Exception) {
                    Result.failure(error)
                }
                val markerRead = try {
                    Result.success(read("retired/$hash", "library-retirement"))
                } catch (error: CancellationException) {
                    throw error
                } catch (error: OutboundActionDeclined) {
                    throw error
                } catch (error: OutboundAccountChanged) {
                    throw error
                } catch (error: Exception) {
                    Result.failure(error)
                }
                if (markerRead.getOrNull() != null || parentRead.isSuccess && parentRead.getOrNull() == null) {
                    retired += hash
                    serverEvidenceThatHashIsRetired(hash, if (markerRead.getOrNull() != null) "retired/$hash" else "templates/$hash")
                }
                val parent = requireNotNull(parentRead.getOrThrow())
                val (typing, plans, active) = try {
                    val typing = requireReady(parent)
                    val plans = parent.obj("senderPlans")
                    val active = activeSenderPlans(parent)
                    require(active.isNotEmpty())
                    requireNotNull(verifyPublicTemplate(hash, parent))
                    require(parent.obj("typeSupport").getValue(typing.str("digest")).jsonPrimitive.content.toBigDecimal() <= parent.int("teacherCount").toBigDecimal())
                    Triple(typing, plans, active)
                } catch (error: Exception) {
                    serverEvidenceThatHashIsRetired(hash, "templates/$hash", error)
                }
                markerRead.getOrThrow()
                if (registry == null) return
                val (model, names) = registry
                activePlans[hash] = active
                val digests = plans.values.map { it.jsonObject.str("readingDigest") }.toSet().sorted()
                digests.forEach(::requireHash)
                val base = baseTyping(typing)
                val records = digests.map { digest ->
                    val record = document(hash, "readings/$hash/confirmed/$digest", "library-readings")
                    try {
                        checkConfirmed(record, hash, digest)
                        val payload = record.obj("payload")
                        // This structural bound proves immutable bytes only; admission below uses fetched registries.
                        var proof = obj("hash" to hash, "typingDigest" to typing.str("digest"), "model" to obj(
                            "key" to payload["modelKey"], "modelVersion" to payload["modelVersion"], "enabled" to true,
                            "requestedTemperature" to 0, "temperatureZeroVerified" to true))
                        if (payload.str("tariffId") != "none") proof = JsonObject(proof + obj("tariff" to obj(
                            "id" to payload["tariffId"], "enabled" to true, "pageCount" to 2000)))
                        require(readingDigest(payload, base, proof) == digest && readingCanonical(payload, base, proof) == record.str("canonical"))
                        assertKindEvidence(parent.strings("anchors"), payload.str("kind"), base)
                        plans.values.map { it.jsonObject }.filter { it.str("readingDigest") == digest }.forEach { plan ->
                            require(listOf("typingDigest", "kind", "effect", "feeMode").all { plan[it] == payload[it] })
                        }
                    } catch (error: Exception) {
                        serverEvidenceThatHashIsRetired(hash, "readings/$hash/confirmed/$digest", error)
                    }
                    record
                }
                val tariffIds = records.map { it.obj("payload").str("tariffId") }.toSet()
                check(tariffIds.size == 1)
                val tariffId = tariffIds.single()
                if (records.any { it.obj("payload").str("modelKey") != model.str("key") ||
                    it.obj("payload").str("modelVersion") != model.str("modelVersion") }) {
                    throw IOException("Bound reading model is not the enabled registry model")
                }
                var context = obj("hash" to hash, "typingDigest" to typing.str("digest"), "model" to model)
                if (tariffId != "none") {
                    // Registry errors are not evidence against a template document.
                    val tariff = requireNotNull(read("tariffs/$tariffId", "library-tariff"))
                    context = JsonObject(context + obj("tariff" to tariffContext(tariffId, tariff)))
                    if (records.any { it.obj("payload").getValue("tariffPage").jsonPrimitive.content.toBigDecimal().intValueExact() > context.obj("tariff").int("pageCount") })
                        throw IOException("Bound reading page is outside the current tariff registry")
                }
                snapshots += buildLibrarySnapshot(generatedAt, languages, listOf(ProtocolLibraryEntry(hash, parent, records, context)), names)
            } catch (error: LibraryRevalidationRequired) {
                quarantined += error.hashes
            } catch (error: CancellationException) {
                throw error
            } catch (error: OutboundActionDeclined) {
                throw error
            } catch (error: OutboundAccountChanged) {
                throw error
            } catch (error: FirebaseFirestoreException) {
                if (failure == null) failure = error
            } catch (error: IOException) {
                if (failure == null) failure = error
            } catch (error: Exception) {
                skipped += hash
            }
        }

        if (hashes.isNotEmpty()) {
            for (hash in hashes) inspect(hash)
        } else {
            var cursor: String? = null
            var pages = 0
            try {
                do {
                    if (++pages > 100) throw LibrarySyncAborted("Library sync stopped: page cap reached; cached library and pairings kept")
                    val documents = page(cursor)
                    if (documents.size > 50 || !documents.zipWithNext().all { (left, right) -> left.first < right.first } ||
                        !documents.all { cursor == null || it.first > cursor }) {
                        throw LibrarySyncAborted("Library sync stopped: page cursor did not advance; cached library and pairings kept")
                    }
                    for ((hash, parent) in documents) inspect(hash, parent)
                    cursor = if (documents.size == 50) documents.last().first else null
                } while (cursor != null)
            } catch (error: FirebaseFirestoreException) {
                if (failure == null) failure = error
            } catch (error: IOException) {
                if (failure == null) failure = error
            } catch (error: LibrarySyncAborted) {
                if (failure == null) failure = error
            }
            // A query omits taken-down parents. Recheck cached hashes individually before removal.
            for (hash in cachedHashes - seen) inspect(hash)
        }
        failure?.let { if (quarantined.isEmpty()) throw it }
        val accepted = if (failure == null) snapshots else emptyList()
        val snapshot = obj("version" to "MARRA-READER-A", "generatedAt" to generatedAt, "languages" to languages,
            "templates" to accepted.flatMap { it.array("templates") }, "bindings" to accepted.flatMap { it.array("bindings") },
            "bindingConflicts" to accepted.flatMap { it.array("bindingConflicts") })
        return LibraryRefresh(snapshot, quarantined, if (failure == null) skipped else emptySet(),
            if (failure == null) activePlans else emptyMap(), retired, failure)
    }

    private fun serverEvidenceThatHashIsRetired(hash: String, path: String, cause: Throwable? = null): Nothing =
        throw LibraryRevalidationRequired(setOf(hash), path, cause)
}

fun mergeLibraryRefresh(previous: JsonObject?, refresh: LibraryRefresh, fullSync: Boolean = true): JsonObject {
    if (previous == null) refresh.failure?.let { throw it }
    val cached = previous?.array("templates")?.map { it.jsonObject.str("hash") }?.toSet().orEmpty()
    val suspended = if (previous != null && "localSuspended" in previous) previous.strings("localSuspended").toSet() else emptySet()
    val validated = if (refresh.failure == null) refresh.snapshot.array("templates").map { it.jsonObject.str("hash") }.toSet() else emptySet()
    val oldSkips = (previous?.get("localSkipCounts") as? JsonObject).orEmpty()
    val skips = if (refresh.failure != null) oldSkips.mapValues { it.value.jsonPrimitive.int }
        else if (fullSync) refresh.skipped.filter { isHash(it) }.associateWith { minOf(3, (oldSkips[it]?.jsonPrimitive?.int ?: 0) + 1) }
        else oldSkips.filterKeys { it !in validated && it !in refresh.quarantined }.mapValues { it.value.jsonPrimitive.int }
    val candidates = (refresh.quarantined intersect cached) - suspended
    val newlySuspended = if (candidates.size > maxOf(2.0, cached.size * 0.25)) candidates else emptySet()
    val quarantined = refresh.quarantined - newlySuspended
    val replaced = validated + quarantined
    val merged = JsonObject((if (refresh.failure == null) refresh.snapshot else requireNotNull(previous)) + obj(*listOf("templates", "bindings", "bindingConflicts").map { field ->
        field to JsonArray(previous?.array(field).orEmpty().filter { value ->
            val row = value.jsonObject
            val hash = row.str("hash")
            hash !in replaced && (refresh.failure != null || field != "bindings" || hash !in refresh.activePlans ||
                refresh.activePlans.getValue(hash)[row.str("senderHash")] == row.obj("plan"))
        } + if (refresh.failure == null) refresh.snapshot.array(field) else emptyList())
    }.toTypedArray()) + obj("localSuspended" to ((if (refresh.failure == null) suspended - replaced else suspended) + newlySuspended + skips.filterValues { it >= 3 }.keys).sorted(),
        "localSkipCounts" to skips))
    return recordLibraryRefresh(previous, merged, refresh.snapshot.str("generatedAt"))
}
