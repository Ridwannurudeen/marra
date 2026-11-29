package marra

import kotlinx.serialization.json.*

private fun JsonArray.text(index: Int): String =
    (this[index] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: reject("input")

private fun JsonArray.numberLanguage(): String {
    val lang = (getOrNull(0) as? JsonPrimitive)?.takeIf { it.isString }?.content
        ?: reject("number-language")
    if (lang !in numberLanguages && lang !in additionalNumberLanguages) reject("number-language")
    return lang
}
private fun JsonArray.texts(index: Int): List<String> =
    this[index].jsonArray.map { it.jsonPrimitive.content }

private fun JsonArray.record(index: Int): JsonObject = this[index].jsonObject

private fun JsonArray.optionalRecord(index: Int): JsonObject? =
    getOrNull(index)?.takeUnless { it == JsonNull }?.jsonObject

private fun <T> JsonArray.withInput(
    index: Int,
    string: (String) -> T,
    bytes: (ByteArray) -> T,
): T {
    val value = this[index]
    return if (value is JsonObject && value.containsKey("\$bytes"))
        bytes(value.ints("\$bytes").map { it.toByte() }.toByteArray())
    else string(text(index))
}

private fun materialize(value: JsonElement): JsonElement =
    when (value) {
        is JsonObject ->
            if (value.keys == setOf("\$number")) Json.parseToJsonElement(value.str("\$number"))
            else JsonObject(value.mapValues { materialize(it.value) })
        is JsonArray -> JsonArray(value.map(::materialize))
        else -> value
    }

private fun frameJson(frame: InstalledFrame): JsonObject =
    obj("hash" to frame.hash, "canonical" to frame.canonical, "anchors" to frame.anchors, "typing" to frame.typing)

private fun dispatch(api: String, a: JsonArray): Any? {
    fun plan(index: Int): JsonObject? = a.optionalRecord(index)
    return when (api) {
        "EngineError" -> EngineError(a.text(0)).let { obj("message" to it.message, "stage" to it.stage) }
        "reject" -> reject(a.text(0))
        "spell" -> {
            val lang = a.numberLanguage()
            val n = (a.getOrNull(1) as? JsonPrimitive)?.takeUnless { it.isString }?.doubleOrNull
                ?: reject("number-range")
            if (!n.isFinite() || n % 1.0 != 0.0) reject("number-range")
            spell(lang, n.toLong())
        }
        "parse" -> {
            val lang = a.numberLanguage()
            val words = (a.getOrNull(1) as? JsonPrimitive)?.takeIf { it.isString }?.content
                ?: reject("number-words")
            parse(lang, words)
        }
        "spellAmount" -> {
            val lang = a.numberLanguage()
            val profile = (a.getOrNull(1) as? JsonPrimitive)?.takeIf { it.isString }?.content
                ?: reject("number-profile")
            // Keep profile/currency validation ahead of untyped minor-input validation.
            spellAmount(lang, profile, "0")
            val minorUnits = (a.getOrNull(2) as? JsonPrimitive)?.takeIf { it.isString }?.content
                ?: reject("number-range")
            spellAmount(lang, profile, minorUnits)
        }
        "category" -> category(a[0].jsonPrimitive.int)
        "decimal" -> decimal(a[0].jsonPrimitive.int)
        "hasNumber" -> hasNumber(a.text(0))
        "assertCharacters" -> assertCharacters(a.text(0))
        "utf8" -> utf8(a.text(0)).map { it.toInt() and 255 }
        "decode" -> decode(a[0].jsonArray.map { it.jsonPrimitive.int.toByte() }.toByteArray())
        "nfc" -> nfc(a.text(0))
        "fold" -> fold(a.text(0))
        "checkLimit" -> checkLimit(a.text(0), a.text(1))
        "normalize" -> a.withInput(0, { normalize(it) }, { normalize(it) })
        "tokenize" -> tokenize(a.text(0)).map { obj("text" to it.text, "start" to it.start, "end" to it.end) }
        "compareUtf8" -> compareUtf8(a.text(0), a.text(1))
        "validateCapture" -> validateCapture(a.text(0))
        "detectDiscriminators" -> detectDiscriminators(a.text(0))
        "isOtp" -> isOtp(a.text(0))
        "exactKeys" -> exactKeys(a[0], a.texts(1))
        "validateTyping" -> validateTyping(a[0], a.getOrNull(1)?.jsonPrimitive?.int)
        "parseMoney" -> parseMoney(a.text(0), a.text(1), a.getOrNull(2)?.jsonPrimitive?.boolean ?: false)
        "resolvePrintedMoney" -> resolvePrintedMoney(a.text(0), a.record(1), a.text(2))
        "copiedMoneyOccurs" -> copiedMoneyOccurs(a.text(0), a.text(1), a.text(2))
        "arbitrateTypedSpans" -> arbitrateTypedSpans(a.text(0), a.record(1), a.text(2))
        "copiedIdentifierOccurs" -> copiedIdentifierOccurs(a.text(0), a.text(1))
        "parseTime" -> parseTime(a.text(0))
        "parseSlot" -> parseSlot(a.text(0), a.text(1), a.text(2))
        "emptyFields" -> emptyFields(a.text(0))
        "extract" -> extract(a.texts(0), a.record(1), if (a.size > 2) a.texts(2) else emptyList())
        "deriveTyping" -> deriveTyping(a.record(0), a[1].jsonArray)
        "matchesTypingCapture" -> matchesTypingCapture(a.text(0), a.text(1), a.text(2), a.text(3), a.text(4))
        "typingRepairSamples" -> typingRepairSamples(a.record(0), a[1].jsonArray)
        "typingFallbackContext" -> typingFallbackContext(a.record(0), a[1].jsonArray, a[2].jsonPrimitive.int, a.text(3))
        "auditLiterals" -> auditLiterals(a[0].jsonArray, if (a.size > 1) a.texts(1) else emptyList())
        "partitionSamples" -> partitionSamples(a[0].jsonArray)
        "lcsPairs" -> lcsPairs(a.texts(0), a.texts(1)).map { listOf(it.first, it.second) }
        "buildStructure" -> buildStructure(a.texts(0), if (a.size > 1) a.texts(1) else emptyList())
        "assertTeachingContext" -> assertTeachingContext(a.record(0))
        "assertCategoryContext" -> assertCategoryContext(a.record(0))
        "enforceCopiedValueVeto" -> enforceCopiedValueVeto(a.texts(0), a[1].jsonArray, a.text(2), a.optionalRecord(3))
        "unknownShape" -> a.withInput(0, { unknownShape(it, plan(1)) }, { unknownShape(it, plan(1)) })
        "validateAnchors" -> validateAnchors(a.texts(0))
        "serialize" -> serialize(a.texts(0))
        "parseCanonical" -> a.withInput(0, { parseCanonical(it) }, { parseCanonical(it) })
        "admit" -> admit(a.texts(0), if (a.size > 1) a.texts(1) else NEGATIVE_CORPUS)
        "compileAnchors" -> obj("anchors" to compileAnchors(a.texts(0)).anchors)
        "kmpOccurrences" -> kmpOccurrences(a.text(0), a.text(1), a.getOrNull(2)?.jsonPrimitive?.int ?: 0)
        "scan" -> a.withInput(1,
            { if (a[0] is JsonObject) scan(compileAnchors(a.record(0).strings("compiled")), it, plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true)
                else scan(a.texts(0), it, plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true) },
            { if (a[0] is JsonObject) scan(compileAnchors(a.record(0).strings("compiled")), it, plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true)
                else scan(a.texts(0), it, plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true) })
        "scanNormalized" -> if (a[0] is JsonObject)
            scanNormalized(compileAnchors(a.record(0).strings("compiled")), a.text(1), plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true)
            else scanNormalized(a.texts(0), a.text(1), plan(2), a.getOrNull(3)?.jsonPrimitive?.boolean ?: true)
        "isHash" -> isHash(a[0])
        "sha256" -> a.withInput(0, { sha256(it) }, { sha256(it) })
        "skeletonHash" -> skeletonHash(a.texts(0))
        "typingCanonical" -> typingCanonical(a.record(0))
        "typingDigest" -> typingDigest(a.record(0))
        "readingCanonical" -> readingCanonical(a.record(0), a.record(1), plan(2))
        "readingDigest" -> readingDigest(a.record(0), a.record(1), plan(2))
        "allowedDecisions" -> allowedDecisions(a.record(0))
        "explainPrompt" -> explainPrompt(a.text(0), a.record(1))
        "composeReading" -> composeReading(a.getOrNull(0), a.record(1), a.record(2))
        "accountTag" -> accountTag(a.text(0), a.text(1))
        "senderDigest" -> senderDigest(a.text(0))
        "behaviourDigest" -> behaviourDigest(a.text(0), a.text(1), a.text(2))
        "validateSender" -> validateSender(a.text(0), if (a.size > 1) a.texts(1) else emptyList())
        "identifySource" -> identifySource(a.record(0))
        "validateVerifiedNames" -> validateVerifiedNames(a.texts(0))
        "validateReading" -> validateReading(a[0], a.record(1), plan(2))
        "selectReading" -> selectReading(a.record(0), a[1].jsonArray, a.record(2), a.record(3))
        "tariffApplies" -> tariffApplies(a.record(0))
        "otpPolicy" -> otpPolicy(a.record(0))
        "guardInference" -> guardInference(a.record(0))
        "planUnknownRequest" -> a.withInput(0, { planUnknownRequest(it, a[1].jsonPrimitive.boolean, plan(2), plan(3) ?: obj()) }, { planUnknownRequest(it, a[1].jsonPrimitive.boolean, plan(2), plan(3) ?: obj()) })
        "unknownSpeech" -> unknownSpeech(a.record(0))
        "auditOutbound" -> auditOutbound(a.record(0), a.texts(1))
        "speechEvents" -> speechEvents(a.record(0))
        "pastedSpeechEvents" -> pastedSpeechEvents(a.getOrNull(0) as? JsonObject ?: reject("input"))
        "preparePractice" -> preparePractice((a.getOrNull(0) as? JsonPrimitive)?.takeIf { it.isString }?.content ?: reject("practice"))
        "readPractice" -> {
            val intake = if (a.size > 2) a[2] as? JsonObject ?: reject("input") else obj()
            if (!otpPolicy(intake).bool("teaching")) reject("otp")
            if (a.size < 2) reject("input")
            a.withInput(1, { readPractice((a.getOrNull(0) as? JsonPrimitive)?.takeIf { it.isString }?.content ?: "", it, intake) }, { readPractice((a.getOrNull(0) as? JsonPrimitive)?.takeIf { it.isString }?.content ?: "", it, intake) })
        }
        "checkBalance" -> checkBalance(a.record(0))
        "BalanceTracker.exportState" -> {
            val tracker = BalanceTracker()
            for (event in a[0].jsonArray) tracker.ingest(event.jsonObject)
            tracker.exportState(a[1].jsonPrimitive.double)
        }
        "BalanceTracker.restoreState" -> {
            val tracker = BalanceTracker.restoreState(a.text(0), a[1].jsonPrimitive.double, (a[2] as? JsonPrimitive)?.takeUnless { it.isString }?.booleanOrNull ?: reject("balance-state"))
            val outcomes = a[3].jsonArray.map { tracker.ingest(it.jsonObject) }
            obj("outcomes" to outcomes, "state" to tracker.exportState(a[4].jsonPrimitive.double))
        }
        "BalanceTracker.ingest" -> {
            val tracker = BalanceTracker()
            if (a.size > 1) tracker.exportState(a[1].jsonPrimitive.double)
            a[0].jsonArray.map { tracker.ingest(it.jsonObject) }
        }
        "assertSupportedExtraction" -> assertSupportedExtraction(a.record(0))
        "assertSemanticEvidence" -> assertSemanticEvidence(a.texts(0), a.text(1))
        "assertKindEvidence" -> assertKindEvidence(a.texts(0), a.text(1), plan(2))
        "prepareTeaching" -> prepareTeaching(a.record(0))
        "prepareConfirmation" -> prepareConfirmation(a.record(0))
        "installFrame" -> frameJson(installFrame(a.record(0)))
        "selectMatch" -> selectMatch(a[0].jsonArray)
        "matchLibrary" -> {
            val entries = a[0].jsonArray.map {
                val entry = it.jsonObject
                val input = entry.obj("input")
                val registered = installFrame(input)
                val frame = if (entry["registered"] == JsonPrimitive(false))
                    InstalledFrame(registered.hash, registered.canonical, registered.anchors, registered.typing)
                    else registered
                LibraryEntry(frame, entry.str("kind"))
            }
            val match = a.withInput(1, { matchLibrary(entries, it, plan(2) ?: obj()) }, { matchLibrary(entries, it, plan(2) ?: obj()) })
            obj("frame" to frameJson(match.frame), "kind" to match.kind, "captures" to match.captures,
                "typing" to match.frame.typing, "result" to match.result)
        }
        else -> error("Unknown cross-check API: $api")
    }
}

fun main(args: Array<String>) {
    val requests =
        Json.parseToJsonElement(System.`in`.bufferedReader(Charsets.UTF_8).readText()).jsonArray
    if (args.contentEquals(arrayOf("--compact-json"))) {
        System.out.write(utf8(array(requests.map(::compactJson)).toString()))
        System.out.flush()
        return
    }
    require(args.isEmpty()) { "Unknown cross-check mode" }
    val results =
        requests.map { element ->
            val input = element.jsonObject
            try {
                val result = dispatch(input.str("api"), materialize(input["args"]!!).jsonArray)
                obj("ok" to true, "stage" to null, "output" to if (result == Unit) null else result)
            } catch (error: EngineError) {
                obj("ok" to false, "stage" to error.stage)
            }
        }
    System.out.write(utf8(array(results).toString()))
    System.out.flush()
}
