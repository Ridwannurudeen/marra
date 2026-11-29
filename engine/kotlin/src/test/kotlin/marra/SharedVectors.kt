package marra

import java.nio.file.Files
import java.nio.file.Path
import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.DynamicTest
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestFactory

internal val repository: Path =
    generateSequence(Path.of("").toAbsolutePath()) { it.parent }
        .first { Files.isDirectory(it.resolve("engine/vectors")) }
internal val vectorDirectory: Path = repository.resolve("engine/vectors")
internal val fixtureJson = Json
internal val families: List<JsonObject> =
    Files.list(vectorDirectory).use { paths ->
        paths
            .filter { it.toString().endsWith(".json") }
            .sorted()
            .map { fixtureJson.parseToJsonElement(Files.readString(it)).jsonObject }
            .toList()
    }
internal val vectors = families.flatMap { it.array("vectors").map(JsonElement::jsonObject) }
internal val superseded = buildMap<JsonObject, JsonObject> {
    for (family in families) for (element in family["supersedes"]?.jsonArray ?: JsonArray(emptyList())) {
        val entry = element.jsonObject
        val source = vectors.single { it.str("id") == entry.str("id") }
        val replacement = vectors.single { it.str("id") == entry.str("by") }
        assertNotEquals(source, replacement)
        assertTrue(entry.str("reason").isNotEmpty())
        val names = entry.strings("cases")
        assertEquals(names.size, names.toSet().size)
        val now = entry.array("now").map(JsonElement::jsonObject)
        assertEquals(names.sorted(), now.map { it.str("name") }.sorted())
        for (name in names) {
            val original = source.array("cases").map(JsonElement::jsonObject).single { it.str("name") == name }
            val rejectCase = replacement.array("cases").map(JsonElement::jsonObject).single { it.str("name") == name }
            val current = now.single { it.str("name") == name }
            assertFalse(containsKey(original))
            assertEquals(patch(original, "input" to patch(original.obj("input"), "lang" to "und")), rejectCase)
            assertEquals(original.str("operation"), current.str("operation"))
            assertEquals(original.obj("input").str("lang"), current.obj("input").str("lang"))
            assertTrue(current.containsKey("originalExpected") && current.containsKey("expected"))
            assertNotEquals(JsonPrimitive(false), (current["expected"] as? JsonObject)?.get("ok"))
            put(original, current)
        }
    }
}

internal fun fixture(id: String, name: String): JsonObject =
    vectors
        .first { it.str("id") == id }
        .array("cases")
        .map(JsonElement::jsonObject)
        .first { it.str("name") == name }

internal val readingFixture = fixture("DIGEST-READING-P", "construct-preimage").obj("input")
internal val baseReading = readingFixture.obj("reading")
internal val baseTyping = readingFixture.obj("typing")

internal fun patch(value: JsonObject, vararg fields: Pair<String, Any?>) =
    JsonObject(value + obj(*fields))

internal fun hexBytes(hex: String): ByteArray =
    hex.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

internal fun hex(bytes: ByteArray): String =
    bytes.joinToString("") { "%02X".format(it.toInt() and 255) }

internal fun canonicalResult(canonical: String, hash: String = sha256(canonical)): JsonObject =
    obj(
        "canonical" to canonical,
        "hex" to hex(utf8(canonical)),
        "byteLength" to utf8(canonical).size,
        "hash" to hash,
    )

internal fun project(actual: JsonElement, expected: JsonElement, path: String = "result") {
    if (expected is JsonObject) {
        assertTrue(actual is JsonObject, "$path: expected object; actual=$actual")
        for ((key, child) in expected) {
            assertTrue(actual.jsonObject.containsKey(key), "$path.$key missing: $actual")
            project(actual.jsonObject.getValue(key), child, "$path.$key")
        }
    } else assertEquals(expected, actual, path)
}

internal fun dispatch(c: JsonObject): JsonElement {
    val input = c.obj("input")
    return when (c.str("operation")) {
        "allowedDecisions" -> allowedDecisions(input.obj("typing"))
        "explainPrompt" -> j(explainPrompt(input.str("skeleton"), input.obj("typing")))
        "composeReading" -> {
            val plan = input.obj("typing")
            val payload = composeReading(input["decision"], plan, input.obj("context"))
            obj("payload" to payload, "canonical" to readingCanonical(payload, plan), "digest" to readingDigest(payload, plan))
        }
        "validateTyping" -> {
            validateTyping(input["typing"], if (input.containsKey("blankCount")) input.int("blankCount") else null)
            obj("ok" to true)
        }
        "deriveTyping" -> deriveTyping(input.obj("structure"), input.array("extractions"))
        "spell" -> j(spell(
            input.stringOrNull("lang") ?: reject("number-language"),
            (input["n"] as? JsonPrimitive)?.takeUnless { it.isString }?.longOrNull
                ?: reject("number-range"),
        ))
        "parse" -> j(parse(
            input.stringOrNull("lang") ?: reject("number-language"),
            input.stringOrNull("words") ?: reject("number-words"),
        ))
        "spellAmount" -> j(spellAmount(
            input.stringOrNull("lang") ?: reject("number-language"),
            input.stringOrNull("profile") ?: reject("number-profile"),
            input.stringOrNull("minorUnits") ?: reject("number-range"),
        ))
        "normalize" ->
            j(
                if (input.containsKey("hex")) normalize(hexBytes(input.str("hex")))
                else normalize(input.str("text"))
            )
        "fold" -> j(fold(input.str("text")))
        "tokenize" ->
            array(
                tokenize(input.str("text")).map {
                    obj("text" to it.text, "start" to it.start, "end" to it.end)
                }
            )
        "numberToken" -> j(hasNumber(input.str("text")))
        "lcs" -> {
            val left = input.strings("left")
            val pairs = lcsPairs(left, input.strings("right"))
            obj(
                "pairs" to pairs.map { listOf(it.first, it.second) },
                "tokens" to pairs.map { left[it.first] },
            )
        }
        "structure" ->
            obj(
                "ok" to true,
                "anchors" to
                    buildStructure(
                        input.strings("samples"),
                        if (input.containsKey("verifiedInstitutionNames")) input.strings("verifiedInstitutionNames") else emptyList(),
                    )["anchors"],
            )
        "partition" ->
            array(
                partitionSamples(
                        array(
                            input.strings("samples").map {
                                obj("sender" to input.str("sender"), "text" to it)
                            }
                        )
                    )
                    .map {
                        val v = it.jsonObject
                        obj("signature" to v["signature"], "samples" to v["samples"])
                    }
            )
        "auditLiterals" -> obj("ok" to true, "flaggedTokenIds" to auditLiterals(input.array("tokens"), if (input.containsKey("verifiedInstitutionNames")) input.strings("verifiedInstitutionNames") else emptyList()))
        "publicWords" -> array(PUBLIC_WORDS.sortedWith(::compareUtf8))
        "veto" -> {
            enforceCopiedValueVeto(
                input.strings("anchors"),
                array(
                    input.array("copiedValues").map {
                        val v = it.jsonObject
                        obj("slot" to v["slot"], "surface" to v["text"])
                    }
                ),
                input.str("profile"),
                input["sample"] as? JsonObject,
            )
            obj("ok" to true)
        }
        "teachGate" -> {
            assertTeachingContext(
                obj(
                    "observedSource" to true,
                    "classificationAvailable" to input.bool("classificationAvailable"),
                    "categoryAllowed" to input.bool("categoryAllowed"),
                    "remoteBlocked" to input.bool("remoteBlocked", true),
                    "typingSourceVerified" to (input.stringOrNull("source") == "ON_DEVICE"),
                )
            )
            obj("ok" to true)
        }
        "typingPlan" -> {
            assertSupportedExtraction(input)
            obj("ok" to true)
        }
        "admit" -> {
            val corpus =
                if (!input.containsKey("negativeCorpus")) NEGATIVE_CORPUS
                else (input["negativeCorpus"] as? JsonArray)?.map { it.jsonPrimitive.content }
            admit(input.strings("anchors"), corpus)
            obj("ok" to true)
        }
        "anchorEdges" -> {
            validateAnchors(input.strings("anchors"))
            obj("ok" to true)
        }
        "serialize" -> canonicalResult(serialize(input.strings("anchors")))
        "parseCanonical" -> {
            val anchors = parseCanonical(input.str("canonical"))
            if (input.containsKey("hash")) {
                if (!isHash(input["hash"])) reject("digest-format")
                if (sha256(serialize(anchors)) != input.str("hash")) reject("hash")
            }
            obj("ok" to true, "anchors" to anchors)
        }
        "limits" -> checkLimit(input.str("target"), input.str("text"))
        "capture" -> {
            val text = input.str("text")
            validateCapture(text)
            if (detectDiscriminators(text).array("roles").isNotEmpty()) reject("discriminator")
            obj("ok" to true, "value" to parseSlot(text, input.str("slot"), input.str("profile")))
        }
        "scan",
        "scanRaw" -> {
            val result =
                if (c.str("operation") == "scanRaw")
                    scanNormalized(input.strings("anchors"), input.str("text"), input.obj("typing"))
                else scan(input.strings("anchors"), input.str("text"), input.obj("typing"))
            obj("ok" to true, "captures" to result["captures"])
        }
        "kmp" -> kmpOccurrences(input.str("text"), input.str("pattern"))["positions"]!!
        "selectMatch" -> j(selectMatch(input.array("matches")))
        "extract" ->
            obj("ok" to true, "result" to extract(input.strings("captures"), input.obj("typing"), if ("anchors" in input) input.strings("anchors") else emptyList()))
        "resolvePrintedMoney" -> obj("ok" to true, "result" to resolvePrintedMoney(input.str("text"), input.obj("fields"), input.str("suggested")))
        "copiedMoneyOccurs" -> j(copiedMoneyOccurs(input.str("text"), input.str("surface"), input.str("profile")))
        "copiedIdentifierOccurs" -> j(copiedIdentifierOccurs(input.str("text"), input.str("surface")))
        "arbitrateTypedSpans" -> obj("ok" to true, "result" to arbitrateTypedSpans(input.str("text"),
            JsonObject(emptyFields("none") + input.obj("fields")), input.str("profile")))
        "money" -> {
            val value =
                parseMoney(
                    input.str("text"),
                    input.str("profile"),
                    input.stringOrNull("slot") in listOf("balance", "availableBalance"),
                )
            obj("ok" to true, "value" to value["minor"], "currency" to value["currency"])
        }
        "time" -> obj("ok" to true, "value" to parseTime(input.str("text")))
        "detect" -> {
            val d = detectDiscriminators(input.str("text"))
            obj(
                "roles" to d["roles"],
                "protectedTokens" to d["tokenIndices"],
                "quarantine" to ("otp" in d.strings("roles")),
            )
        }
        "shape" -> j(unknownShape(input.str("text")))
        "otpPolicy" -> otpPolicy(input)
        "inference" -> {
            val plan = guardInference(input)
            val payload = plan["payload"]
            patch(
                plan,
                "payloadHex" to
                    if (payload == null || payload == JsonNull) null
                    else hex(payload.jsonArray.map { it.jsonPrimitive.int.toByte() }.toByteArray()),
            )
        }
        "unknownSpeech" ->
            unknownSpeech(
                obj("independentNonOtpEvidence" to input.bool("independentNonOtpEvidence"))
            )
        "privacy" -> auditOutbound(input.obj("payloads"), input.strings("canaries"))
        "sender" -> {
            validateSender(input.str("key"))
            obj("ok" to true)
        }
        "source" -> {
            val intake = input.str("intake")
            val identity =
                identifySource(
                    obj(
                        "kind" to
                            when {
                                intake.startsWith("sms-") -> "sms"
                                intake == "app-listener" -> "app"
                                intake == "paste" -> "paste"
                                else -> "share"
                            },
                        "originatingAddress" to input["originatingAddress"],
                        "originProof" to
                            if (input.bool("originProof"))
                                if (intake == "sms-receiver") "receiver" else "p4"
                            else "unproven",
                        "package" to input["package"],
                        "title" to input["notificationTitle"],
                        "osMessagingPackages" to
                            if (input.stringOrNull("osPackageRole") in listOf("sms", "dialer"))
                                listOf(input.str("package"))
                            else emptyList<String>(),
                    )
                )
            val status = identity.str("status")
            obj(
                "key" to if (status == "public") identity["key"] else null,
                "status" to if (status == "local") "local-only" else status,
                "public" to (status == "public"),
            )
        }
        "speech" -> {
            val fields =
                JsonObject(
                    emptyFields("none") +
                        input
                            .filterKeys { it in SLOT_IDS && it !in listOf("direction", "other") }
                            .filterValues { it is JsonPrimitive && it.isString }
                )
            var value =
                obj(
                    "kind" to input["kind"],
                    "fields" to fields,
                    "verified" to (input.bool("verified", true) && input.bool("senderKnown", true)),
                    "sender" to if (input.bool("senderKnown", true)) input["sender"] else null,
                    "action" to
                        if (input.stringOrNull("action") == "accessibility-tts") "accessibility"
                        else input["action"],
                    "offlineNameVoice" to input.bool("offlineNameVoice"),
                    "atEarVerified" to input.bool("atEarVerified"),
                    "redacted" to input.bool("redacted"),
                )
            if (input.containsKey("tariffId"))
                value =
                    patch(
                        value,
                        "tariffApplicable" to
                            tariffApplies(
                                obj(
                                    "senderKey" to input["senderKey"],
                                    "tariffId" to input["tariffId"],
                                    "catalog" to
                                        obj(
                                            "id" to input["tariffId"],
                                            "enabled" to true,
                                            "senderKeys" to input["tariffSenderKeys"],
                                        ),
                                )
                            ),
                        "reading" to
                            patch(
                                baseReading,
                                "tariffId" to input["tariffId"],
                                "tariffPage" to 1,
                                "steps" to
                                    listOf(
                                        baseReading.array("steps")[0],
                                        obj("phrase" to "tariff-note", "slot" to "none"),
                                    ),
                            ),
                    )
            val events = speechEvents(value).map(JsonElement::jsonObject)
            fun anyPhrase(vararg phrases: String) = events.any { it.str("phrase") in phrases }
            obj(
                "senderFirst" to (events.firstOrNull()?.stringOrNull("phrase") == "sender"),
                "sourceWarningFirst" to
                    (events.firstOrNull()?.stringOrNull("phrase") == "unknown-sender"),
                "money" to anyPhrase("money-left", "money-in", "reversal"),
                "fee" to anyPhrase("fee-charged"),
                "balance" to events.any { it.stringOrNull("slot") == "balance" },
                "availableBalance" to events.any { it.stringOrNull("slot") == "availableBalance" },
                "code" to
                    events.any {
                        it.stringOrNull("slot") == "reference" ||
                            it.stringOrNull("value")?.contains("123456") == true
                    },
                "name" to
                    if (anyPhrase("party-private")) "offline"
                    else if (anyPhrase("other-party")) "fixed" else "none",
                "tariffNote" to anyPhrase("tariff-note"),
            )
        }
        "prepareConfirmation" -> prepareConfirmation(input)
        "preparePractice" -> preparePractice(input.str("kind"))
        "readPractice" -> {
            val intake = if (input.containsKey("intake")) input["intake"] as? JsonObject ?: reject("input") else obj()
            if (!otpPolicy(intake).bool("teaching")) reject("otp")
            readPractice(input.stringOrNull("kind") ?: "", input.str("text"), intake)
        }
        "pastedSpeechEvents" -> pastedSpeechEvents(input)
        "installFrame" -> {
            val frame = installFrame(input)
            obj("hash" to frame.hash, "canonical" to frame.canonical, "anchors" to frame.anchors, "typing" to frame.typing)
        }
        "matchLibrary" -> {
            val entries = input.array("frames").map { element ->
                val frame = element.jsonObject
                LibraryEntry(installFrame(frame), frame.str("kind"))
            }
            val match = matchLibrary(entries, input.str("text"), input["intake"] as? JsonObject ?: obj())
            obj("kind" to match.kind, "captures" to match.captures, "fields" to match.result["fields"])
        }
        "prepareTeaching" -> prepareTeaching(input)
        "balanceExport" -> {
            val tracker = BalanceTracker()
            for (event in input.array("events")) tracker.ingest(event.jsonObject)
            Json.parseToJsonElement(tracker.exportState(input["now"]!!.jsonPrimitive.double))
        }
        "balanceRestore" -> {
            val serialized = input.stringOrNull("serialized") ?: input["state"]!!.toString()
            val tracker = BalanceTracker.restoreState(serialized, input["now"]!!.jsonPrimitive.double,
                input["coverageContinuous"]?.jsonPrimitive?.boolean ?: false)
            val outcomes = input.array("events").map { tracker.ingest(it.jsonObject) }
            obj("outcomes" to outcomes, "state" to Json.parseToJsonElement(tracker.exportState(input["finalNow"]!!.jsonPrimitive.double)))
        }
        "balance" -> {
            val tracker = BalanceTracker()
            fun event(e: JsonElement): JsonObject {
                val value = e.jsonObject
                return patch(value, "eventTime" to (value["eventTime"] ?: value["receivedAt"]))
            }
            if (input["previous"] != JsonNull) tracker.ingest(event(input.getValue("previous")))
            val result = tracker.ingest(event(input.getValue("event")))
            var actual =
                patch(
                    result,
                    "replay" to !result.bool("duplicate"),
                    "availableComparison" to
                        (result["availableComparison"] ?: JsonPrimitive("none")),
                )
            if (input.containsKey("subsequent")) {
                actual =
                    patch(
                        actual,
                        "subsequent" to tracker.ingest(event(input.getValue("subsequent"))),
                    )
            }
            actual
        }
        "readingSelection" -> {
            val records =
                array(
                    input.array("confirmedReadings").map {
                        val value = it.jsonObject
                        obj(
                            "digest" to value["digest"],
                            "status" to "confirmed",
                            "payload" to
                                JsonObject(baseReading + value.filterKeys { it != "digest" }),
                        )
                    }
                )
            val plan = input.obj("plan")
            selectReading(
                plan,
                records,
                baseTyping,
                obj(
                    "model" to
                        obj(
                            "key" to baseReading["modelKey"],
                            "modelVersion" to baseReading["modelVersion"],
                            "enabled" to true,
                            "temperatureZeroVerified" to true,
                            "requestedTemperature" to 0,
                        ),
                    "hash" to input["hash"],
                    "typingDigest" to baseReading["typingDigest"],
                ),
            )
            obj("ok" to true, "readingDigest" to plan["readingDigest"])
        }
        "sha256",
        "unicodeFile" -> {
            val bytes =
                if (c.str("operation") == "unicodeFile")
                    Files.readAllBytes(vectorDirectory.resolve(input.str("path")))
                else hexBytes(input.str("hex"))
            obj("byteLength" to bytes.size, "hash" to sha256(bytes))
        }
        "typingDigest" ->
            canonicalResult(typingCanonical(input.obj("typing")), typingDigest(input.obj("typing")))
        "readingDigest" ->
            canonicalResult(
                readingCanonical(input.obj("reading"), input.obj("typing")),
                readingDigest(input.obj("reading"), input.obj("typing")),
            )
        "accountTag" -> obj("hash" to accountTag(input.str("hash"), input.str("uid")))
        "senderDigest" -> obj("hash" to senderDigest(input.str("key")))
        "behaviourDigest" ->
            obj(
                "hash" to
                    behaviourDigest(
                        input.str("senderHash"),
                        input.str("candidateHash"),
                        input.str("uid"),
                    )
            )
        else -> error("Undispatched shared operation: ${c.str("operation")}")
    }
}

class SharedVectors {
    @Test
    fun teachingAdapterPreservesCategoryAndRemoteBlockEvidence() {
        val base =
            vectors
                .first { it.str("id") == "B14" }
                .array("cases")
                .map(JsonElement::jsonObject)
                .first { it.str("operation") == "teachGate" }
        val allowed = patch(base.obj("input"), "categoryAllowed" to true)
        assertEquals(obj("ok" to true), dispatch(patch(base, "input" to allowed)))
        for (change in listOf("classificationAvailable" to false, "remoteBlocked" to true)) rejects(
            "category"
        ) {
            dispatch(patch(base, "input" to patch(allowed, change)))
        }
    }

    @Test
    fun derivedHashProvenanceAndPreimages() {
        val derived = mutableListOf<String>()
        for (family in families.filter { it.str("family") in listOf("U", "C") }) for (vector in
            family.array("vectors").map(JsonElement::jsonObject)) for (c in
            vector.array("cases").map(JsonElement::jsonObject)) {
            val expected = c["expected"] as? JsonObject ?: continue
            val hash = expected.stringOrNull("hash") ?: continue
            val marker = c.stringOrNull("derived")
            assertTrue(marker == null || marker == "sha256(hex)")
            if (marker != null) {
                val bytes = hexBytes(c.obj("input").stringOrNull("hex") ?: expected.str("hex"))
                assertEquals(hash, sha256(bytes))
                assertEquals(expected.int("byteLength"), bytes.size)
                derived.add("${vector.str("id")}/${c.str("name")}")
            }
        }
        assertEquals(
            listOf(
                "C05/terminal-lf-bytes",
                "C05/bom-bytes",
                "U05/flag-canonical",
                "U05/skin-tone-canonical",
                "U05/vs16-canonical",
                "U05/no-vs16-canonical",
                "U10/Straße-canonical",
                "U10/STRASSE-canonical",
            ),
            derived,
        )
    }

    @TestFactory
    fun sharedVectors(): List<DynamicTest> =
        vectors.flatMap { vector ->
            vector.array("cases").map { element ->
                val c = element.jsonObject
                DynamicTest.dynamicTest(
                    "${vector.str("id")}/${c.str("name")} [${c.str("operation")}]"
                ) {
                    val actual =
                        try {
                            dispatch(c)
                        } catch (error: EngineError) {
                            obj("ok" to false, "stage" to error.stage, "validationCheck" to error.validationCheck)
                        }
                    project(actual, superseded[c]?.getValue("originalExpected") ?: c.getValue("expected"))
                }
            }
        } + superseded.map { (original, current) ->
            DynamicTest.dynamicTest("${original.str("name")} now succeeds [${current.str("operation")}]") {
                project(dispatch(current), current.getValue("expected"))
            }
        }

    @Test
    fun inventory() {
        val lift = families.single { it.str("family") == "P1-LIFT" }
        assertEquals(645, lift.array("vectors").sumOf { it.jsonObject.array("cases").size })
        val previousFamilies = families - lift
        assertEquals(2299, previousFamilies.filter { it.str("family") !in listOf("ER1", "ER2", "ER3", "ER4", "NUMBERS", "NUMBERS-MORE") }.sumOf { family -> family.array("vectors").sumOf { it.jsonObject.array("cases").size } })
        assertEquals(25, previousFamilies.count { it.str("family") !in listOf("NUMBERS", "NUMBERS-MORE") })
        assertEquals(1, families.count { it.str("family") == "NUMBERS" })
        assertEquals(1, families.count { it.str("family") == "NUMBERS-MORE" })
        assertTrue(families.all { it.int("version") == 1 })
        assertEquals(vectors.size, vectors.map { it.str("id") }.toSet().size)
        for (vector in vectors) assertEquals(
            vector.array("cases").size,
            vector.array("cases").map { it.jsonObject.str("name") }.toSet().size,
        )
        val ids =
            listOf("U" to 11, "B" to 19, "C" to 10, "S" to 12, "T" to 5, "P" to 20)
                .flatMap { (family, count) -> (1..count).map { "%s%02d".format(family, it) } }
                .sorted()
        assertEquals(77, ids.size)
        assertEquals(
            ids,
            vectors.map { it.str("id") }.filter { Regex("[UBCSTP]\\d{2}").matches(it) }.sorted(),
        )
        assertEquals(13, families.first { it.str("family") == "DIGEST" }.array("vectors").size)
        assertEquals(6, families.first { it.str("family") == "UNICODE" }.array("vectors").size)
        assertEquals(
            listOf("ascii-digit-anchor", "unicode-digit-anchor", "unicode-number-anchor", "extra-amount-key", "extra-reference-key",
                "too-few-slots", "too-many-slots", "malformed-header", "malformed-anchor-edge"),
            vectors.filter { it.str("id") == "EXPLAIN-PROMPT-REFUSE" }.flatMap { vector -> vector.array("cases").map { it.jsonObject.str("name") } },
        )
    }
}
