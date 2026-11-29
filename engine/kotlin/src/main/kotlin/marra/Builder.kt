package marra

import kotlinx.serialization.json.*

fun auditLiterals(tokens: JsonArray, verifiedNames: List<String> = emptyList()): List<Int> {
    if (verifiedNames.isNotEmpty()) validateVerifiedNames(verifiedNames)
    val literals = tokens.map { it.jsonObject }
    val publicRunIds = mutableSetOf<Int>()
    val publicRuns = verifiedNames + DISCRIMINATORS.values.flatten().filter { ' ' in it }
    for (name in publicRuns.map { tokenize(fold(it)).map { token -> token.text } }) {
        for (start in 0..(literals.size - name.size)) {
            val first = literals[start].array("occurrences").map { it.jsonObject }
            if (first.isEmpty()) continue
            if (name.withIndex().all { (offset, word) ->
                val token = literals[start + offset]
                val occurrences = token.array("occurrences").map { it.jsonObject }
                fold(token.str("text")) == word && occurrences.size == first.size &&
                    first.all { occurrence -> occurrences.any { candidate ->
                        candidate.int("sampleIndex") == occurrence.int("sampleIndex") &&
                            candidate.int("tokenIndex") == occurrence.int("tokenIndex") + offset
                    } }
            }) {
                for (offset in name.indices) publicRunIds += literals[start + offset].int("id")
            }
        }
    }
    return literals.filter { token ->
        val text = token.str("text")
        if (hasNumber(text)) true
        else if (token.int("id") in publicRunIds) false
        else {
            val scalars = scalarValues(text)
            if (scalars.isNotEmpty() && scalars.all {
                val kind = category(it)
                kind.startsWith("P") || it == 0x7c
            }) false
            else {
                var start = 0
                var end = scalars.size
                while (start < end && category(scalars[start]).startsWith("P")) start++
                while (end > start && category(scalars[end - 1]).startsWith("P")) end--
                fold(fromScalars(scalars.subList(start, end))) !in PUBLIC_WORDS
            }
        }
    }.map { it.int("id") }.sorted()
}

fun partitionSamples(samples: JsonArray): JsonArray {
    data class Partition(
        val sender: String,
        val signature: List<String>,
        val samples: MutableList<String>,
    )
    val groups = linkedMapOf<Pair<String, List<String>>, Partition>()
    for (sample in samples) {
        val source = sample.jsonObject
        val text = normalize(source.str("text"))
        val signature = detectDiscriminators(text).strings("signature")
        val sender = source.str("sender")
        groups
            .getOrPut(sender to signature) { Partition(sender, signature, mutableListOf()) }
            .samples += text
    }
    val sorted =
        groups.values.sortedWith { left, right ->
            compareUtf8(left.sender, right.sender).takeIf { it != 0 }
                ?: compareUtf8(left.signature.joinToString(US), right.signature.joinToString(US))
        }
    return array(
        sorted.map {
            obj(
                "sender" to it.sender,
                "signature" to it.signature,
                "samples" to it.samples.distinct().sortedWith(::compareUtf8),
            )
        }
    )
}

fun lcsPairs(left: List<String>, right: List<String>): List<Pair<Int, Int>> {
    val lengths = Array(left.size + 1) { IntArray(right.size + 1) }
    for (i in left.indices.reversed()) for (j in right.indices.reversed()) {
        lengths[i][j] =
            if (left[i] == right[j]) lengths[i + 1][j + 1] + 1
            else maxOf(lengths[i + 1][j], lengths[i][j + 1])
    }
    val pairs = mutableListOf<Pair<Int, Int>>()
    var nextLeft = 0
    var nextRight = 0
    var remaining = lengths[0][0]
    while (remaining > 0) {
        var found = false
        for (i in nextLeft until left.size) {
            if (found) break
            for (j in nextRight until right.size) {
                if (left[i] == right[j] && lengths[i + 1][j + 1] == remaining - 1) {
                    pairs += i to j
                    nextLeft = i + 1
                    nextRight = j + 1
                    remaining--
                    found = true
                    break
                }
            }
        }
    }
    return pairs
}

private data class CommonToken(val text: String, val indices: List<Int>)

private data class Rebuilt(val anchors: List<String>, val captures: List<String>)

private fun reconstruct(tokens: List<Token>, mapped: List<Int>): Rebuilt {
    val retained = mapped.toSet()
    val anchors = mutableListOf("")
    val captures = mutableListOf<String>()
    for ((index, token) in tokens.withIndex()) {
        if (index in retained)
            anchors[anchors.lastIndex] += (if (index > 0) " " else "") + token.text
        else if (index == 0 || index - 1 in retained) {
            if (index > 0) anchors[anchors.lastIndex] += " "
            captures += token.text
            anchors += ""
        } else captures[captures.lastIndex] += " " + token.text
    }
    captures.forEach(::validateCapture)
    return Rebuilt(anchors, captures)
}

private fun reconstructSamples(tokens: List<List<Token>>, common: List<CommonToken>): JsonObject {
    val mappings = tokens.indices.map { sampleIndex -> common.map { it.indices[sampleIndex] } }
    for (gap in 0..common.size) {
        val presence =
            mappings.mapIndexed { sampleIndex, mapped ->
                val before = if (gap == 0) -1 else mapped[gap - 1]
                val after = if (gap == common.size) tokens[sampleIndex].size else mapped[gap]
                after - before > 1
            }
        if (presence.any { it != presence[0] }) reject("optional-gap")
    }
    val rebuilt = tokens.mapIndexed { index, sample -> reconstruct(sample, mappings[index]) }
    val anchors = rebuilt[0].anchors
    if (rebuilt.any { it.anchors != anchors }) reject("structure")
    return obj(
        "anchors" to anchors,
        "captures" to rebuilt.map { it.captures },
        "mappings" to mappings,
    )
}

fun buildStructure(input: List<String>, verifiedNames: List<String> = emptyList()): JsonObject {
    val samples = input.map(::normalize).distinct().sortedWith(::compareUtf8)
    if (samples.size !in 4..16) reject("sample-count")
    val tokens = samples.map(::tokenize)
    val discriminators = samples.map(::detectDiscriminators)
    if (samples.any(::isOtp)) reject("otp")
    if (
        discriminators.withIndex().any { (sampleIndex, found) ->
            found.ints("tokenIndices").any { hasNumber(tokens[sampleIndex][it].text) }
        }
    )
        reject("discriminator-number")
    if (discriminators.any { it["signature"] != discriminators[0]["signature"] })
        reject("partition")
    val projections =
        tokens.map { sample -> sample.withIndex().filter { !hasNumber(it.value.text) } }
    var common = projections[0].map { CommonToken(it.value.text, listOf(it.index)) }
    for (sampleIndex in 1 until projections.size) {
        val projection = projections[sampleIndex]
        common =
            lcsPairs(common.map { it.text }, projection.map { it.value.text }).map { (left, right)
                ->
                CommonToken(common[left].text, common[left].indices + projection[right].index)
            }
    }
    for (sampleIndex in samples.indices) {
        val mapped = common.map { it.indices[sampleIndex] }.toSet()
        if (discriminators[sampleIndex].ints("tokenIndices").any { it !in mapped })
            reject("discriminator-erased")
    }
    val literalTokens =
        common.mapIndexed { id, token ->
            obj(
                "id" to id,
                "text" to token.text,
                "occurrences" to
                    token.indices.mapIndexed { sampleIndex, tokenIndex ->
                        obj(
                            "sampleIndex" to sampleIndex,
                            "tokenIndex" to tokenIndex,
                            "start" to tokens[sampleIndex][tokenIndex].start,
                            "end" to tokens[sampleIndex][tokenIndex].end,
                        )
                    },
            )
        }
    reconstructSamples(tokens, common)
    val flagged = auditLiterals(array(literalTokens), verifiedNames).toSet()
    for (id in flagged) if (
        discriminators.withIndex().any { (sampleIndex, found) ->
            common[id].indices[sampleIndex] in found.ints("tokenIndices")
        }
    )
        reject("discriminator-flagged")
    val flaggedText = flagged.map { common[it].text }.toSet()
    val foldedFlaggedText = flaggedText.map(::fold).toSet()
    common = common.filterIndexed { id, _ -> id !in flagged }
    if (common.any { it.text in flaggedText || fold(it.text) in foldedFlaggedText })
        reject("audit")
    val structure = reconstructSamples(tokens, common)
    return JsonObject(
        obj("samples" to samples) + structure + ("literalTokens" to array(literalTokens))
    )
}
