package xyz.marra.p1

import com.google.mlkit.genai.common.GenAiException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import marra.EngineError
import marra.SLOT_IDS
import marra.array
import marra.assertSemanticEvidence
import marra.buildStructure
import marra.detectDiscriminators
import marra.exactKeys
import marra.fold
import marra.decimal
import marra.enforceCopiedValueVeto
import marra.j
import marra.ints
import marra.kmpOccurrences
import marra.matchesTypingCapture
import marra.normalize
import marra.obj
import marra.parseSlot
import marra.scalarValues
import marra.str
import marra.strings
import marra.stringOrNull
import marra.tokenize
import xyz.marra.ai.AiMode
import xyz.marra.ai.AiResponse
import xyz.marra.ai.AiTask
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.NanoSdk
import xyz.marra.ai.NanoSession
import xyz.marra.ai.ReadingSchema
import xyz.marra.ai.PrivateExtraction
import xyz.marra.ai.TeacherError

@Serializable
data class TeachingGateFixture(
    val schemaVersion: Int,
    val synthetic: Boolean,
    val derivedFrom: String,
    val sets: List<TeachingGateSet>,
)

@Serializable
data class TeachingGateSet(
    val id: String,
    val formatId: String,
    val language: String,
    val direction: String,
    val sourceCaseIds: List<String>,
    val derivedSampleIndices: List<Int>,
    val verifiedSenderNames: List<String>,
    val personalConstants: List<String>,
    val samples: List<String>,
    val personalValues: List<String> = personalConstants,
    val truth: List<JsonObject> = emptyList(),
) {
    fun personalValuesAbsent(prepared: JsonObject): Boolean {
        val folded = fold(prepared.toString())
        return personalValues.none { fold(it) in folded }
    }
}

fun validateTeachingGateFixture(fixture: TeachingGateFixture) {
    require(fixture.schemaVersion == 1 && fixture.synthetic && fixture.derivedFrom == "p1-cases.json")
    require(fixture.sets.size >= 6 && fixture.sets.map { it.id }.distinct().size == fixture.sets.size)
    require(fixture.sets.map { it.language }.toSet().containsAll(listOf("en", "fr")))
    for (set in fixture.sets) {
        require(set.id.matches(Regex("[a-z0-9-]+")))
        require(set.direction in listOf("debit", "credit", "none"))
        require(set.samples.size == 4 && set.samples.map(::normalize).distinct().size == 4)
        require(set.sourceCaseIds.size == 4 && set.derivedSampleIndices.all { it in 0..3 })
        require(set.personalConstants.all { constant -> constant.isNotEmpty() && set.samples.all { constant in it } })
        require(set.personalValues.containsAll(set.personalConstants))
        require(set.personalValues.all { value -> value.isNotEmpty() && set.samples.any { value in it } })
        require(set.samples.map { detectDiscriminators(normalize(it)).strings("signature") }.distinct().size == 1)
        assertSemanticEvidence(buildStructure(set.samples, set.verifiedSenderNames).strings("anchors"), set.direction)
    }
}

@Serializable
data class TeachingGateFailure(
    val errorType: String,
    val reason: String?,
    val stage: String,
    val validationCheck: String?,
    val engineStage: String?,
    val sdkErrorCode: Int?,
    val aiCoreErrorCode: Int?,
    val aiCoreErrorType: Int?,
    val causes: List<String> = emptyList(),
)

fun teachingGateFailure(error: Exception, fallbackStage: String): TeachingGateFailure {
    val teacher = error as? TeacherError
    val causes = generateSequence(error as Throwable) { it.cause }.toList()
    val engine = causes.filterIsInstance<EngineError>().firstOrNull()
    val sdk = causes.filterIsInstance<GenAiException>().firstOrNull()
    return TeachingGateFailure(error.javaClass.name, teacher?.reason?.name,
        teacher?.stage?.name ?: fallbackStage,
        (teacher?.validationCheck ?: engine?.validationCheck)?.takeIf { it.matches(Regex("[a-z][a-z0-9:-]{0,79}")) },
        engine?.stage?.takeIf { it.matches(Regex("[a-z][a-z0-9-]{0,79}")) },
        sdk?.errorCode, sdk?.aiCoreErrorCode, sdk?.aiCoreErrorType,
        causes.drop(1).map { it.javaClass.name })
}

@Serializable
data class TeachingGateTyping(
    val responseKeysValid: Boolean,
    val requestedBlankCount: Int?,
    val returnedSlotCount: Int?,
    val direction: String?,
    val moneyProfile: String?,
    val role: String? = null,
)

@Serializable
data class TeachingGateCall(
    val task: String,
    val release: String,
    val requestedInferenceMode: String,
    val taskCall: Int,
    val sessionId: Int,
    val inferenceSource: String,
    val actualModel: String,
    val latencyMs: Double,
    val failure: TeachingGateFailure?,
    val typing: TeachingGateTyping?,
    val blankIndex: Int? = null,
)

@Serializable
data class TeachingGateAvailability(
    val release: String,
    val availability: String?,
    val failure: TeachingGateFailure?,
)

@Serializable
data class TeachingGateSourceSpan(
    val surfaceIndex: Int,
    val start: Int,
    val end: Int,
    val tokenIndices: List<Int>,
    val retainedTokenIndices: List<Int> = emptyList(),
)

@Serializable
data class TeachingGateFieldComparison(
    val slot: String,
    val equalsTruth: Boolean,
    val differenceClass: String?,
    val expectedSpans: List<TeachingGateSourceSpan> = emptyList(),
    val copiedSpans: List<TeachingGateSourceSpan> = emptyList(),
)

@Serializable
data class TeachingGateExtraction(val sampleIndex: Int, val attempt: Int, val fields: List<TeachingGateFieldComparison>)

@Serializable
data class TeachingGateCandidateMatch(val slot: String, val matchedSamples: List<Int>, val failedSamples: List<Int>)

@Serializable
data class TeachingGateUnresolved(val phase: Int, val blankIndex: Int, val candidates: List<TeachingGateCandidateMatch>)

@Serializable
data class TeachingGateRetainedPersonalSlot(
    val sampleIndex: Int,
    val slot: String,
    val dropped: Boolean,
    val check: String,
    val spans: List<TeachingGateSourceSpan> = emptyList(),
)

@Serializable
data class TeachingGateSetResult(
    val setId: String,
    val formatId: String,
    val language: String,
    val direction: String,
    val outcome: String,
    val trustedNamesCount: Int,
    val failure: TeachingGateFailure?,
    val inferenceSource: String,
    val latencyMs: Double,
    val personalValuesAbsent: Boolean?,
    val calls: List<TeachingGateCall>,
    val availability: List<TeachingGateAvailability>,
    val sessions: Int,
    val discardedSessions: Int,
    val foregroundEpochAtStart: Long,
    val foregroundEpochAtEnd: Long,
    val foregroundContinuous: Boolean,
    val derivedBlankCount: Int? = null,
    val fallbackBlankCount: Int? = null,
    val fallbackCalls: Int,
    val extractions: List<TeachingGateExtraction> = emptyList(),
    val unresolved: List<TeachingGateUnresolved> = emptyList(),
    val retainedPersonalSlots: List<TeachingGateRetainedPersonalSlot> = emptyList(),
)

fun teachingGatePassed(results: List<TeachingGateSetResult>, plannedSets: Int): Boolean =
    results.size == plannedSets && results.count { it.outcome == "pass" } >= 5 &&
        results.none { it.personalValuesAbsent == false } &&
        results.filter { it.outcome == "pass" }.all { it.personalValuesAbsent == true } &&
        results.all { it.foregroundContinuous && it.foregroundEpochAtStart == it.foregroundEpochAtEnd } &&
        results.flatMap { it.calls }.filter { it.failure == null }.all { it.inferenceSource == "ON_DEVICE" }

class TeachingGateRecordingSdk(
    private val delegate: NanoSdk,
    private val gateSet: TeachingGateSet? = null,
    private val truth: List<JsonObject> = gateSet?.truth ?: emptyList(),
) : NanoSdk {
    val calls = mutableListOf<TeachingGateCall>()
    val statuses = mutableListOf<TeachingGateAvailability>()
    val extractions = mutableListOf<TeachingGateExtraction>()
    val unresolved = mutableListOf<TeachingGateUnresolved>()
    val retainedPersonalSlots = mutableListOf<TeachingGateRetainedPersonalSlot>()
    private var derivationPhase = 0

    init {
        if (gateSet != null) {
            require(truth.size == gateSet.samples.size && truth.all { exactKeys(it.obj("fields"), SLOT_IDS) })
        }
    }

    private fun surfaces(value: JsonElement?): List<String> = when (value) {
        is JsonArray -> value.mapNotNull { (it as? JsonPrimitive)?.takeIf { item -> item.isString }?.content }
        is JsonPrimitive -> if (value.isString) listOf(value.content) else emptyList()
        else -> emptyList()
    }

    private fun sourceSpans(text: String, value: JsonElement?, retained: List<Int> = emptyList()): List<TeachingGateSourceSpan> {
        val folded = fold(normalize(text))
        val tokens = tokenize(folded)
        val values = if (value is JsonArray) value else listOfNotNull(value)
        return values.flatMapIndexed { surfaceIndex, value ->
            val copied = (value as? JsonPrimitive)?.takeIf { it.isString }?.content ?: return@flatMapIndexed emptyList()
            val surface = try {
                fold(normalize(copied))
            } catch (_: EngineError) {
                return@flatMapIndexed emptyList()
            }
            val length = scalarValues(surface).size
            kmpOccurrences(folded, surface).ints("positions").map { start ->
                val overlapping = tokens.indices.filter { tokens[it].start < start + length && tokens[it].end > start }
                TeachingGateSourceSpan(surfaceIndex, start, start + length, overlapping, overlapping.filter { it in retained })
            }
        }
    }

    private fun recordExtraction(prompt: String, response: JsonObject) {
        val set = gateSet ?: return
        if (!prompt.startsWith("Extract this financial alert locally,") && !prompt.startsWith("Alert: ")) return
        val sampleIndex = set.samples.indexOfFirst { prompt.endsWith("Alert: " + j(normalize(it))) }
        if (sampleIndex < 0) return
        val expected = truth[sampleIndex].obj("fields")
        val actual = response["fields"] as? JsonObject ?: return
        val profile = truth[sampleIndex].str("moneyProfile")
        val comparisons = SLOT_IDS.map { slot ->
            val wanted = expected[slot]
            val returned = actual[slot] ?: JsonNull
            val equals = wanted == returned
            val difference = when {
                equals -> null
                returned == JsonNull -> "missing"
                wanted == JsonNull -> "extra"
                SLOT_IDS.any { other -> other != slot && expected[other] != JsonNull && expected[other] == returned } -> "swapped-field"
                else -> {
                    val wantedSurfaces = surfaces(wanted)
                    val actualSurfaces = surfaces(returned)
                    val sameFormat = wantedSurfaces.isNotEmpty() && wantedSurfaces.size == actualSurfaces.size &&
                        wantedSurfaces.indices.all { index ->
                            val left = wantedSurfaces[index]
                            val right = actualSurfaces[index]
                            if (slot in listOf("amount", "balance", "fee", "availableBalance", "currency")) {
                                try {
                                    parseSlot(normalize(left), slot, profile) == parseSlot(normalize(right), slot, profile)
                                } catch (_: EngineError) {
                                    false
                                }
                            } else {
                                val leftDigits = scalarValues(left).mapNotNull(::decimal)
                                leftDigits.isNotEmpty() && leftDigits == scalarValues(right).mapNotNull(::decimal) &&
                                    left.filter { it.isLetter() } == right.filter { it.isLetter() }
                            }
                        }
                    if (sameFormat) "format" else "wrong-span"
                }
            }
            TeachingGateFieldComparison(slot, equals, difference,
                if (slot == "direction") emptyList() else sourceSpans(set.samples[sampleIndex], wanted),
                if (slot == "direction") emptyList() else sourceSpans(set.samples[sampleIndex], returned))
        }
        extractions += TeachingGateExtraction(sampleIndex, extractions.count { it.sampleIndex == sampleIndex } + 1, comparisons)
    }

    fun recordDerivation(structure: JsonObject, copied: List<PrivateExtraction>, derived: JsonObject) {
        val set = gateSet ?: return
        val texts = structure.strings("samples")
        val fixtureSamples = set.samples.map(::normalize)
        val sampleIndices = texts.map { fixtureSamples.indexOf(it) }
        if (texts.size != fixtureSamples.size || sampleIndices.any { it < 0 } || sampleIndices.distinct().size != texts.size) return
        val anchors = structure.strings("anchors")
        val captures = structure.array("captures").map { (it as JsonArray).map { value -> (value as JsonPrimitive).content } }
        val phase = derivationPhase++
        for (blank in derived.array("unresolved")) {
            val index = (blank as JsonPrimitive).content.toInt()
            val candidates = SLOT_IDS.filterNot { it == "direction" }.map { slot ->
                val matches = copied.indices.filter { sample -> surfaces(copied[sample].copied.obj("fields")[slot]).any { surface ->
                    matchesTypingCapture(captures[sample][index], surface, slot, copied[sample].moneyProfile, anchors[index])
                } }
                TeachingGateCandidateMatch(slot, matches.map { sampleIndices[it] }.sorted(),
                    copied.indices.filterNot { it in matches }.map { sampleIndices[it] }.sorted())
            }
            unresolved += TeachingGateUnresolved(phase, index, candidates)
        }
        for ((sampleIndex, extraction) in copied.withIndex()) {
            val sample = obj("text" to texts[sampleIndex], "retainedTokenIndices" to structure.array("mappings")[sampleIndex])
            val fields = extraction.copied.obj("fields")
            val values = listOf("holderName", "counterparty", "branch", "account", "phone", "reference", "other").flatMap { slot ->
                surfaces(fields[slot]).mapIndexed { index, surface -> obj("slot" to slot, "surface" to surface, "surfaceIndex" to index, "dropped" to false) }
            } + extraction.droppedCopiedValues.mapIndexed { index, value -> JsonObject(value + obj("dropped" to true,
                "surfaceIndex" to extraction.droppedCopiedValues.take(index).count { it.str("slot") == value.str("slot") })) }
            for (value in values) {
                val slot = value.str("slot")
                if (slot !in SLOT_IDS) continue
                val surface = value.str("surface")
                val normalized = normalize(surface)
                val projected = if (slot == "counterparty" && normalized.startsWith("TRF FROM ") &&
                    (0 until anchors.size - 1).any { index -> anchors[index].endsWith("TRF FROM ") &&
                        captures[sampleIndex][index] == normalized.removePrefix("TRF FROM ") })
                    normalized.removePrefix("TRF FROM ") else surface
                try {
                    enforceCopiedValueVeto(anchors, array(listOf(obj("slot" to slot, "surface" to projected))), extraction.moneyProfile, sample)
                } catch (error: EngineError) {
                    if (error.stage != "copied-value") throw error
                    val spans = sourceSpans(texts[sampleIndex], j(projected), sample.ints("retainedTokenIndices"))
                        .map { it.copy(surfaceIndex = (value["surfaceIndex"] as JsonPrimitive).content.toInt()) }
                    val finding = TeachingGateRetainedPersonalSlot(sampleIndices[sampleIndex], slot, value["dropped"] == JsonPrimitive(true), "copied-value", spans)
                    if (finding !in retainedPersonalSlots) retainedPersonalSlots += finding
                }
            }
        }
    }
    val fallbackCalls: Int
        get() = calls.count { it.task == AiTask.TYPING.name }
    var derivedBlankCount: Int? = null
        private set
    var fallbackBlankCount: Int? = null
        private set
    private var fallbackBlankIndex: Int? = null

    fun recordTypingCounts(derived: Int, fallback: Int) {
        derivedBlankCount = derived
        fallbackBlankCount = fallback
    }

    fun recordFallbackBlank(index: Int) {
        require(index >= 0)
        fallbackBlankIndex = index
    }

    var sessions = 0
        private set
    var discardedSessions = 0
        private set

    override suspend fun availability(release: ModelRelease): ModelAvailability {
        try {
            val status = delegate.availability(release)
            statuses += TeachingGateAvailability(release.name, status.name, null)
            return status
        } catch (error: Exception) {
            statuses += TeachingGateAvailability(release.name, null, teachingGateFailure(error, "AVAILABILITY"))
            throw error
        }
    }

    override suspend fun download(release: ModelRelease, progress: (Long) -> Unit) = delegate.download(release, progress)

    override fun session(mode: AiMode, release: ModelRelease): NanoSession {
        check(mode == AiMode.ONLY_ON_DEVICE && release == ModelRelease.STABLE)
        val session = delegate.session(mode, release)
        val sessionId = ++sessions
        return object : NanoSession {
            override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
                val taskCall = calls.count { it.task == task.name } + 1
                val start = System.nanoTime()
                try {
                    val result = session.generate(task, prompt, readingSchema)
                    if (task == AiTask.EXTRACTION) recordExtraction(prompt, result.value)
                    val typing = if (task == AiTask.TYPING) {
                        val value = result.value
                        TeachingGateTyping(exactKeys(value, listOf("role")), 1, value.size, null, null,
                            value.stringOrNull("role")?.takeIf { it in SLOT_IDS && it != "direction" })
                    } else null
                    calls += TeachingGateCall(task.name, release.name, mode.name, taskCall, sessionId,
                        result.origin.name, result.modelVersion?.takeIf { it.isNotBlank() } ?: "unresolved",
                        (System.nanoTime() - start) / 1_000_000.0, null, typing,
                        fallbackBlankIndex.takeIf { task == AiTask.TYPING })
                    return result
                } catch (error: Exception) {
                    calls += TeachingGateCall(task.name, release.name, mode.name, taskCall, sessionId,
                        "unresolved", "unresolved", (System.nanoTime() - start) / 1_000_000.0,
                        teachingGateFailure(error, task.name), null,
                        fallbackBlankIndex.takeIf { task == AiTask.TYPING })
                    throw error
                }
            }

            override fun discard() {
                session.discard()
                discardedSessions++
            }
        }
    }
}
