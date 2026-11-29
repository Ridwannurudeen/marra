package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

private fun redactedTeachingInput(): JsonObject {
    val base = teachingInput()
    return patch(
        base,
        "typing" to patch(base.obj("typing"), "slots" to listOf("redacted", "amount", "counterparty", "balance")),
        "samples" to base.array("samples").map { element ->
            val sample = element.jsonObject
            patch(sample,
                "text" to sample.str("text").replace("Public bank", "Qavara bank"),
                "extraction" to patch(sample.obj("extraction"), "moneyProfile" to "NGN_DOT"))
        },
    )
}

private fun derivedFor(input: JsonObject): JsonObject {
    val samples = input.array("samples").map(JsonElement::jsonObject)
    val structure = buildStructure(samples.map { it.str("text") })
    val ordered = structure.strings("samples").map { text ->
        samples.single { normalize(it.str("text")) == text }.obj("extraction")
    }
    return deriveTyping(structure, array(ordered))
}

class TypingFix2Regression {
    @TestFactory
    fun truthFixturesRoundTripThroughDerivationReaderAndSpeech(): List<DynamicTest> =
        vectors.single { it.str("id") == "TYPING-FIX2" }.array("cases")
            .map(JsonElement::jsonObject).filter { it.str("name").startsWith("host-") }.map { fixture ->
                DynamicTest.dynamicTest(fixture.str("name")) {
                    val input = fixture.obj("input")
                    val samples = input.array("samples").map(JsonElement::jsonObject)
                    val structure = buildStructure(samples.map { it.str("text") },
                        if (input.containsKey("verifiedInstitutionNames")) input.strings("verifiedInstitutionNames") else emptyList())
                    val derivation = deriveTyping(structure, array(structure.strings("samples").map { text ->
                        obj("fields" to samples.single { normalize(it.str("text")) == text }.obj("extraction")["fields"],
                            "moneyProfile" to input.obj("typing")["moneyProfile"])
                    }))
                    var fallbackCalls = 0
                    val slots = derivation.array("slots").map { slot ->
                        if (slot != JsonNull) slot else {
                            fallbackCalls++
                            JsonPrimitive("other")
                        }
                    }
                    assertEquals(0, fallbackCalls)
                    val prepared = prepareTeaching(patch(input, "typing" to patch(input.obj("typing"), "slots" to slots)))
                    assertEquals(input["typing"], prepared["typing"])
                    for (sample in samples) for ((slot, value) in sample.obj("extraction").obj("fields")) {
                        if (slot in listOf("direction", "currency") || value == JsonNull) continue
                        val surfaces = if (value is JsonArray) value.map { it.jsonPrimitive.content }
                            else listOf(value.jsonPrimitive.content)
                        for (surface in surfaces) {
                            val copied = normalize(surface)
                            assertFalse(prepared.str("canonical").contains(copied))
                            assertFalse(prepared.strings("anchors").any { it.contains(copied) })
                        }
                    }
                    val frame = installFrame(prepared)
                    val direction = prepared.obj("typing").str("direction")
                    val match = matchLibrary(listOf(LibraryEntry(frame, direction)), samples[0].str("text"))
                    val reading = patch(baseReading,
                        "hash" to prepared["hash"], "typingDigest" to prepared["typingDigest"],
                        "kind" to direction, "effect" to direction,
                        "feeMode" to if ("fee" in frame.typing.strings("slots")) "included" else "none",
                        "steps" to listOf(obj("phrase" to if (direction == "debit") "money-left" else "money-in", "slot" to "amount")),
                        "tariffId" to "none", "tariffPage" to 0)
                    validateReading(reading, frame.typing)
                    assertEquals(64, readingDigest(reading, frame.typing).length)
                    val speech = speechEvents(obj("kind" to direction, "verified" to true, "action" to "arrival",
                        "reading" to reading, "fields" to match.result["fields"]))
                    for ((index, slot) in frame.typing.strings("slots").withIndex()) {
                        if (slot != "redacted") continue
                        val surface = structure.array("captures")[0].jsonArray[index].jsonPrimitive.content
                        assertFalse(prepared.toString().contains(surface))
                        assertEquals("", match.captures[index])
                        assertEquals("", match.result.strings("captures")[index])
                        assertFalse(match.toString().contains(surface))
                        assertFalse(speech.toString().contains(surface))
                    }
                }
            }

    @Test
    fun truthHolderAndBranchPunctuationPreserveCopiedPersonalValues() {
        val base = teachingInput()
        val input = patch(base,
            "typing" to patch(base.obj("typing"), "slots" to listOf("amount", "counterparty", "balance", "holderName", "branch")),
            "samples" to base.array("samples").map { element ->
                val sample = element.jsonObject
                val extraction = sample.obj("extraction")
                patch(sample,
                    "text" to sample.str("text").replace(" end", " holder Qavara, branch Neruli. end"),
                    "extraction" to patch(extraction, "moneyProfile" to "NGN_DOT",
                        "fields" to patch(extraction.obj("fields"), "holderName" to "Qavara", "branch" to "Neruli")))
            })
        assertEquals(input.obj("typing")["slots"], derivedFor(input)["slots"])
        val prepared = prepareTeaching(input)
        assertFalse(prepared.toString().contains("Qavara"))
        assertFalse(prepared.toString().contains("Neruli"))
    }

    @Test
    fun truthCounterpartyPrefixRequiresTheExactRetainedAnchor() {
        val base = teachingInput()
        for (prefix in listOf("TRF FROM", "TRANSFER FROM", "VIREMENT DE", "tRaNsFeR FrOm")) {
            val input = patch(base, "samples" to base.array("samples").map { element ->
                val sample = element.jsonObject
                val extraction = sample.obj("extraction")
                val fields = extraction.obj("fields")
                val party = fields.str("counterparty")
                patch(sample,
                    "text" to sample.str("text").replace(" to $party ", " to $prefix $party "),
                    "extraction" to patch(extraction, "moneyProfile" to "NGN_DOT",
                        "fields" to patch(fields, "counterparty" to "$prefix $party")))
            })
            assertEquals(input.obj("typing")["slots"], derivedFor(input)["slots"])
            val prepared = prepareTeaching(input)
            assertTrue(" to $prefix " in prepared.strings("anchors"))
            val forged = patch(input, "samples" to input.array("samples").map { element ->
                val sample = element.jsonObject
                patch(sample, "text" to sample.str("text").replace("$prefix ", ""))
            })
            rejects("typing") { prepareTeaching(forged) }
        }
    }

    @Test
    fun copiedCounterpartyCannotBorrowAnIntroducerFromAnotherBlank() {
        val base = teachingInput()
        val typing = patch(base.obj("typing"), "slots" to listOf("amount", "counterparty", "balance", "other"))
        val input = patch(base, "typing" to typing, "samples" to base.array("samples").map { element ->
            val sample = element.jsonObject
            val extraction = sample.obj("extraction")
            val fields = extraction.obj("fields")
            val party = fields.str("counterparty")
            patch(sample,
                "text" to sample.str("text") + " TRANSFER FROM $party end",
                "extraction" to patch(extraction, "moneyProfile" to "NGN_DOT",
                    "fields" to patch(fields, "counterparty" to "TRANSFER FROM $party", "other" to listOf(party))))
        })
        rejects("copied-value") { prepareTeaching(input) }
    }

    @Test
    fun copiedIntroducerRequiresBothWholeBoundariesAndAnExactPrivateCapture() {
        fun matches(capture: String, copied: String, anchor: String) =
            matchesTypingCapture(capture, copied, "counterparty", "NGN_DOT", anchor)
        assertTrue(matches("BANK Vezqari", "Transfer From BANK Vezqari", "Transfer From "))
        assertTrue(matches("BANK Vezqari", "Transfer From BANK Vezqari", " to Transfer From "))
        assertFalse(matches("Vezqari", "Transfer From BANK Vezqari", " to Transfer From BANK "))
        assertFalse(matches("Vezqari", "TRF FROM Vezqari", " to XTRF FROM "))
        assertFalse(matches("Vezqari", "TRF FROM Vezqari", " to TRF FROM"))
        assertFalse(matches("Vezqari", "TRF FROM Vezqari", " to trf from "))
        assertFalse(matches("vezqari", "TRF FROM Vezqari", " to TRF FROM "))
        assertFalse(matches("", "TRF FROM Vezqari", " to TRF FROM Vezqari "))
    }

    @Test
    fun unmatchedConstantIsDerivedWithoutFallback() {
        val input = redactedTeachingInput()
        val derived = derivedFor(input)
        assertEquals(input.obj("typing")["slots"], derived["slots"])
        assertEquals(array(emptyList<Int>()), derived["unresolved"])
    }

    @Test
    fun redactedConstantIsAbsentFromPublishedAndReaderOutputs() {
        val input = redactedTeachingInput()
        val prepared = prepareTeaching(input)
        assertFalse(prepared.toString().contains("Qavara"))
        val frame = installFrame(prepared)
        val text = input.array("samples")[0].jsonObject.str("text").replace("Qavara", "Neruli")
        val match = matchLibrary(listOf(LibraryEntry(frame, "debit")), text)
        assertEquals("", match.captures[0])
        assertFalse(match.result.toString().contains("Neruli"))
        assertEquals(SLOT_IDS.toSet(), match.result.obj("fields").keys)
        assertEquals(JsonNull, match.result.obj("fields")["other"])
        val shape = unknownShape(text, obj("activated" to true, "released" to true,
            "anchors" to frame.anchors, "typing" to frame.typing))
        assertFalse(shape.contains("Neruli"))
        assertTrue(shape.contains("bank posted debit"))
        val reading = patch(baseReading,
            "hash" to prepared["hash"], "typingDigest" to prepared["typingDigest"],
            "kind" to "debit", "effect" to "debit", "feeMode" to "none",
            "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount")),
            "tariffId" to "none", "tariffPage" to 0)
        validateReading(reading, frame.typing)
        val events = speechEvents(obj("kind" to "debit", "verified" to true,
            "action" to "arrival", "offlineNameVoice" to true,
            "reading" to reading, "fields" to match.result["fields"]))
        assertEquals(listOf("money-left"), events.map { it.jsonObject.str("phrase") })
        assertFalse(events.toString().contains("Neruli"))
        rejects("reading") {
            validateReading(patch(reading, "steps" to listOf(
                obj("phrase" to "money-left", "slot" to "amount"),
                obj("phrase" to "party-private", "slot" to "redacted"))), frame.typing)
        }
        rejects("no-match") {
            matchLibrary(listOf(LibraryEntry(frame, "debit")), text.replace("Neruli", "credited"))
        }
    }

    @Test
    fun varyingUnmatchedCaptureCannotBeRedacted() {
        val input = redactedTeachingInput()
        val varying = patch(input, "samples" to input.array("samples").mapIndexed { index, element ->
            patch(element.jsonObject, "text" to element.jsonObject.str("text").replace("Qavara", "Qavara$index"))
        })
        assertEquals(JsonNull, derivedFor(varying).array("slots")[0])
        rejects("typing") { prepareTeaching(varying) }
    }

    @Test
    fun copiedConstantCannotBeForgedIntoARedactedSlot() {
        val input = redactedTeachingInput()
        val copied = patch(input, "samples" to input.array("samples").map { element ->
            val sample = element.jsonObject
            val extraction = sample.obj("extraction")
            patch(sample, "extraction" to patch(extraction,
                "fields" to patch(extraction.obj("fields"), "holderName" to "Qavara")))
        })
        assertEquals(JsonPrimitive("holderName"), derivedFor(copied).array("slots")[0])
        rejects("typing") { prepareTeaching(copied) }
    }

    @Test
    fun aMatchInOneSamplePreventsRedaction() {
        val input = changeSample(redactedTeachingInput()) { sample ->
            val extraction = sample.obj("extraction")
            patch(sample, "extraction" to patch(extraction,
                "fields" to patch(extraction.obj("fields"), "holderName" to "Qavara")))
        }
        assertEquals(JsonNull, derivedFor(input).array("slots")[0])
        rejects("typing") { prepareTeaching(input) }
    }

    @Test
    fun redactionDoesNotEraseRawReadingAmbiguity() {
        val plan = typing(listOf("redacted", "amount"), "debit")
        val entries = listOf(
            LibraryEntry(installed(listOf("Public bank posted debit ", " amount ", " end"), plan), "debit"),
            LibraryEntry(installed(listOf("Public bank posted debit public ", " amount ", " end"), plan), "debit"),
        )
        rejects("ambiguous-reading") {
            matchLibrary(entries, "Public bank posted debit public Neruli amount 10 end")
        }
    }
}
