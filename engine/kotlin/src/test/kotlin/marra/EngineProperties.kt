package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

internal fun teachingInput(words: String = "debit", direction: String = "debit"): JsonObject =
    obj(
        "source" to obj("kind" to "app", "package" to "com.public.bank"),
        "context" to
            obj(
                "classificationAvailable" to true,
                "categoryAllowed" to true,
                "remoteBlocked" to false,
                "typingSourceVerified" to true,
            ),
        "typing" to patch(debitTyping, "direction" to direction),

        "samples" to
            listOf("Ada", "Bo", "Cy", "Eko").mapIndexed { i, party ->
                obj(
                    "text" to
                        "Public bank posted $words ${(i+1)*10} to $party balance ${100+i*10} end",
                    "extraction" to
                        obj(
                            "sourceVerified" to true,
                            "unsupportedComposite" to false,
                            "fields" to
                                patch(
                                    emptyFields(direction),
                                    "amount" to ((i + 1) * 10).toString(),
                                    "counterparty" to party,
                                    "balance" to (100 + i * 10).toString(),
                                ),
                        ),
                )
            },
    )

internal fun changeSample(
    input: JsonObject,
    index: Int = 0,
    transform: (JsonObject) -> JsonObject,
): JsonObject =
    patch(
        input,
        "samples" to
            input.array("samples").mapIndexed { i, s ->
                if (i == index) transform(s.jsonObject) else s
            },
    )

internal fun installed(anchors: List<String>, plan: JsonObject) =
    installFrame(
        obj("canonical" to serialize(anchors), "hash" to skeletonHash(anchors), "typing" to plan)
    )

class EngineProperties {
    @Test
    fun libraryRequiresRegisteredInstalledIdentity() {
        val frame = installFrame(prepareTeaching(teachingInput()))
        val copied = InstalledFrame(frame.hash, frame.canonical, frame.anchors, frame.typing)
        rejects("installation") {
            matchLibrary(listOf(LibraryEntry(copied, "debit")), teachingSamples[0])
        }
    }

    @Test
    fun installedTypingRejectsMutationThroughCollectionViews() {
        val frame = installFrame(prepareTeaching(teachingInput()))
        val original = frame.typing.toString()
        assertThrows(UnsupportedOperationException::class.java) {
            (frame.typing.keys as MutableSet<String>).remove("direction")
        }
        assertEquals(original, frame.typing.toString())
        assertThrows(UnsupportedOperationException::class.java) {
            val iterator =
                frame.typing.entries.iterator() as MutableIterator<Map.Entry<String, JsonElement>>
            iterator.next()
            iterator.remove()
        }
        assertEquals(original, frame.typing.toString())
        assertThrows(UnsupportedOperationException::class.java) {
            val iterator =
                frame.typing.array("slots").listIterator() as MutableListIterator<JsonElement>
            iterator.next()
            iterator.set(JsonPrimitive("other"))
        }
        assertEquals(original, frame.typing.toString())
        assertThrows(UnsupportedOperationException::class.java) {
            (frame.typing.array("slots").subList(0, 1) as MutableList<JsonElement>)[0] =
                JsonPrimitive("other")
        }
        assertEquals(original, frame.typing.toString())
    }

    @Test
    fun separatedPhraseConstituentsStayPrivateWithoutBecomingOtp() {
        val base = teachingInput()
        val input =
            patch(
                base,
                "samples" to
                    base.array("samples").map { element ->
                        val sample = element.jsonObject
                        val party = sample.obj("extraction").obj("fields").str("counterparty")
                        patch(
                            sample,
                            "text" to
                                sample.str("text").replace(" $party ", " lambar $party sirri "),
                            "extraction" to patch(sample.obj("extraction"), "fields" to
                                patch(sample.obj("extraction").obj("fields"), "counterparty" to "lambar $party sirri")),
                        )
                    },
            )
        val frame = installFrame(prepareTeaching(input))
        assertEquals(
            listOf("10", "lambar Ada sirri", "100"),
            matchLibrary(
                    listOf(LibraryEntry(frame, "debit")),
                    input.array("samples")[0].jsonObject.str("text"),
                )
                .captures,
        )
    }

    @Test
    fun sharedS10EndToEndAndValueFreePreparation() {
        val source = fixture("S10", "structure").obj("input")
        val scanned = fixture("S10", "scan").obj("input")
        val plan = scanned.obj("typing")
        val input =
            patch(
                teachingInput(),
                "source" to obj("kind" to "app", "package" to "com.kite.bank"),
                "samples" to
                    source.strings("samples").map { text ->
                        val captures =
                            scan(scanned.strings("anchors"), text, plan).strings("captures")
                        val fields =
                            JsonObject(
                                emptyFields(plan.str("direction")) +
                                    plan
                                        .strings("slots")
                                        .mapIndexed { i, slot -> slot to j(captures[i]) }
                                        .toMap()
                            )
                        obj(
                            "text" to text,
                            "extraction" to
                                obj(
                                    "sourceVerified" to true,
                                    "unsupportedComposite" to false,
                                    "fields" to fields,
                                ),
                        )
                    },
                "typing" to plan,
                "verifiedInstitutionNames" to source["verifiedInstitutionNames"],
            )
        val prepared = prepareTeaching(input)
        val canonical = fixture("S10", "canonical").obj("expected")
        assertEquals(canonical["canonical"], prepared["canonical"])
        assertEquals(canonical["hash"], prepared["hash"])
        assertEquals(setOf("anchors", "canonical", "hash", "typing", "typingDigest"), prepared.keys)
        for (sample in input.array("samples").map(JsonElement::jsonObject)) {
            assertFalse(prepared.toString().contains(sample.str("text")))
            for (slot in plan.strings("slots")) assertFalse(
                prepared
                    .toString()
                    .contains(sample.obj("extraction").obj("fields").getValue(slot).toString())
            )
        }
        val frame = installFrame(prepared)
        val matched = matchLibrary(listOf(LibraryEntry(frame, "debit")), scanned.str("text"))
        assertEquals(fixture("S10", "scan").obj("expected")["captures"], j(matched.captures))
        assertEquals(fixture("S10", "extract").obj("expected")["result"], matched.result["fields"])
        val selection = fixture("S10", "confirmed-selection").obj("input")
        val context =
            obj(
                "model" to
                    obj(
                        "key" to baseReading["modelKey"],
                        "modelVersion" to baseReading["modelVersion"],
                        "enabled" to true,
                        "temperatureZeroVerified" to true,
                        "requestedTemperature" to 0,
                    ),
                "hash" to selection["hash"],
                "typingDigest" to baseReading["typingDigest"],
            )
        assertEquals(
            baseReading,
            selectReading(
                selection.obj("plan"),
                array(
                    listOf(
                        obj(
                            "status" to "confirmed",
                            "digest" to readingDigest(baseReading, plan),
                            "payload" to baseReading,
                        )
                    )
                ),
                frame.typing,
                context,
            ),
        )
        val events =
            speechEvents(
                patch(
                    fixture("S10", "arrival").obj("input"),
                    "fields" to matched.result["fields"],
                    "verified" to true,
                    "reading" to baseReading,
                )
            )
        assertEquals("sender", events[0].jsonObject.str("phrase"))
        assertFalse(
            events.map(JsonElement::jsonObject).any {
                it.stringOrNull("slot") in listOf("balance", "availableBalance")
            }
        )
    }

    @Test
    fun preparationGuardsRejectBeforePublicObjectExists() {
        val base = teachingInput()
        for (field in listOf("otpSignal", "uncertainCode", "redacted")) rejects("otp") {
            prepareTeaching(patch(base, field to true))
        }
        rejects("otp") {
            prepareTeaching(
                changeSample(patch(base, "redacted" to true)) { patch(it, "text" to "\ud800") }
            )
        }
        rejects("source") { prepareTeaching(patch(base, "source" to obj("kind" to "paste"))) }
        rejects("source") {
            prepareTeaching(
                patch(
                    base,
                    "context" to patch(base.obj("context"), "typingSourceVerified" to false),
                )
            )
        }
        rejects("source") {
            prepareTeaching(
                changeSample(base) {
                    patch(
                        it,
                        "extraction" to patch(it.obj("extraction"), "sourceVerified" to false),
                    )
                }
            )
        }
        for ((key, value) in
            listOf(
                "classificationAvailable" to false,
                "categoryAllowed" to false,
                "remoteBlocked" to true,
            )) rejects("category") {
            prepareTeaching(patch(base, "context" to patch(base.obj("context"), key to value)))
        }
        rejects("unsupported-composite") {
            prepareTeaching(
                changeSample(base) {
                    patch(
                        it,
                        "extraction" to patch(it.obj("extraction"), "unsupportedComposite" to true),
                    )
                }
            )
        }
        for (names in listOf(null, false, 0, "", listOf("Invalid7"), listOf(7)))
            rejects("sender-name") { prepareTeaching(patch(base, "verifiedInstitutionNames" to names)) }
        rejects("copied-value") {
            prepareTeaching(
                changeSample(base) {
                    patch(
                        it,
                        "extraction" to
                            patch(
                                it.obj("extraction"),
                                "fields" to
                                    patch(
                                        it.obj("extraction").obj("fields"),
                                        "holderName" to "Public bank",
                                    ),
                            ),
                    )
                }
            )
        }
        for (operation in listOf("mismatch", "extra", "missing")) rejects("typing") {
            prepareTeaching(
                changeSample(base) { sample ->
                    val extraction = sample.obj("extraction")
                    val fields = extraction.obj("fields")
                    val changed =
                        when (operation) {
                            "mismatch" -> patch(fields, "amount" to "20")
                            "extra" -> patch(fields, "note" to sample["text"])
                            else -> JsonObject(fields.filterKeys { it != "phone" })
                        }
                    patch(sample, "extraction" to patch(extraction, "fields" to changed))
                }
            )
        }
        val currencyInput = patch(base, "samples" to base.array("samples").map {
            patch(it.jsonObject, "text" to it.jsonObject.str("text").replace("debit ", "USD debit "))
        })
        rejects("currency") {
            prepareTeaching(currencyInput)
        }
    }

    @Test
    fun singleAlertNormalizedCopiesAndNegativeFramesReject() {
        val base = teachingInput()
        val sample = base.array("samples")[0].jsonObject
        rejects("sample-count") { prepareTeaching(patch(base, "samples" to listOf(sample))) }
        rejects("sample-count") {
            prepareTeaching(
                patch(
                    base,
                    "samples" to
                        (0..3).map {
                            if (it % 2 == 1) patch(sample, "text" to "  ${sample.str("text")}\r\n")
                            else sample
                        },
                )
            )
        }
        val negative =
            patch(
                base,
                "samples" to
                    base.array("samples").map {
                        patch(
                            it.jsonObject,
                            "text" to
                                it.jsonObject.str("text").replace("Public bank posted", "Kite Bank"),
                        )
                    },
            )
        rejects("negative-corpus") { prepareTeaching(patch(negative, "verifiedInstitutionNames" to listOf("Kite Bank"))) }
        rejects("negative-corpus") {
            installed(listOf("Kite Bank debit ", " to ", " balance ", " end"), debitTyping)
        }
        val prepared = prepareTeaching(base)
        rejects("hash") {
            installFrame(patch(prepared, "hash" to prepared.str("hash").lowercase()))
        }
    }

    @Test
    fun directionAndEveryKindRequireLiteralEvidence() {
        for (direction in listOf("debit", "credit", "none")) {
            val anchors = listOf("Public bank posted ", " to ", " balance ", " end")
            rejects("direction") { assertSemanticEvidence(anchors, direction) }
            rejects("direction") {
                installed(anchors, patch(debitTyping, "direction" to direction))
            }
            rejects("direction") { prepareTeaching(teachingInput("", direction)) }
        }
        val kinds =
            mapOf(
                "debit" to "debit",
                "credit" to "credit",
                "failed" to "failed",
                "reversal" to "reversal",
                "fee" to "fee",
                "repayment" to "loan_due",
                "voucher" to "token",
            )
        for ((word, kind) in kinds) {
            rejects("kind") { assertKindEvidence(listOf("Public bank posted ", " end"), kind) }
            for ((other, role) in kinds) if (kind != role)
                rejects("kind") {
                    assertKindEvidence(listOf("Public bank posted $other ", " end"), kind)
                }
            val direction = if (kind in listOf("debit", "credit")) kind else "none"
            val input = teachingInput(word, direction)
            val frame = installFrame(prepareTeaching(input))
            assertEquals(
                kind,
                matchLibrary(
                        listOf(LibraryEntry(frame, kind)),
                        input.array("samples")[0].jsonObject.str("text"),
                    )
                    .kind,
            )
        }
        rejects("direction") { assertSemanticEvidence(listOf("Public bank fee ", " end"), "debit") }
        rejects("direction") {
            assertSemanticEvidence(listOf("Public bank reversal ", " end"), "credit")
        }
        val frame =
            installed(
                listOf("Public bank posted debit ", " end"),
                typing(listOf("amount"), "debit"),
            )
        rejects("kind") {
            matchLibrary(listOf(LibraryEntry(frame, "failed")), "Public bank posted debit 10 end")
        }
    }

    @Test
    fun feeOnlyExceptionIsNarrow() {
        val plan = typing(listOf("fee", "balance"), "debit")
        for (words in listOf("fee debited", "debited fee", "fee debited fees", "FEE PAID")) {
            val anchors = listOf("Public bank posted $words ", " balance ", " end")
            val frame = installed(anchors, plan)
            val result =
                matchLibrary(
                    listOf(LibraryEntry(frame, "fee")),
                    "Public bank posted $words 1 balance 99 end",
                )
            assertEquals("fee", result.kind)
            assertEquals("100", result.result.obj("fields").str("fee"))
            assertEquals(JsonNull, result.result.obj("fields")["amount"])
        }
        val anchors = listOf("Public bank posted fee debited ", " balance ", " end")
        for (slots in listOf(listOf("amount"), listOf("amount", "fee"), listOf("balance"))) rejects(
            "kind"
        ) {
            assertKindEvidence(anchors, "fee", typing(slots, "debit"))
        }
        rejects("kind") { assertKindEvidence(anchors, "fee") }
        for (words in
            listOf(
                "fee credited",
                "fee debited credited",
                "fee debited failed",
                "fee debited reversal",
                "fee debited repayment",
                "fee debited voucher",
                "fee debited pending",
                "fee debited otp",
                "debited",
            )) rejects("kind") {
            assertKindEvidence(listOf("Public bank posted $words ", " end"), "fee", plan)
        }
        assertKindEvidence(anchors, "debit", typing(listOf("amount", "fee"), "debit"))
    }

    @Test
    fun matchingQuarantinesIntakeBeforeDecoding() {
        val entries = listOf(LibraryEntry(installed(debitAnchors, debitTyping), "debit"))
        val text = teachingSamples[0]
        assertEquals(
            "debit",
            matchLibrary(
                    entries,
                    text,
                    obj("otpSignal" to false, "uncertainCode" to false, "redacted" to false),
                )
                .kind,
        )
        for (intake in
            listOf(
                obj("otpSignal" to true),
                obj("uncertainCode" to true),
                obj("redacted" to true),
                obj("redacted" to true, "otpSignal" to true),
                obj("redacted" to true, "uncertainCode" to true),
            )) {
            for (value in listOf(text, "", "\ud800")) rejects("otp") {
                matchLibrary(entries, value, intake)
            }
            for (bytes in listOf(utf8(text), hexBytes("C080"))) rejects("otp") {
                matchLibrary(entries, bytes, intake)
            }
        }
    }
}
