package xyz.marra.p1

import com.google.mlkit.genai.common.GenAiException
import java.security.MessageDigest
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import marra.EngineError
import marra.array
import marra.assertSemanticEvidence
import marra.buildStructure
import marra.emptyFields
import marra.j
import marra.normalize
import marra.obj
import marra.str
import marra.strings
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.ai.AiMode
import xyz.marra.ai.AiResponse
import xyz.marra.ai.AiTask
import xyz.marra.ai.InferenceOrigin
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.NanoTeacher
import xyz.marra.ai.RecordingNanoSdk
import xyz.marra.ai.TeacherError
import xyz.marra.ai.TeachingInput
import xyz.marra.ai.TeachingService

class TeachingGateTest {
    private fun fixture(): TeachingGateFixture = Json.decodeFromString(
        javaClass.classLoader!!.getResourceAsStream("teaching-gate-cases.json")!!.bufferedReader().use { it.readText() })

    @Test fun sixFictionalFourSampleSetsHaveOneDiscriminatorSignatureEachAndBuildOnHost() {
        val fixture = fixture()
        validateTeachingGateFixture(fixture)
        assertEquals(6, fixture.sets.size)
        assertEquals(24, fixture.sets.sumOf { it.samples.size })
        assertEquals(mapOf("en" to 4, "fr" to 2), fixture.sets.groupingBy { it.language }.eachCount())
        assertEquals(setOf("kopa", "h01", "h04"), fixture.sets.map { it.formatId }.toSet())
    }

    @Test fun everyFixtureRetainsTheEngineEvidenceRequiredForItsDeclaredDirection() {
        for (set in fixture().sets) assertSemanticEvidence(buildStructure(set.samples, set.verifiedSenderNames).strings("anchors"), set.direction)
    }

    @Test fun originalsStayExactAndEveryDerivativeNamesItsFictionalFormatSource() {
        val cases = Json.parseToJsonElement(javaClass.classLoader!!.getResourceAsStream("p1-cases.json")!!
            .bufferedReader().use { it.readText() }).jsonObject.getValue("cases").jsonArray.map { it.jsonObject }
            .associateBy { it.getValue("id").jsonPrimitive.content }
        var originals = 0
        var derivatives = 0
        for (set in fixture().sets) for ((index, caseId) in set.sourceCaseIds.withIndex()) {
            val source = cases.getValue(caseId)
            assertEquals(set.id, set.formatId, source.getValue("formatId").jsonPrimitive.content)
            assertEquals(set.id, set.language, source.getValue("language").jsonPrimitive.content)
            assertEquals(set.id, set.direction, source.getValue("truth").jsonObject.getValue("direction").jsonPrimitive.content)
            if (index in set.derivedSampleIndices) {
                assertFalse(set.id, source.getValue("text").jsonPrimitive.content == set.samples[index])
                derivatives++
            } else {
                assertTrue(set.id, source.getValue("text").jsonPrimitive.content == set.samples[index])
                originals++
            }
        }
        assertEquals(10, originals)
        assertEquals(14, derivatives)
    }

    @Test fun kopaSetIsExactlyTheFourDebitAlertsFromTheBrief() {
        val set = fixture().sets.single { it.id == "kopa-debit" }
        val digest = MessageDigest.getInstance("SHA-256").digest(set.samples.joinToString("\n").toByteArray())
            .joinToString("") { "%02x".format(it) }
        assertEquals("a5c7e7ade0ece5752d894b179d39e986edea3f09d398f0b444dbad71ec3b45af", digest)
        assertTrue(set.personalConstants == listOf("XX4821"))
        assertTrue(set.verifiedSenderNames.isEmpty())
    }

    @Test fun mixedDebitCreditSetIsRejectedBeforeAnyDeviceCall() {
        val fixture = fixture()
        val first = fixture.sets.first()
        val mixed = first.copy(samples = first.samples.dropLast(1) + first.samples.last().replace("| DR |", "| CR |"))
        val error = runCatching { validateTeachingGateFixture(fixture.copy(sets = listOf(mixed) + fixture.sets.drop(1))) }.exceptionOrNull()
        assertTrue(error is IllegalArgumentException)
        assertTrue(runCatching { buildStructure(mixed.samples) }.exceptionOrNull().let { it is EngineError && it.stage == "partition" })
    }

    @Test fun unchangedMaskedAccountAndPersonalFrenchWordsAreAlwaysBlanked() {
        val fixture = fixture()
        val kopaSet = fixture.sets.single { it.id == "kopa-debit" }
        val kopa = buildStructure(kopaSet.samples, kopaSet.verifiedSenderNames)
        assertTrue(kopa.array("literalTokens").none { (it as JsonObject).str("text").contains("XX4821") })
        assertTrue(kopa.array("captures").all { row -> row.jsonArray.any { "XX4821" in it.jsonPrimitive.content } })
        val frenchSet = fixture.sets.single { it.id == "qelvorie-credit" }
        val french = buildStructure(frenchSet.samples, frenchSet.verifiedSenderNames)
        assertTrue(frenchSet.personalConstants.none { personal -> french.strings("anchors").any { personal in it } })
        assertTrue(french.array("captures").all { row ->
            row.jsonArray.any { frenchSet.personalConstants.first() in it.jsonPrimitive.content }
        })
    }

    @Test fun extractionTruthPreparesAllSixSetsWithoutTypingCalls() = runTest {
        val vectorFile = generateSequence(java.io.File(".").canonicalFile) { it.parentFile }
            .map { java.io.File(it, "engine/vectors/TYPING-FIX2.json") }.first { it.isFile }
        val vectors = Json.parseToJsonElement(vectorFile.readText()).jsonObject.getValue("vectors").jsonArray
            .flatMap { it.jsonObject.getValue("cases").jsonArray }.map { it.jsonObject }
            .filter { it.str("name").startsWith("host-") }.associateBy { it.str("name").removePrefix("host-") }
        for (set in fixture().sets) {
            val vector = vectors.getValue(set.id)
            assertEquals("prepareTeaching", vector.str("operation"))
            val typing = vector.getValue("input").jsonObject.getValue("typing").jsonObject
            val truths = vector.getValue("input").jsonObject.getValue("samples").jsonArray.map { it.jsonObject }
            assertEquals(set.samples, truths.map { it.str("text") })
            val tasks = mutableListOf<AiTask>()
            val sdk = RecordingNanoSdk().apply {
                generateAction = { task, prompt, _ ->
                    tasks += task
                    val result = when (task) {
                        AiTask.CATEGORY -> obj("category" to "bank_alert")
                        AiTask.TYPING -> error("typing must not run when extractions resolve every blank")
                        AiTask.EXTRACTION -> {
                            val text = (Json.parseToJsonElement(prompt.substringAfter("Alert: ")) as kotlinx.serialization.json.JsonPrimitive).content
                            val extraction = truths.single { normalize(it.str("text")) == text }.getValue("extraction").jsonObject
                            obj("fields" to extraction.getValue("fields"), "unsupportedComposite" to extraction.getValue("unsupportedComposite"),
                                "moneyProfile" to typing.getValue("moneyProfile"))
                        }
                        AiTask.UNKNOWN, AiTask.READING -> error("unexpected request $task")
                    }
                    AiResponse(result, InferenceOrigin.ON_DEVICE, "synthetic-model")
                }
            }
            val counts = mutableListOf<Pair<Int, Int>>()
            val result = try { TeachingService(NanoTeacher(sdk, { true }), typingCounts = { derived, fallback -> counts += derived to fallback }).preparePublic(TeachingInput(set.samples,
                obj("kind" to "app", "package" to "com.android.shell"), set.verifiedSenderNames, false))
            } catch (error: TeacherError) { throw AssertionError("${set.id}: ${error.stage}/${error.validationCheck}/${error.slot}", error) }
            assertTrue(set.id, set.personalValuesAbsent(result.prepared))
            assertEquals(set.id, typing, result.prepared.getValue("typing"))
            assertEquals(set.id, listOf(typing.getValue("slots").jsonArray.size to 0), counts)
            assertEquals(set.id, listOf(AiTask.CATEGORY) + List(4) { AiTask.EXTRACTION }, tasks)
            if (set.formatId == "kopa") assertFalse(result.prepared.str("canonical").contains("Kopa"))
        }
    }

    @Test fun personalValueCheckDetectsRecasedValues() {
        val set = fixture().sets.first().copy(personalValues = listOf("Neruli Vosken", "Straße"))
        assertFalse(set.personalValuesAbsent(obj("canonical" to "dear NERULI VOSKEN, debit NGN ")))
        assertFalse(set.personalValuesAbsent(obj("canonical" to "STRASSE branch debit NGN ")))
        assertTrue(set.personalValuesAbsent(obj("canonical" to "Public bank debit NGN ")))
    }

    @Test fun safeFailuresPreserveEngineChecksWithoutExceptionMessageOrSurface() {
        for (check in listOf("audit", "discriminator-flagged", "typing", "direction", "copied-value")) {
            val failure = teachingGateFailure(TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.ENGINE,
                EngineError(check), slot = "holderName", surface = "FictionalSensitiveSurface", validationCheck = check), "unresolved")
            assertEquals("ENGINE", failure.stage)
            assertEquals(check, failure.validationCheck)
            assertEquals(check, failure.engineStage)
            val serialized = Json.encodeToString(failure)
            assertFalse(serialized.contains("FictionalSensitiveSurface"))
            assertFalse(serialized.contains("holderName"))
            assertFalse(serialized.contains("message"))
            assertEquals(failure, Json.decodeFromString<TeachingGateFailure>(serialized))
        }
        val failure = teachingGateFailure(TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.ENGINE,
            IllegalStateException("FictionalRawMessage"), validationCheck = "Fictional Raw Value"), "unresolved")
        assertNull(failure.validationCheck)
        assertFalse(Json.encodeToString(failure).contains("FictionalRawMessage"))
    }

    @Test fun safeFailureSeparatesTypingStageAndItsNamedSubcheckThroughTheCause() {
        val cause = EngineError("typing", "typing:extraction-mismatch")
        for (error in listOf(cause, TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.ENGINE, cause))) {
            val failure = teachingGateFailure(error, "ENGINE")
            assertEquals("ENGINE", failure.stage)
            assertEquals("typing", failure.engineStage)
            assertEquals("typing:extraction-mismatch", failure.validationCheck)
            assertFalse(Json.encodeToString(failure).contains("fields"))
        }
    }

    @Test fun recorderRetainsCountsAndRoleEnumsWithoutPrivateResponseOrPromptValues() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { task, _, _ -> AiResponse(when (task) {
                AiTask.TYPING -> obj("role" to "account", "extra" to "FictionalRawResponse")
                else -> obj("fields" to JsonObject(emptyFields("debit") + obj("holderName" to "FictionalCopiedHolder",
                    "account" to "XX9991")), "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT")
            }, InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        recorder.recordTypingCounts(7, 1)
        val nano = NanoTeacher(recorder, { true })
        nano.complete(AiTask.TYPING, "FictionalPrivatePrompt")
        nano.complete(AiTask.EXTRACTION, "FictionalPrivatePrompt")
        val typing = recorder.calls.first().typing!!
        assertFalse(typing.responseKeysValid)
        assertEquals(1, typing.requestedBlankCount)
        assertEquals(2, typing.returnedSlotCount)
        assertNull(typing.direction)
        assertNull(typing.moneyProfile)
        assertEquals("account", typing.role)
        assertEquals(7, recorder.derivedBlankCount)
        assertEquals(1, recorder.fallbackBlankCount)
        assertEquals(1, recorder.fallbackCalls)
        assertNull(recorder.calls.last().typing)
        assertEquals(2, recorder.sessions)
        assertEquals(2, recorder.discardedSessions)
        assertTrue(recorder.calls.all { it.inferenceSource == "ON_DEVICE" && it.requestedInferenceMode == "ONLY_ON_DEVICE" && it.release == "STABLE" })
        val serialized = Json.encodeToString(recorder.calls)
        for (privateValue in listOf("FictionalRawResponse", "FictionalCopiedHolder", "XX9991", "FictionalPrivatePrompt"))
            assertFalse(serialized.contains(privateValue))
        assertFalse(serialized.contains("fields"))
        assertFalse(serialized.contains("XX9991"))
    }

    @Test fun safeFailureRecordsOnlyCauseClassNames() {
        val error = IllegalStateException("FictionalOuterMessage",
            IllegalArgumentException("FictionalCauseMessage", UnsupportedOperationException("FictionalRootMessage")))
        val failure = teachingGateFailure(error, "ENGINE")
        val record = Json.encodeToJsonElement(failure).jsonObject
        assertEquals("java.lang.IllegalStateException", failure.errorType)
        assertEquals(array(listOf("java.lang.IllegalArgumentException", "java.lang.UnsupportedOperationException")), record["causes"])
        for (message in listOf("FictionalOuterMessage", "FictionalCauseMessage", "FictionalRootMessage"))
            assertFalse(record.toString().contains(message))
    }

    @Test fun invalidFallbackRoleNeverCopiesResponseText() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("role" to "FictionalPrivateValue"),
                InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        NanoTeacher(recorder, { true }).complete(AiTask.TYPING, "FictionalPrivatePrompt")
        val typing = recorder.calls.single().typing!!
        assertTrue(typing.responseKeysValid)
        assertEquals(1, typing.requestedBlankCount)
        assertEquals(1, typing.returnedSlotCount)
        assertNull(typing.direction)
        assertNull(typing.moneyProfile)
        assertNull(typing.role)
        assertFalse(Json.encodeToString(recorder.calls).contains("FictionalPrivateValue"))
    }

    @Test fun fallbackRecordKeepsOnlyTheReturnedRoleEnum() = runTest {
        for (role in marra.SLOT_IDS.filterNot { it == "direction" }) {
            val sdk = RecordingNanoSdk().apply {
                generateAction = { _, _, _ -> AiResponse(obj("role" to role), InferenceOrigin.ON_DEVICE, "synthetic-model") }
            }
            val recorder = TeachingGateRecordingSdk(sdk)
            NanoTeacher(recorder, { true }).complete(AiTask.TYPING, "FictionalPrivatePrompt")
            val record = Json.encodeToJsonElement(recorder.calls.single()).jsonObject
            assertEquals(j(role), record["typing"]!!.jsonObject["role"])
            assertFalse(record.toString().contains("FictionalPrivatePrompt"))
        }
    }

    @Test fun recorderCountsEachPerBlankFallbackCallIncludingFreshSessionRetry() = runTest {
        var typingCalls = 0
        val sdk = RecordingNanoSdk().apply {
            generateAction = { task, _, _ ->
                if (task == AiTask.TYPING && ++typingCalls == 1)
                    throw GenAiException(IllegalStateException("FictionalPrivateFailure"), GenAiException.ErrorCode.BUSY)
                AiResponse(if (task == AiTask.TYPING) obj("role" to "account") else obj(),
                    InferenceOrigin.ON_DEVICE, "synthetic-model")
            }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        recorder.recordTypingCounts(7, 2)
        val nano = NanoTeacher(recorder, { true })
        nano.complete(AiTask.CATEGORY, "FictionalPrivatePrompt")
        recorder.recordFallbackBlank(2)
        nano.complete(AiTask.TYPING, "FictionalPrivateFirstCapture")
        recorder.recordFallbackBlank(5)
        nano.complete(AiTask.TYPING, "FictionalPrivateSecondCapture")
        nano.complete(AiTask.EXTRACTION, "FictionalPrivatePrompt")
        val fallbacks = recorder.calls.filter { it.task == "TYPING" }
        assertEquals(3, recorder.fallbackCalls)
        assertEquals(7, recorder.derivedBlankCount)
        assertEquals(2, recorder.fallbackBlankCount)
        assertEquals(listOf(1, 2, 3), fallbacks.map { it.taskCall })
        assertEquals(listOf(2, 3, 4), fallbacks.map { it.sessionId })
        assertEquals(listOf(2, 2, 5), fallbacks.map { it.blankIndex })
        assertNull(fallbacks.first().typing)
        assertEquals(listOf("account", "account"), fallbacks.drop(1).map { it.typing?.role })
        assertNotNull(fallbacks.first().failure)
        assertTrue(fallbacks.drop(1).all { it.failure == null && it.typing?.responseKeysValid == true })
        assertEquals(5, recorder.sessions)
        assertEquals(5, recorder.discardedSessions)
        val result = TeachingGateSetResult("fictional-set", "kopa", "en", "debit", "pass", 0, null,
            "ON_DEVICE", 1.0, true, recorder.calls.toList(), recorder.statuses.toList(), recorder.sessions,
            recorder.discardedSessions, 0, 0, true, recorder.derivedBlankCount, recorder.fallbackBlankCount,
            recorder.fallbackCalls)
        val serialized = Json.encodeToJsonElement(result).jsonObject
        assertEquals(j(3), serialized["fallbackCalls"])
        assertFalse(serialized.toString().contains("FictionalPrivate"))
        assertNull(recorder.calls.first().blankIndex)
        assertNull(recorder.calls.last().blankIndex)
    }

    @Test fun recorderCountsZeroFallbackCallsBeforeGenerationAndFailedCallsSeparatelyFromBlanks() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> throw IllegalStateException("FictionalPrivateFailure") }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        recorder.recordTypingCounts(7, 2)
        assertEquals(0, recorder.fallbackCalls)
        assertTrue(runCatching { NanoTeacher(recorder, { false }).complete(AiTask.TYPING, "FictionalPrivatePrompt") }.isFailure)
        assertEquals(0, recorder.fallbackCalls)
        assertTrue(runCatching { NanoTeacher(recorder, { true }).complete(AiTask.TYPING, "FictionalPrivatePrompt") }.isFailure)
        assertEquals(1, recorder.fallbackCalls)
        assertEquals(2, recorder.fallbackBlankCount)
        assertNotNull(recorder.calls.single().failure)
    }

    @Test fun deviceTargetRequiresFivePassesCompleteCoverageAndZeroRetainedPersonalValues() {
        val call = TeachingGateCall("TYPING", "STABLE", "ONLY_ON_DEVICE", 1, 1,
            "ON_DEVICE", "synthetic-model", 1.0, null, null)
        val results = fixture().sets.map { set ->
            TeachingGateSetResult(set.id, set.formatId, set.language, set.direction, "pass",
                set.verifiedSenderNames.size, null, "ON_DEVICE", 1.0, true, listOf(call),
                emptyList(), 1, 1, 0, 0, true, fallbackCalls = 1)
        }
        assertTrue(teachingGatePassed(results, 6))
        val oneFailure = results.dropLast(1) + results.last().copy(outcome = "failed", personalValuesAbsent = null)
        assertTrue(teachingGatePassed(oneFailure, 6))
        assertFalse(teachingGatePassed(results.dropLast(1), 6))
        assertFalse(teachingGatePassed(oneFailure.drop(1) + results.first().copy(outcome = "failed"), 6))
        assertFalse(teachingGatePassed(results.dropLast(1) + results.last().copy(personalValuesAbsent = false), 6))
        assertFalse(teachingGatePassed(oneFailure.dropLast(1) + oneFailure.last().copy(personalValuesAbsent = false), 6))
        assertFalse(teachingGatePassed(results.dropLast(1) + results.last().copy(personalValuesAbsent = null), 6))
        assertFalse(teachingGatePassed(results.dropLast(1) + results.last().copy(foregroundContinuous = false), 6))
        assertFalse(teachingGatePassed(results.dropLast(1) + results.last().copy(foregroundEpochAtEnd = 1), 6))
        assertFalse(teachingGatePassed(results.dropLast(1) + results.last().copy(
            calls = listOf(call.copy(inferenceSource = "IN_CLOUD"))), 6))
    }

    @Test fun recorderKeepsFailureStageCheckAndUnresolvedSourceWithoutSurface() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> throw TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.TYPING,
                IllegalStateException("FictionalRawFailure"), slot = "account", surface = "XX9991", validationCheck = "validate-typing:typing") }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        assertTrue(runCatching { NanoTeacher(recorder, { true }).complete(AiTask.TYPING, "FictionalPrivatePrompt") }.isFailure)
        val call = recorder.calls.single()
        assertEquals("unresolved", call.inferenceSource)
        assertEquals("TYPING", call.failure?.stage)
        assertEquals("validate-typing:typing", call.failure?.validationCheck)
        assertEquals(1, recorder.discardedSessions)
        val serialized = Json.encodeToString(call)
        for (privateValue in listOf("FictionalRawFailure", "XX9991", "FictionalPrivatePrompt")) assertFalse(serialized.contains(privateValue))
    }

    @Test fun taskEvidenceIdentifiesAnAvailabilityFailureBeforeTheNextGenerationStarts() = runTest {
        var checks = 0
        val sdk = RecordingNanoSdk().apply {
            statusAction = {
                if (++checks == 2) throw IllegalStateException("FictionalPrivateSdkMessage")
                ModelAvailability.AVAILABLE
            }
        }
        val recorder = TeachingGateRecordingSdk(sdk)
        var stage = "SOURCE"
        val nano = NanoTeacher(recorder, { true }) { stage = it.task.name }
        nano.complete(AiTask.TYPING, "FictionalPrivatePrompt")
        val error = runCatching { nano.complete(AiTask.EXTRACTION, "FictionalPrivatePrompt") }.exceptionOrNull()
        val failure = teachingGateFailure(error as Exception, stage)
        assertEquals("EXTRACTION", failure.stage)
        assertEquals(listOf("TYPING"), recorder.calls.map { it.task })
        assertFalse(Json.encodeToString(failure).contains("FictionalPrivateSdkMessage"))
    }

    @Test fun recorderRejectsCloudModeAndPreviewBeforeConstructingAnySession() {
        val sdk = RecordingNanoSdk()
        val recorder = TeachingGateRecordingSdk(sdk)
        assertTrue(runCatching { recorder.session(AiMode.PREFER_ON_DEVICE, ModelRelease.STABLE) }.isFailure)
        assertTrue(runCatching { recorder.session(AiMode.ONLY_ON_DEVICE, ModelRelease.PREVIEW) }.isFailure)
        assertTrue(sdk.modes.isEmpty())
        assertEquals(0, recorder.sessions)
    }
}
