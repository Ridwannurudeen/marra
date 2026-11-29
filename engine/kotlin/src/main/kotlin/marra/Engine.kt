package marra

import java.util.Collections
import java.util.WeakHashMap
import kotlinx.serialization.json.*

private object CounterpartyPrefixes {
    val folded = requireNotNull(javaClass.getResourceAsStream("/marra/counterparty-prefixes.json"))
        .bufferedReader(Charsets.UTF_8).use { reader ->
            Json.parseToJsonElement(reader.readText()).jsonArray.map { fold(it.jsonPrimitive.content) }.toSet()
        }
}

private fun copiedSurfaces(value: JsonElement?): List<String> = when (value) {
    JsonNull -> emptyList()
    is JsonArray -> value.map { it.jsonPrimitive.content }
    else -> listOf(value!!.jsonPrimitive.content)
}

fun matchesTypingCapture(capture: String, surface: String, slot: String, profileName: String, anchor: String): Boolean {
    val profile = MONEY_PROFILES[profileName] ?: reject("typing", "typing:derivation-fields")
    if (slot !in SLOT_IDS || slot == "direction") reject("typing", "typing:derivation-fields")
    val copied = normalize(surface)
    if (capture == copied) return true
    if (slot == "holderName" && capture == "$copied,") return true
    if (slot == "branch" && capture == "$copied.") return true
    if (slot == "counterparty" && capture.isNotEmpty() && copied.endsWith(" $capture")) {
        val prefix = copied.dropLast(capture.length + 1)
        val folded = fold(prefix)
        return folded in CounterpartyPrefixes.folded && folded.split(' ').all { it in PUBLIC_WORDS } &&
            (anchor == "$prefix " || anchor.endsWith(" $prefix "))
    }
    if (slot !in listOf("amount", "balance", "fee", "availableBalance")) return false
    val markers = if (profile.currency == null) emptyList() else listOf(profile.currency) + profile.symbols
    if (markers.any { marker -> capture == marker + copied || capture == "$marker $copied" ||
            capture == copied + marker || capture == "$copied $marker" }) return true
    return try {
        parseSlot(capture, slot, profileName) == parseSlot(copied, slot, profileName)
    } catch (_: EngineError) {
        false
    }
}

private fun anyCopiedOverlap(captures: List<String>, fields: List<JsonObject>): Boolean =
    fields.any { copied -> SLOT_IDS.filter { it != "direction" }.any { slot ->
        copiedSurfaces(copied[slot]).any { surface ->
            val normalized = normalize(surface)
            captures.any { capture -> capture.contains(normalized) || normalized.contains(capture) }
        }
    } }

fun deriveTyping(structure: JsonObject, extractions: JsonArray): JsonObject {
    val anchors = structure.strings("anchors")
    val captures = structure.array("captures").map { (it as? JsonArray ?: reject("typing", "typing:derivation-shape")).map { value ->
        (value as? JsonPrimitive)?.takeIf { it.isString }?.content ?: reject("typing", "typing:derivation-shape")
    } }
    val blankCount = anchors.size - 1
    if (blankCount !in 1..15 || extractions.isEmpty() || captures.size != extractions.size ||
        captures.any { it.size != blankCount }) reject("typing", "typing:derivation-shape")
    val evidence = extractions.map { it as? JsonObject ?: reject("typing", "typing:derivation-fields") }
    val profileName = evidence.first().stringOrNull("moneyProfile") ?: reject("typing", "typing:derivation-money-profile")
    if (profileName !in MONEY_PROFILES) reject("typing", "typing:derivation-money-profile")
    val fields = evidence.map { it["fields"] as? JsonObject ?: reject("typing", "typing:derivation-fields") }
    for ((index, extraction) in evidence.withIndex()) {
        val copied = fields[index]
        if (!exactKeys(copied, SLOT_IDS) || extraction.stringOrNull("moneyProfile") != profileName) reject("typing", "typing:derivation-fields")
        if (copied.stringOrNull("direction") !in listOf("debit", "credit", "none") ||
            copied["direction"] != fields.first()["direction"]) reject("direction")
        for (slot in SLOT_IDS) {
            if (slot == "direction") continue
            val value = copied[slot]
            if (value == JsonNull) continue
            if (if (slot == "other") value !is JsonArray || value.isEmpty() ||
                    value.any { it !is JsonPrimitive || !it.isString || it.content.isEmpty() }
                else value !is JsonPrimitive || !value.isString || value.content.isEmpty()) reject("typing", "typing:derivation-field-shape")
        }
    }
    val direction = fields.first().str("direction")
    assertSemanticEvidence(anchors, direction)
    val slots = (0 until blankCount).map { index ->
        val candidates = SLOT_IDS.filter { it != "direction" }.filter { slot ->
            fields.withIndex().all { (sampleIndex, copied) ->
                val capture = captures[sampleIndex][index]
                copiedSurfaces(copied[slot]).any { surface ->
                    matchesTypingCapture(capture, surface, slot, profileName, anchors[index])
                }
            }
        }
        val column = captures.map { it[index] }
        when {
            candidates.size == 1 -> candidates[0]
            candidates.isEmpty() && column.all { it == column[0] } && !anyCopiedOverlap(column, fields) -> "redacted"
            else -> null
        }
    }
    return obj("direction" to direction, "moneyProfile" to profileName, "slots" to slots,
        "unresolved" to slots.indices.filter { slots[it] == null })
}

fun typingRepairSamples(structure: JsonObject, extractions: JsonArray): List<Int> {
    val derivation = deriveTyping(structure, extractions)
    if (extractions.size < 4) return emptyList()
    val anchors = structure.strings("anchors")
    val captures = structure.array("captures").map { row -> row.jsonArray.map { it.jsonPrimitive.content } }
    val occupied = derivation.array("slots").filter { it != JsonNull }.map { it.jsonPrimitive.content }.toSet()
    val repairs = mutableSetOf<Int>()
    for (index in derivation.ints("unresolved")) {
        val candidates = SLOT_IDS.filter { it != "direction" && (it == "other" || it !in occupied) }.map { slot ->
            extractions.indices.filter { sampleIndex ->
                copiedSurfaces(extractions[sampleIndex].jsonObject.obj("fields")[slot]).none { surface ->
                    matchesTypingCapture(captures[sampleIndex][index], surface, slot,
                        derivation.str("moneyProfile"), anchors[index])
                }
            }
        }.filter { it.size == 1 }
        if (candidates.size == 1) repairs += candidates[0][0]
    }
    return repairs.sorted()
}

fun typingFallbackContext(structure: JsonObject, slots: JsonArray, blankIndex: Int, moneyProfile: String): JsonObject {
    val anchors = structure.strings("anchors")
    val captures = structure.array("captures").map { row -> row.jsonArray.map { it.jsonPrimitive.content } }
    if (moneyProfile !in MONEY_PROFILES || slots.size != anchors.size - 1 || blankIndex !in slots.indices ||
        captures.isEmpty() || captures.any { it.size != slots.size }) reject("typing", "typing:fallback-context-shape")
    val occupied = slots.filter { it != JsonNull }.map { it.jsonPrimitive.content }.toSet()
    val availableRoles = SLOT_IDS.filter { it != "direction" && (it == "other" || it !in occupied) }.filter { slot ->
        captures.all { row ->
            val capture = row[blankIndex]
            val nameShape = if (slot in listOf("holderName", "counterparty", "branch")) {
                scalarValues(capture).any { category(it).startsWith("L") } && try {
                    parseSlot(capture, "balance", moneyProfile)
                    false
                } catch (_: EngineError) {
                    true
                }
            } else true
            nameShape && try {
                parseSlot(capture, slot, moneyProfile)
                true
            } catch (_: EngineError) {
                false
            }
        }
    }
    fun publicTokens(anchor: String): List<String> = tokenize(anchor).mapNotNull { token ->
        val points = scalarValues(token.text)
        var start = 0
        var end = points.size
        while (start < end && category(points[start]).startsWith("P")) start++
        while (end > start && category(points[end - 1]).startsWith("P")) end--
        val word = fromScalars(points.subList(start, end))
        word.takeIf { fold(it) in PUBLIC_WORDS }
    }
    return obj("before" to publicTokens(anchors[blankIndex]), "after" to publicTokens(anchors[blankIndex + 1]),
        "availableRoles" to availableRoles)
}

fun assertSupportedExtraction(extraction: JsonObject) {
    if (extraction["unsupportedComposite"] != JsonPrimitive(false)) reject("unsupported-composite")
}

private fun assertPracticeIsolation(texts: List<String>) {
    if (texts.any { text ->
        val parts = mutableListOf<String>()
        val word = mutableListOf<Int>()
        for (cp in scalarValues(text)) {
            val kind = category(cp)
            if (kind.startsWith("L") || kind == "Nd") word += cp
            else {
                if (word.isNotEmpty()) {
                    parts += fold(fromScalars(word))
                    word.clear()
                }
                parts += fromScalars(listOf(cp))
            }
        }
        if (word.isNotEmpty()) parts += fold(fromScalars(word))
        parts.indices.any { i ->
            parts[i] in listOf("marra", "kite", "cedar") &&
                parts.getOrNull(i + 1) == " " &&
                parts.getOrNull(i + 2) == "practice" &&
                parts.getOrNull(i + 3) == " " &&
                parts.getOrNull(i + 4) == "bank"
        }
    }) reject("practice-isolation")
}

private fun copiedExtraction(
    extraction: JsonObject,
    typing: JsonObject,
    anchors: List<String>,
    sample: JsonObject,
    captures: List<String>,
): JsonObject {
    if (!extraction.bool("sourceVerified")) reject("source")
    assertSupportedExtraction(extraction)
    val fields = extraction["fields"] as? JsonObject ?: reject("typing", "typing:extraction-fields")
    if (!exactKeys(fields, SLOT_IDS) || fields["direction"] != typing["direction"]) reject("typing", "typing:extraction-fields")
    val copied = mutableListOf<JsonObject>()
    val result = emptyFields(typing.str("direction")).toMutableMap()
    for (slot in SLOT_IDS) {
        if (slot == "direction") continue
        val value = fields[slot]
        if (value == JsonNull) continue
        if (slot == "other") {
            if (
                value !is JsonArray ||
                    value.isEmpty() ||
                    value.any { it !is JsonPrimitive || !it.isString || it.content.isEmpty() }
            )
                reject("typing", "typing:extraction-other-shape")
            result[slot] =
                array(
                    value.map { element ->
                        val surface = element.jsonPrimitive.content
                        copied += obj("slot" to slot, "surface" to surface)
                        parseSlot(normalize(surface), "other", typing.str("moneyProfile"))
                    }
                )
        } else {
            var surface =
                (value as? JsonPrimitive)?.takeIf { it.isString && it.content.isNotEmpty() }?.content
                    ?: reject("typing", "typing:extraction-field-shape")
            val normalized = normalize(surface)
            if (slot == "counterparty") {
                val matched = typing.strings("slots").withIndex().firstOrNull { (index, assigned) ->
                    assigned == slot && captures[index] != normalized &&
                        matchesTypingCapture(captures[index], normalized, slot, typing.str("moneyProfile"), anchors[index])
                }
                if (matched != null) surface = captures[matched.index]
            }
            copied += obj("slot" to slot, "surface" to surface)
            result[slot] = j(parseSlot(normalize(surface), slot, typing.str("moneyProfile")))
        }
        if (slot in listOf("amount", "fee", "balance", "availableBalance"))
            result["currency"] = j(MONEY_PROFILES.getValue(typing.str("moneyProfile")).currency)
    }
    enforceCopiedValueVeto(anchors, array(copied), typing.str("moneyProfile"), sample)
    return JsonObject(result)
}

fun assertSemanticEvidence(anchors: List<String>, direction: String) {
    val roles = anchors.flatMap { detectDiscriminators(it).strings("roles") }
    if ("otp" in roles) reject("otp")
    if (
        if (direction == "none")
            roles.none { it in listOf("failed", "reversal", "fee", "loan_due", "token") }
        else direction !in roles
    )
        reject("direction")
    if (
        ("debit" in roles && "credit" in roles) ||
            (direction == "debit" && "credit" in roles) ||
            (direction == "credit" && "debit" in roles) ||
            (direction == "none" &&
                "failed" !in roles &&
                "reversal" !in roles &&
                ("debit" in roles || "credit" in roles)) ||
            (direction != "none" && "failed" in roles) ||
            "negative" in roles
    )
        reject("direction")
}

fun assertKindEvidence(anchors: List<String>, kind: String, typing: JsonObject? = null) {
    if (kind !in listOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token"))
        reject("kind")
    val roles = anchors.flatMap { detectDiscriminators(it).strings("roles") }
    if (kind !in roles) reject("kind")
    if (
        kind == "fee" &&
            "debit" in roles &&
            roles.all { it == "fee" || it == "debit" } &&
            typing?.strings("slots")?.contains("fee") == true &&
            "amount" !in typing.strings("slots")
    )
        return
    val evidence =
        roles.filter { it in listOf("failed", "reversal", "loan_due", "token") }.toMutableList()
    if ("failed" !in roles && "reversal" !in roles) {
        if ("debit" in roles) evidence += "debit"
        if ("credit" in roles) evidence += "credit"
    }
    if (evidence.isEmpty() && "fee" in roles) evidence += "fee"
    if ("otp" in roles || "negative" in roles || evidence.any { it != kind }) reject("kind")
}

fun prepareTeaching(input: JsonObject): JsonObject {
    val source = identifySource(input.obj("source"))
    assertTeachingContext(
        JsonObject(input.obj("context") + ("observedSource" to j(source.str("status") == "public")))
    )
    return prepareAuditedTeaching(input)
}

fun prepareConfirmation(input: JsonObject): JsonObject {
    if (!isHash(input["existingHash"])) reject("hash")
    if ((input["source"] as? JsonObject)?.stringOrNull("kind") != "paste") reject("source")
    val context = input.obj("context")
    assertCategoryContext(context)
    if (context["typingSourceVerified"] != JsonPrimitive(true)) reject("source")
    val prepared = prepareAuditedTeaching(input)
    if (prepared["hash"] != input["existingHash"]) reject("hash")
    return JsonObject(prepared + obj("source" to "paste", "observedSource" to false))
}

private fun prepareAuditedTeaching(input: JsonObject): JsonObject {
    for (element in input.array("samples")) {
        val sample = element as? JsonObject ?: reject("input")
        if (
            !otpPolicy(
                    JsonObject(
                        input.filterKeys {
                            it in listOf("otpSignal", "uncertainCode", "redacted")
                        } + ("text" to j(sample.str("text")))
                    )
                )
                .bool("teaching")
        )
            reject("otp")
        if (!sample.obj("extraction").bool("sourceVerified")) reject("source")
        assertSupportedExtraction(sample.obj("extraction"))
    }
    assertPracticeIsolation(input.array("samples").map { normalize((it as JsonObject).str("text")) })
    val names = if (input.containsKey("verifiedInstitutionNames")) {
        val values = input["verifiedInstitutionNames"] as? JsonArray ?: reject("sender-name")
        values.map { (it as? JsonPrimitive)?.takeIf { value -> value.isString }?.content ?: reject("sender-name") }
    } else emptyList()
    val structure =
        buildStructure(input.array("samples").map { (it as JsonObject).str("text") }, names)
    assertPracticeIsolation(structure.strings("anchors"))
    val typing = input.obj("typing")
    val anchors = structure.strings("anchors")
    validateTyping(typing, anchors.size - 1)
    assertSemanticEvidence(anchors, typing.str("direction"))
    admit(anchors, readNegativeCorpus(input))
    val checked = input.array("samples").map { element ->
        val sample = element as JsonObject
        val match = scan(anchors, sample.str("text"), typing)
        val sampleIndex = structure.strings("samples").indexOf(normalize(sample.str("text")))
        val modelFields = copiedExtraction(sample.obj("extraction"), typing, anchors,
            obj("text" to sample["text"], "retainedTokenIndices" to structure.array("mappings")[sampleIndex]),
            match.strings("captures"))
        match to modelFields
    }
    val fields = input.array("samples").map { it.jsonObject.obj("extraction").obj("fields") }
    val derivation = deriveTyping(obj("anchors" to anchors,
        "captures" to checked.map { it.first["captures"] }),
        array(fields.map { obj("fields" to it, "moneyProfile" to typing["moneyProfile"]) }))
    for ((index, slot) in typing.strings("slots").withIndex()) {
        if (slot == "redacted" && derivation.array("slots")[index] != JsonPrimitive("redacted"))
            reject("typing", "typing:redacted-mismatch")
        val column = checked.map { it.first.strings("captures")[index] }
        if (column.any { it != column[0] } && !anyCopiedOverlap(column, fields))
            reject("typing", "typing:unmatched-varying")
    }
    for ((match, modelFields) in checked) {
        val actual = match.obj("fields")
        for (slot in SLOT_IDS) {
            val observed = actual[slot]
            val proposed = modelFields[slot]
            if (observed is JsonArray && proposed is JsonArray) {
                if (observed != proposed) reject("typing", "typing:extraction-list-mismatch")
            } else if (observed != proposed &&
                !(observed is JsonPrimitive && observed.isString && proposed is JsonPrimitive && proposed.isString &&
                    (slot == "holderName" && observed.content == "${proposed.content}," ||
                        slot == "branch" && observed.content == "${proposed.content}.")))
                reject("typing", "typing:extraction-mismatch")
        }
    }
    return obj(
        "anchors" to anchors,
        "canonical" to serialize(anchors),
        "hash" to skeletonHash(anchors),
        "typing" to Json.parseToJsonElement(typing.toString()),
        "typingDigest" to typingDigest(typing),
    )
}

class InstalledFrame(
    val hash: String,
    val canonical: String,
    anchors: List<String>,
    typing: JsonObject,
) {
    val anchors: List<String> = Collections.unmodifiableList(anchors.toList())
    val typing: JsonObject =
        JsonObject(
            Collections.unmodifiableMap(
                typing.toMutableMap().apply {
                    put(
                        "slots",
                        JsonArray(Collections.unmodifiableList(typing.array("slots").toList())),
                    )
                }
            )
        )
}

private val installed = Collections.synchronizedMap(WeakHashMap<InstalledFrame, CompiledAnchors>())

fun installFrame(input: JsonObject): InstalledFrame {
    if (!isHash(input["hash"]) || sha256(input.str("canonical")) != input.str("hash"))
        reject("hash")
    val anchors = parseCanonical(input.str("canonical"))
    assertPracticeIsolation(anchors)
    admit(anchors, readNegativeCorpus(input))
    val typing = input.obj("typing")
    validateTyping(typing, anchors.size - 1)
    assertSemanticEvidence(anchors, typing.str("direction"))
    val frame = InstalledFrame(input.str("hash"), input.str("canonical"), anchors, typing)
    installed[frame] = compileAnchors(frame.anchors)
    return frame
}

fun selectMatch(matches: JsonArray): JsonObject {
    if (matches.isEmpty()) reject("no-match")
    val first = matches[0] as JsonObject
    if (
        matches.drop(1).any { element ->
            val match = element as JsonObject
            match["kind"] != first["kind"] ||
                match["captures"] != first["captures"] ||
                match["typing"]?.let(::compactJson) != first["typing"]?.let(::compactJson)
        }
    )
        reject("ambiguous-reading")
    return first
}

data class LibraryEntry(val frame: InstalledFrame, val kind: String)

data class LibraryMatch(
    val frame: InstalledFrame,
    val kind: String,
    val captures: List<String>,
    val result: JsonObject,
)

fun matchLibrary(
    frames: List<LibraryEntry>,
    input: String,
    intake: JsonObject = obj(),
): LibraryMatch {
    if (!otpPolicy(intake).bool("teaching")) reject("otp")
    val text = normalize(input)
    if (!otpPolicy(JsonObject(intake + ("text" to j(text)))).bool("teaching")) reject("otp")
    assertPracticeIsolation(listOf(text))
    val matches = mutableListOf<LibraryMatch>()
    for (entry in
        frames.sortedWith { left, right -> compareUtf8(left.frame.hash, right.frame.hash) }) {
        val anchors = installed[entry.frame] ?: reject("installation")
        assertKindEvidence(entry.frame.anchors, entry.kind, entry.frame.typing)
        try {
            val result = scan(anchors, text, entry.frame.typing)
            matches += LibraryMatch(entry.frame, entry.kind, result.strings("captures"), result)
        } catch (_: EngineError) {
            continue
        }
    }
    selectMatch(
        array(
            matches.map {
                obj("kind" to it.kind, "captures" to it.captures, "typing" to it.frame.typing)
            }
        )
    )
    val match = matches.first()
    val captures = match.captures.mapIndexed { index, capture ->
        if (match.frame.typing.strings("slots")[index] == "redacted") "" else capture
    }
    return match.copy(captures = captures, result = JsonObject(match.result + ("captures" to array(captures))))
}

fun matchLibrary(
    frames: List<LibraryEntry>,
    input: ByteArray,
    intake: JsonObject = obj(),
): LibraryMatch {
    if (!otpPolicy(intake).bool("teaching")) reject("otp")
    return matchLibrary(frames, normalize(input), intake)
}
