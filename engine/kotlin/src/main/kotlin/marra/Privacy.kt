package marra

import kotlinx.serialization.json.*

fun assertCategoryContext(context: JsonObject) {
    if (
        context["classificationAvailable"] != JsonPrimitive(true) ||
            context["categoryAllowed"] != JsonPrimitive(true) ||
            context["remoteBlocked"] != JsonPrimitive(false)
    )
        reject("category")
}

fun assertTeachingContext(context: JsonObject) {
    if (context["observedSource"] != JsonPrimitive(true)) reject("source")
    assertCategoryContext(context)
    if (context["typingSourceVerified"] != JsonPrimitive(true)) reject("source")
}

fun enforceCopiedValueVeto(anchors: List<String>, copiedValues: JsonArray, moneyProfile: String, sample: JsonObject? = null) {
    val profile = MONEY_PROFILES[moneyProfile] ?: reject("typing", "typing:copied-money-profile")
    if (anchors.any(::hasNumber)) reject("number-literal")
    val iso = profile.currency
    val foldedSample = sample?.let { fold(normalize(it.str("text"))) }
    val retained = sample?.ints("retainedTokenIndices")?.toSet() ?: emptySet()
    val retainedSpans = foldedSample?.let { tokenize(it).filterIndexed { index, _ -> index in retained } } ?: emptyList()
    val anchorTokens = anchors.map { anchor -> tokenize(anchor).map { it.text } }
    val foldedAnchors = anchorTokens.map { tokens -> tokens.map(::fold) }
    val trimmedAnchors = anchorTokens.map { tokens -> tokens.map { token ->
        fold(fromScalars(scalarValues(token)
            .dropWhile { category(it).startsWith("P") }
            .dropLastWhile { category(it).startsWith("P") }))
    } }
    for (item in copiedValues) {
        val value = item.jsonObject
        val slot = value.str("slot")
        val raw = value.str("surface")
        if (slot == "direction" || raw.isEmpty()) continue
        val surface = normalize(raw)
        if (slot == "currency") {
            if (iso == null || (surface != iso && surface !in profile.symbols)) reject("currency")
            if (surface == iso && fold(surface) in PUBLIC_WORDS) continue
        }
        if (foldedSample != null && slot in listOf("holderName", "counterparty", "branch", "account", "phone", "reference", "other")) {
            val foldedSurface = fold(surface)
            val length = scalarValues(foldedSurface).size
            for (start in kmpOccurrences(foldedSample, foldedSurface).ints("positions")) {
                if (retainedSpans.any { it.start < start + length && it.end > start }) reject("copied-value")
            }
        }
        val tokens = tokenize(surface).map { it.text }
        val folded = tokens.map(::fold)
        for (anchor in anchorTokens.indices) {
            for (start in 0..(anchorTokens[anchor].size - tokens.size)) {
                if (
                    tokens.withIndex().all { (offset, token) ->
                        token == anchorTokens[anchor][start + offset]
                    } ||
                        folded.withIndex().all { (offset, token) ->
                            token == foldedAnchors[anchor][start + offset]
                        } ||
                        folded.withIndex().all { (offset, token) ->
                            token == trimmedAnchors[anchor][start + offset]
                        }
                )
                    reject("copied-value")
            }
        }
    }
}

fun unknownShape(input: ByteArray, proof: JsonObject? = null): String =
    unknownShape(normalize(input), proof)

fun unknownShape(input: String, proof: JsonObject? = null): String {
    val text = normalize(input)
    val tokens = tokenize(text)
    val literalIndices = mutableSetOf<Int>()
    val releasedLiterals = mutableSetOf<String>()
    if (proof != null) {
        if (proof["activated"] != JsonPrimitive(true) || proof["released"] != JsonPrimitive(true))
            reject("shape-proof")
        val anchors = proof.strings("anchors")
        admit(anchors, readNegativeCorpus(proof))
        val match = scan(anchors, text, proof.obj("typing"))
        val captures = match.strings("captures")
        var cursor = 0
        for (anchorIndex in anchors.indices) {
            val anchor = anchors[anchorIndex]
            val end = cursor + scalarValues(anchor).size
            for (index in tokens.indices) {
                if (tokens[index].start >= cursor && tokens[index].end <= end)
                    literalIndices.add(index)
            }
            for (token in tokenize(anchor)) releasedLiterals.add(token.text)
            cursor =
                end +
                    if (anchorIndex < captures.size) scalarValues(captures[anchorIndex]).size else 0
        }
    }
    return tokens
        .mapIndexed { index, token ->
            if (hasNumber(token.text)) "{NUM}"
            else if (token.text in listOf("{NUM}", "{CAPS}", "{WORD}")) "{WORD}"
            else if (
                index in literalIndices &&
                    (fold(token.text) in PUBLIC_WORDS || token.text in releasedLiterals)
            )
                token.text
            else {
                val cased =
                    scalarValues(token.text).map(::category).filter {
                        it in listOf("Lu", "Ll", "Lt")
                    }
                if (cased.isNotEmpty() && cased.all { it == "Lu" }) "{CAPS}" else "{WORD}"
            }
        }
        .joinToString(" ")
}
