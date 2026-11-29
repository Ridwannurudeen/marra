package xyz.marra.p1

import com.google.mlkit.genai.common.GenAiException
import java.io.File
import java.time.Duration
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume
import org.junit.Test
import xyz.marra.ai.AiMode
import xyz.marra.ai.AiResponse
import xyz.marra.ai.AiTask
import xyz.marra.ai.InferenceOrigin
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.NanoSdk
import xyz.marra.ai.NanoSession
import xyz.marra.ai.NanoTeacher
import xyz.marra.ai.ReadingSchema
import xyz.marra.ai.TeachingService

/**
 * Deterministic host replay of a frozen P1 on-device extraction receipt.
 *
 * Feeds every recorded Nano response (CATEGORY / EXTRACTION, in order, including
 * the recorded BUSY retries) back through the *current* production extraction path
 * (TeachingService.extractPrivate -> NanoTeacher.complete -> a fake NanoSdk) and scores
 * the result with the frozen P1Scoring. The receipt path is supplied out-of-band so that no
 * private receipt is ever committed; the report is written to an out-of-repo path.
 *
 * When a recorded call carries a `promptSha256`, the prompt the current production path
 * builds is re-hashed and reported per call as `promptDrift` (true/false, or null for old
 * receipts without the field). With strict mode on, any true drift fails the test.
 *
 * System properties (also mirrored by env vars):
 *   p1.replay.receipt       -> absolute path to the raw P1 receipt JSON (e.g. p1-stable-*.json)
 *   p1.replay.report        -> absolute path for the JSON report (default: <tmp>/p1-replay-report.json)
 *   p1.replay.strictPrompt  -> "true"/"1" (or P1_REPLAY_STRICT_PROMPT) to fail on prompt drift
 *   p1.replay.cases         -> absolute path to an alternative fixture (P1_REPLAY_CASES env var).
 *                              When set, the replay loads that fixture instead of the bundled
 *                              p1-cases.json, takes the expected case count from the receipt and
 *                              the fixture (they must match; no fixed 121), and skips the historical
 *                              25 Nov receipt-equality assertion. The frozen scorer is unchanged.
 *
 * When no receipt is supplied the test is SKIPPED (not passed), so `:app:testProductionDebugUnitTest`
 * stays green without the private file.
 */
class P1ReplayTest {

    internal class RecordedCall(
        val task: String,
        val attempt: Int,
        val inferenceSource: String,
        val actualModel: String,
        val errorCode: Int?,
        val retryDelayMs: Long?,
        val response: JsonObject?,
        val promptSha256: String?,
    )

    /** Replays one case's recorded calls, in order, through a fake SDK. */
    internal class ReplaySdk(private val calls: List<RecordedCall>) : NanoSdk {
        private val counters = mutableMapOf<String, Int>()
        val driftByCall = mutableMapOf<String, Boolean?>()

        override suspend fun availability(release: ModelRelease): ModelAvailability = ModelAvailability.AVAILABLE

        override suspend fun download(release: ModelRelease, progress: (Long) -> Unit) = Unit

        override fun session(mode: AiMode, release: ModelRelease): NanoSession = object : NanoSession {
            override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
                val attempt = counters.merge(task.name, 1, Int::plus)!!
                val call = calls.firstOrNull { it.task == task.name && it.attempt == attempt }
                    ?: error("replay out of sync: no recorded call for task=${task.name} attempt=$attempt")
                driftByCall["${task.name}:$attempt"] = p1PromptDrift(call.promptSha256, prompt)
                if (call.errorCode != null) {
                    val code = call.errorCode
                    throw when (code) {
                        // 9 = GenAiException.ErrorCode.BUSY -> NanoTeacher retries on a fresh session.
                        9 -> GenAiException(IllegalStateException("replay-busy"),
                            GenAiException.ErrorCode.BUSY, Duration.ofMillis(call.retryDelayMs ?: 0L))
                        // 11 = GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR -> not retried.
                        11 -> GenAiException(IllegalStateException("replay-policy"),
                            GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)
                        else -> error("unexpected recorded SDK error code $code")
                    }
                }
                return AiResponse(
                    call.response!!,
                    if (call.inferenceSource == "ON_DEVICE") InferenceOrigin.ON_DEVICE else InferenceOrigin.UNKNOWN,
                    call.actualModel.takeIf { it != "unresolved" },
                )
            }

            override fun discard() = Unit
        }
    }

    /** What one replay run produced, returned for callers to assert against. */
    internal class ReplayOutcome(
        val report: JsonObject,
        val allMatched: Boolean,
        val anyPromptDrift: Boolean,
        val replayed: Map<String, Pair<Int, Int>>,
    )

    companion object {
    private fun strings(value: JsonObject): Map<String, String?> = value.mapValues { (_, item) ->
        if (item == JsonNull) null else item.jsonPrimitive.content
    }

    /**
     * Runs the replay and writes the report to [reportPath]. [overrideCasesPath], when non-null,
     * points at an alternative fixture; otherwise the bundled `p1-cases.json` is used and the
     * historical 121-case / 25 Nov receipt-equality behaviour is in force.
     */
    internal suspend fun runReplay(
        receiptPath: String,
        reportPath: String,
        strictPrompt: Boolean,
        overrideCasesPath: String?,
        classLoader: ClassLoader,
    ): ReplayOutcome {
        val receipt = Json.parseToJsonElement(File(receiptPath).readText()).jsonObject
        val fixture = if (overrideCasesPath != null) {
            Json.parseToJsonElement(File(overrideCasesPath).readText()).jsonObject
        } else {
            Json.parseToJsonElement(
                classLoader.getResourceAsStream("p1-cases.json")!!
                    .bufferedReader().use { it.readText() }).jsonObject
        }
        val fixtureCases = fixture.getValue("cases").jsonArray.map { it.jsonObject }
        val byId = fixtureCases
            .associateBy { it.getValue("id").jsonPrimitive.content }

        val receiptCases = receipt.getValue("cases").jsonArray.map { it.jsonObject }
        if (overrideCasesPath == null) {
            assertEquals(121, receiptCases.size)
        } else {
            assertEquals(fixtureCases.size, receiptCases.size)
        }

        data class CaseRun(
            val caseId: String, val language: String, val outcome: String, val stage: String?,
            val check: String?, val slot: String?, val surface: String?, val sdkCode: Int?,
            val moneyProfile: String?, val detail: Map<String, JsonObject>,
            val fieldSource: Map<String, String>, val matched: Boolean,
            val promptDrifts: List<Boolean?>,
        )

        val runs = mutableListOf<CaseRun>()
        for (recorded in receiptCases) {
            val id = recorded.getValue("caseId").jsonPrimitive.content
            val planned = byId.getValue(id)
            val text = planned.getValue("text").jsonPrimitive.content
            val truth = strings(planned.getValue("truth").jsonObject)
            val recordedCalls = recorded.getValue("calls").jsonArray.map { call ->
                val obj = call.jsonObject
                val err = obj["error"]?.takeUnless { it == JsonNull }?.jsonObject
                RecordedCall(
                    task = obj.getValue("task").jsonPrimitive.content,
                    attempt = obj.getValue("attempt").jsonPrimitive.content.toInt(),
                    inferenceSource = obj.getValue("inferenceSource").jsonPrimitive.content,
                    actualModel = obj.getValue("actualModel").jsonPrimitive.content,
                    errorCode = err?.get("errorCode")?.takeUnless { it == JsonNull }?.jsonPrimitive?.content?.toInt(),
                    retryDelayMs = err?.get("retryDelayMs")?.takeUnless { it == JsonNull }?.jsonPrimitive?.content?.toLong(),
                    response = obj["response"]?.takeUnless { it == JsonNull }?.jsonObject,
                    promptSha256 = obj["promptSha256"]?.takeUnless { it == JsonNull }?.jsonPrimitive?.content,
                )
            }
            val sdk = ReplaySdk(recordedCalls)
            val nano = NanoTeacher(sdk, { true })
            val teaching = TeachingService(nano)

            var outcome = "accepted"
            var stage: String? = null
            var check: String? = null
            var slot: String? = null
            var surface: String? = null
            var sdkCode: Int? = null
            var copied: Map<String, String?>? = null
            var moneyProfile: String? = null
            try {
                val extracted = teaching.extractPrivate(text, release = ModelRelease.STABLE)
                copied = P1Scoring.copiedSlots(extracted.copied)
                moneyProfile = extracted.moneyProfile
            } catch (failure: Exception) {
                outcome = "refused"
                val teacherError = failure as? xyz.marra.ai.TeacherError
                stage = teacherError?.stage?.name
                check = teacherError?.validationCheck
                slot = teacherError?.slot
                surface = teacherError?.surface
                val genAi = generateSequence(failure as Throwable) { it.cause }
                    .filterIsInstance<GenAiException>().firstOrNull()
                sdkCode = genAi?.errorCode
            }

            val score = P1Scoring.scoreSlots(truth, copied)
            val detail = score.detail.mapValues { (_, d) ->
                buildJsonObject {
                    put("truth", d.truth)
                    put("got", d.got?.let(::JsonPrimitive) ?: JsonNull)
                    put("ok", d.ok)
                }
            }
            val fieldSource = score.detail.keys.associateWith { field ->
                val wire = when (field) {
                    "available_balance" -> "availableBalance"
                    "holder_name" -> "holderName"
                    else -> field
                }
                when {
                    copied == null -> "unscored-refused"
                    copied[wire] != null -> "model-copy"
                    else -> "null"
                }
            }

            val recordedOutcome = recorded.getValue("outcome").jsonPrimitive.content
            val recordedScore = recorded.getValue("score").jsonObject
            val recordedDetail = recordedScore.getValue("detail").jsonObject
            val matched = outcome == recordedOutcome &&
                score.correct == recordedScore.getValue("correct").jsonPrimitive.content.toInt() &&
                score.total == recordedScore.getValue("total").jsonPrimitive.content.toInt() &&
                detail.keys.all { key ->
                    val rd = recordedDetail.getValue(key).jsonObject
                    rd.getValue("ok").jsonPrimitive.content.toBoolean() ==
                        detail.getValue(key).getValue("ok").jsonPrimitive.content.toBoolean()
                }

            val drifts = recordedCalls.map { sdk.driftByCall["${it.task}:${it.attempt}"] }
            runs += CaseRun(id, planned.getValue("language").jsonPrimitive.content, outcome,
                stage, check, slot, surface, sdkCode, moneyProfile, detail, fieldSource, matched, drifts)
        }

        // Per-language totals, replayed vs the receipt.
        val receiptLanguages = receipt.getValue("languages").jsonObject
        val languageNames = if (overrideCasesPath == null) {
            listOf("en", "fr", "sw", "ha", "pt", "hi", "id", "ar")
        } else {
            receiptLanguages.keys.toList()
        }
        val replayed = languageNames.associateWith { lang ->
            val cases = runs.filter { it.language == lang }
            cases.sumOf { run ->
                run.detail.values.count { it.getValue("ok").jsonPrimitive.content.toBoolean() }
            } to receiptLanguages.getValue(lang).jsonObject.getValue("total").jsonPrimitive.content.toInt()
        }

        val allMatched = runs.all { it.matched } &&
            languageNames.all { lang ->
                replayed.getValue(lang).first ==
                    receiptLanguages.getValue(lang).jsonObject.getValue("correct").jsonPrimitive.content.toInt()
            }

        val anyPromptDrift = runs.flatMap { it.promptDrifts }.filterNotNull().any { it }

        val fixtureName = if (overrideCasesPath != null) File(overrideCasesPath).name else "p1-cases.json"

        val report = buildJsonObject {
            put("receipt", receiptPath)
            put("fixture", fixtureName)
            put("allCasesMatched", allMatched)
            put("strictPrompt", strictPrompt)
            put("anyPromptDrift", anyPromptDrift)
            put("languages", buildJsonObject {
                for (lang in languageNames) {
                    val (correct, total) = replayed.getValue(lang)
                    val expected = receiptLanguages.getValue(lang).jsonObject.getValue("correct").jsonPrimitive.content.toInt()
                    put(lang, buildJsonObject {
                        put("replayed", "$correct/$total")
                        put("receipt25Nov", "$expected/$total")
                        put("match", correct == expected)
                    })
                }
            })
            put("cases", buildJsonArray {
                for (run in runs) {
                    add(buildJsonObject {
                        put("caseId", run.caseId)
                        put("language", run.language)
                        put("outcome", run.outcome)
                        put("error", if (run.outcome == "refused") buildJsonObject {
                            put("stage", run.stage?.let(::JsonPrimitive) ?: JsonNull)
                            put("validationCheck", run.check?.let(::JsonPrimitive) ?: JsonNull)
                            put("slot", run.slot?.let(::JsonPrimitive) ?: JsonNull)
                            put("surface", run.surface?.let(::JsonPrimitive) ?: JsonNull)
                            put("sdkErrorCode", run.sdkCode?.let(::JsonPrimitive) ?: JsonNull)
                        } else JsonNull)
                        put("moneyProfile", run.moneyProfile?.let(::JsonPrimitive) ?: JsonNull)
                        put("detail", run.detail.let { map -> buildJsonObject { map.forEach { (k, v) -> put(k, v) } } })
                        put("fieldSource", buildJsonObject { run.fieldSource.forEach { (k, v) -> put(k, v) } })
                        put("matched", run.matched)
                        put("promptDrifts", buildJsonArray {
                            for (drift in run.promptDrifts) add(if (drift == null) JsonNull else JsonPrimitive(drift))
                        })
                    })
                }
            })
        }
        File(reportPath).parentFile?.mkdirs()
        File(reportPath).writeText(report.toString())
        println("P1 replay report written: $reportPath")
        println("Replay matched receipt across all cases: $allMatched")
        for (lang in languageNames) {
            val (correct, total) = replayed.getValue(lang)
            val expected = receiptLanguages.getValue(lang).jsonObject.getValue("correct").jsonPrimitive.content.toInt()
            println("  $lang: replayed=$correct/$total receipt=$expected/$total")
        }
        return ReplayOutcome(report, allMatched, anyPromptDrift, replayed)
    }
    }

    @Test
    fun replayReproducesFrozenGate() = runTest {
        val receiptPath = System.getProperty("p1.replay.receipt")
            ?: System.getenv("P1_REPLAY_RECEIPT")

        Assume.assumeTrue("no P1 replay receipt provided; test skipped", receiptPath != null)

        val reportPath = System.getProperty("p1.replay.report")
            ?: System.getenv("P1_REPLAY_REPORT")
            ?: File(System.getProperty("java.io.tmpdir"), "p1-replay-report.json").absolutePath

        val strictPrompt = System.getProperty("p1.replay.strictPrompt").let { it == "true" || it == "1" }
            || System.getenv("P1_REPLAY_STRICT_PROMPT").let { it == "true" || it == "1" }

        val overrideCasesPath = System.getProperty("p1.replay.cases")
            ?: System.getenv("P1_REPLAY_CASES")

        val outcome = runReplay(receiptPath!!, reportPath, strictPrompt, overrideCasesPath, javaClass.classLoader!!)

        if (overrideCasesPath == null) {
            assertTrue("replay diverged from the 25 Nov receipt; see $reportPath", outcome.allMatched)
        }
        assertFalse("strict prompt mode enabled: prompt drift detected; see $reportPath", strictPrompt && outcome.anyPromptDrift)
    }
}
