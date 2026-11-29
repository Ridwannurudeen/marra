package xyz.marra.p1

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import marra.array
import marra.buildStructure
import marra.deriveTyping
import marra.emptyFields
import marra.fold
import marra.j
import marra.normalize
import marra.obj
import marra.scalarValues
import marra.str
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.ai.AiResponse
import xyz.marra.ai.AiTask
import xyz.marra.ai.InferenceOrigin
import xyz.marra.ai.NanoTeacher
import xyz.marra.ai.PrivateExtraction
import xyz.marra.ai.RecordingNanoSdk

class TeachingGateDiagnosticsTest {
    private val samples = listOf(10, 20, 30, 40).mapIndexed { index, amount ->
        "Public bank posted debit $amount to Person${listOf("Alpha", "Beta", "Gamma", "Delta")[index]} balance ${amount * 10} end NGN"
    }
    private val truths = samples.map { text ->
        val words = text.split(' ')
        obj("fields" to JsonObject(emptyFields("debit") + obj("amount" to words[4], "counterparty" to words[6],
            "balance" to words[8])), "moneyProfile" to "NGN_DOT")
    }
    private val set = TeachingGateSet("fictional-diagnostics", "synthetic", "en", "debit",
        List(4) { "synthetic-source" }, emptyList(), listOf("Public bank"), emptyList(), samples)

    @Test fun packagedTruthStaysExactWithSharedVectorsAndContainsOnlyFixtureSurfaces() {
        val fixture = Json.decodeFromString<TeachingGateFixture>(javaClass.classLoader!!
            .getResourceAsStream("teaching-gate-cases.json")!!.bufferedReader().use { it.readText() })
        val source = generateSequence(java.io.File(".").canonicalFile) { it.parentFile }
            .map { java.io.File(it, "engine/vectors/TYPING-FIX2.json") }.first { it.isFile }
        val groups = Json.parseToJsonElement(source.readText()) as JsonObject
        val cases = (groups.getValue("vectors") as JsonArray).flatMap { ((it as JsonObject).getValue("cases") as JsonArray) }
        for (fixtureSet in fixture.sets) {
            val vector = cases.map { it as JsonObject }.single { it.str("name") == "host-" + fixtureSet.id }.obj("input")
            val vectorSamples = vector.array("samples").map { it as JsonObject }
            val expected = vectorSamples.map { obj("fields" to it.obj("extraction")["fields"], "moneyProfile" to vector.obj("typing")["moneyProfile"]) }
            assertEquals(fixtureSet.id, expected, fixtureSet.truth)
            for ((index, truth) in fixtureSet.truth.withIndex()) for ((slot, field) in truth.obj("fields")) {
                if (slot == "direction" || field == kotlinx.serialization.json.JsonNull) continue
                val values = if (field is JsonArray) field else listOf(field)
                assertTrue(fixtureSet.id, values.all { (it as kotlinx.serialization.json.JsonPrimitive).content in fixtureSet.samples[index] })
            }
        }
    }

    @Test fun fieldComparisonsRecordOnlyEqualityAndTheFiveDifferenceClasses() = runTest {
        val fields = JsonObject(truths[0].obj("fields") + obj("balance" to null, "amount" to "NGN 10.00",
            "branch" to "InventedOutsideFixture", "holderName" to "PersonAlpha", "counterparty" to "Alpha",
            "reference" to "InventedReference"))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to fields,
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk, set, truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(samples[0]))
        val recorded = recorder.extractions.single()
        assertEquals(0, recorded.sampleIndex)
        assertEquals(1, recorded.attempt)
        val bySlot = recorded.fields.associateBy { it.slot }
        assertEquals(15, bySlot.size)
        assertEquals("missing", bySlot.getValue("balance").differenceClass)
        assertEquals("format", bySlot.getValue("amount").differenceClass)
        assertEquals("extra", bySlot.getValue("branch").differenceClass)
        assertEquals("extra", bySlot.getValue("holderName").differenceClass)
        assertEquals("wrong-span", bySlot.getValue("counterparty").differenceClass)
        assertTrue(bySlot.getValue("direction").equalsTruth)
        val swappedFields = JsonObject(truths[0].obj("fields") + obj("counterparty" to "100", "balance" to "PersonAlpha"))
        sdk.generateAction = { _, _, _ -> AiResponse(obj("fields" to swappedFields,
            "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(samples[0]))
        assertEquals(2, recorder.extractions.last().attempt)
        assertEquals(setOf("swapped-field"), recorder.extractions.last().fields
            .filter { it.slot in listOf("counterparty", "balance") }.map { it.differenceClass }.toSet())
        val encoded = Json.encodeToString(recorder.extractions)
        for (surface in samples + listOf("PersonAlpha", "NGN 10.00", "InventedOutsideFixture", "InventedReference"))
            assertFalse(encoded.contains(surface))
    }

    @Test fun unresolvedEvidenceNamesTheBrokenSampleAndTheCandidateSlotWithoutCaptures() {
        val structure = buildStructure(samples, listOf("Public bank"))
        val broken = truths.mapIndexed { index, truth ->
            if (index == 2) JsonObject(truth + obj("fields" to JsonObject(truth.obj("fields") + obj("counterparty" to null)))) else truth
        }
        val privateExtractions = broken.map { PrivateExtraction(it.obj("fields"), obj("fields" to it.obj("fields")),
            "NGN_DOT", InferenceOrigin.ON_DEVICE) }
        val recorder = TeachingGateRecordingSdk(RecordingNanoSdk(), set, truths)
        recorder.recordDerivation(structure, privateExtractions, deriveTyping(structure, array(broken)))
        val evidence = recorder.unresolved.single()
        assertEquals(1, evidence.blankIndex)
        assertEquals(listOf(2), evidence.candidates.single { it.slot == "counterparty" }.failedSamples)
        val encoded = Json.encodeToString(recorder.unresolved)
        assertTrue(samples.none { it in encoded })
        assertFalse(encoded.contains("PersonGamma"))
    }

    @Test fun sortedStructureMapsBrokenSamplesBackToTheOriginalFixtureOrder() {
        val structure = buildStructure(samples, listOf("Public bank"))
        val broken = truths.mapIndexed { index, truth ->
            if (index == 2) JsonObject(truth + obj("fields" to JsonObject(truth.obj("fields") + obj("counterparty" to null)))) else truth
        }
        val copied = broken.map { PrivateExtraction(it.obj("fields"), obj("fields" to it.obj("fields")),
            "NGN_DOT", InferenceOrigin.ON_DEVICE) }
        val recorder = TeachingGateRecordingSdk(RecordingNanoSdk(), set.copy(samples = samples.reversed()), truths.reversed())
        recorder.recordDerivation(structure, copied, deriveTyping(structure, array(broken)))
        assertEquals(listOf(1), recorder.unresolved.single().candidates.single { it.slot == "counterparty" }.failedSamples)
    }

    @Test fun copiedValueDiagnosticsNameOnlyRetainedPersonalSlotsAndDroppedReasons() {
        val texts = samples.map { "Dear Public $it" }
        val structure = buildStructure(texts, listOf("Public bank"))
        val copied = truths.map { it.obj("fields") }
        val extractions = copied.map { fields ->
            PrivateExtraction(fields, obj("fields" to JsonObject(fields + obj("holderName" to "Public"))),
                "NGN_DOT", InferenceOrigin.ON_DEVICE)
        }
        val recorder = TeachingGateRecordingSdk(RecordingNanoSdk(), set.copy(samples = texts), truths)
        val evidence = deriveTyping(structure, array(extractions.map { obj("fields" to it.copied.obj("fields"), "moneyProfile" to it.moneyProfile) }))
        recorder.recordDerivation(structure, extractions, evidence)
        assertEquals(setOf("holderName"), recorder.retainedPersonalSlots.map { it.slot }.toSet())
        val encoded = Json.encodeToString(recorder.retainedPersonalSlots)
        assertFalse(encoded.contains("Public"))
        assertTrue(texts.none { it in encoded })
    }

    @Test fun nonGateAndNonFixturePromptsCannotRecordAnyFieldDiagnostics() = runTest {
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to truths[0].obj("fields"),
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val noFixture = TeachingGateRecordingSdk(sdk)
        NanoTeacher(noFixture, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(samples[0]))
        assertTrue(noFixture.extractions.isEmpty())
        val recorder = TeachingGateRecordingSdk(sdk, set, truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j("NonGatePrivateText"))
        assertTrue(recorder.extractions.isEmpty())
        assertFalse(Json.encodeToString(recorder.calls).contains("NonGatePrivateText"))
    }

    @Test fun repeatedCopiedSurfacesRecordEveryOccurrenceAndArrayPositionWithoutText() = runTest {
        val texts = samples.map { "Public Public $it" }
        val actual = JsonObject(truths[0].obj("fields") + obj("other" to listOf("Public", "Public", "InventedOutsideFixture")))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to actual,
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk, set.copy(samples = texts), truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(texts[0]))
        val spans = recorder.extractions.single().fields.single { it.slot == "other" }.copiedSpans
        assertEquals(listOf(0, 0, 0, 1, 1, 1), spans.map { it.surfaceIndex })
        assertEquals(listOf(0, 7, 14, 0, 7, 14), spans.map { it.start })
        assertTrue(spans.all { it.end - it.start == 6 })
        assertEquals(listOf(listOf(0), listOf(1), listOf(2), listOf(0), listOf(1), listOf(2)), spans.map { it.tokenIndices })
        val encoded = Json.encodeToString(recorder.extractions)
        assertFalse(encoded.contains("Public"))
        assertFalse(encoded.contains("InventedOutsideFixture"))
    }

    @Test fun missingAndWrongFieldsHaveOnlyActualFixtureSpans() = runTest {
        val actual = JsonObject(truths[0].obj("fields") + obj("balance" to null,
            "counterparty" to "Alpha", "branch" to "InventedOutsideFixture", "other" to listOf("", "\u0000")))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to actual,
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk, set, truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(samples[0]))
        val fields = recorder.extractions.single().fields.associateBy { it.slot }
        assertTrue(fields.getValue("balance").copiedSpans.isEmpty())
        assertEquals(1, fields.getValue("balance").expectedSpans.size)
        assertTrue(fields.getValue("branch").copiedSpans.isEmpty())
        assertTrue(fields.getValue("branch").expectedSpans.isEmpty())
        assertTrue(fields.getValue("other").copiedSpans.isEmpty())
        val full = fields.getValue("counterparty").expectedSpans.single()
        val partial = fields.getValue("counterparty").copiedSpans.single()
        assertEquals(full.start + 6, partial.start)
        assertEquals(full.end, partial.end)
        assertTrue(fields.getValue("direction").copiedSpans.isEmpty())
    }

    @Test fun foldedNormalizedScalarOffsetsMatchVetoAcrossExpansionAndSupplementaryCharacters() = runTest {
        val texts = samples.map { "😀 Straße $it" }
        val actual = JsonObject(truths[0].obj("fields") + obj("other" to listOf("STRASSE", "😀")))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to actual,
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk, set.copy(samples = texts), truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(texts[0]))
        val spans = recorder.extractions.single().fields.single { it.slot == "other" }.copiedSpans
        assertEquals(listOf(2, 0), spans.map { it.start })
        assertEquals(listOf(9, 1), spans.map { it.end })
        assertEquals(listOf(listOf(1), listOf(0)), spans.map { it.tokenIndices })
        assertEquals(7, scalarValues(fold(normalize("Straße"))).size)
    }

    @Test fun retainedSpanOffsetsAndTokenIdsKeepOriginalFixtureSampleOrder() {
        val texts = samples.map { "Dear Public $it" }
        val structure = buildStructure(texts, listOf("Public bank"))
        val extractions = truths.map { truth ->
            PrivateExtraction(truth.obj("fields"), obj("fields" to JsonObject(truth.obj("fields") + obj("holderName" to "Public"))),
                "NGN_DOT", InferenceOrigin.ON_DEVICE, droppedCopiedValues = listOf(obj("slot" to "branch", "surface" to "Public")))
        }
        val recorder = TeachingGateRecordingSdk(RecordingNanoSdk(), set.copy(samples = texts.reversed()), truths.reversed())
        recorder.recordDerivation(structure, extractions, deriveTyping(structure,
            array(extractions.map { obj("fields" to it.copied.obj("fields"), "moneyProfile" to it.moneyProfile) })))
        assertEquals((0..3).toSet(), recorder.retainedPersonalSlots.map { it.sampleIndex }.toSet())
        assertEquals(setOf(false, true), recorder.retainedPersonalSlots.map { it.dropped }.toSet())
        for (finding in recorder.retainedPersonalSlots) {
            assertEquals(listOf(5, 12), finding.spans.map { it.start })
            assertEquals(listOf(11, 18), finding.spans.map { it.end })
            assertEquals(listOf(listOf(1), listOf(2)), finding.spans.map { it.retainedTokenIndices })
        }
        assertFalse(Json.encodeToString(recorder.retainedPersonalSlots).contains("Public"))
    }

    @Test fun nonFixtureDerivationCannotRecordSpansOrRetainedIds() {
        val texts = samples.map { "Dear NonGatePrivateText $it" }
        val structure = buildStructure(texts, listOf("Public bank"))
        val extractions = truths.map { PrivateExtraction(it.obj("fields"), obj("fields" to it.obj("fields")),
            "NGN_DOT", InferenceOrigin.ON_DEVICE) }
        val recorder = TeachingGateRecordingSdk(RecordingNanoSdk(), set, truths)
        recorder.recordDerivation(structure, extractions, deriveTyping(structure, array(truths)))
        assertTrue(recorder.retainedPersonalSlots.isEmpty())
        assertTrue(recorder.unresolved.isEmpty())
        assertTrue(recorder.extractions.isEmpty())
    }

    @Test fun historicalFieldAndVetoDiagnosticsDecodeWithoutSpanMetadata() {
        val oldExtraction = Json.decodeFromString<TeachingGateExtraction>("""{"sampleIndex":0,"attempt":1,"fields":[{"slot":"balance","equalsTruth":false,"differenceClass":"missing"}]}""")
        assertTrue(oldExtraction.fields.single().expectedSpans.isEmpty())
        assertTrue(oldExtraction.fields.single().copiedSpans.isEmpty())
        val oldFinding = Json.decodeFromString<TeachingGateRetainedPersonalSlot>("""{"sampleIndex":0,"slot":"other","dropped":false,"check":"copied-value"}""")
        assertTrue(oldFinding.spans.isEmpty())
    }

    @Test fun malformedArrayEntriesCannotShiftTheRecordedSurfaceIndex() = runTest {
        val actual = JsonObject(truths[0].obj("fields") + obj("other" to listOf(7, null, "PersonAlpha")))
        val sdk = RecordingNanoSdk().apply {
            generateAction = { _, _, _ -> AiResponse(obj("fields" to actual,
                "unsupportedComposite" to false, "moneyProfile" to "NGN_DOT"), InferenceOrigin.ON_DEVICE, "synthetic-model") }
        }
        val recorder = TeachingGateRecordingSdk(sdk, set, truths)
        NanoTeacher(recorder, { true }).complete(AiTask.EXTRACTION, "Alert: " + j(samples[0]))
        assertEquals(2, recorder.extractions.single().fields.single { it.slot == "other" }.copiedSpans.single().surfaceIndex)
    }
}
