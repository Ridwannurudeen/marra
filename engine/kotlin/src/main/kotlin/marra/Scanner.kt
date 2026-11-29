package marra

import kotlinx.serialization.json.*

private class ScanStats(val anchorScalars: Int, val messageScalars: Int) {
    var comparisons = 0
    var textVisits = 0

    fun json() =
        obj(
            "comparisons" to comparisons,
            "textVisits" to textVisits,
            "anchorScalars" to anchorScalars,
            "messageScalars" to messageScalars,
        )
}

private fun failureTable(pattern: List<Int>, stats: ScanStats? = null): List<Int> {
    val table = MutableList(pattern.size) { 0 }
    var j = 0
    for (i in 1 until pattern.size) {
        while (j > 0) {
            if (stats != null) stats.comparisons++
            if (pattern[i] == pattern[j]) break
            j = table[j - 1]
        }
        if (stats != null) stats.comparisons++
        if (pattern[i] == pattern[j]) j++
        table[i] = j
    }
    return table
}

class CompiledAnchors private constructor(source: List<String>) {
    val anchors: List<String> = java.util.Collections.unmodifiableList(source.toList())
    private val patterns = anchors.map { scalarValues(it) }
    private val tables = patterns.map { failureTable(it) }

    internal fun run(text: String, plan: JsonObject?, validateTypes: Boolean): JsonObject {
        if (plan != null) validateTyping(plan, anchors.size - 1)
        val message = text.codePoints().toArray().toList()
        val stats = ScanStats(patterns.sumOf { it.size }, message.size)
        val first = patterns[0]
        for (i in first.indices) {
            stats.comparisons++
            if (i >= message.size || first[i] != message[i]) reject("prefix")
        }
        var cursor = first.size
        val captures = mutableListOf<String>()
        for (blank in 0 until patterns.lastIndex) {
            val pattern = patterns[blank + 1]
            var position = message.size
            if (pattern.isNotEmpty()) {
                val table = tables[blank + 1]
                var found = false
                var j = 0
                var next = cursor
                while (next < message.size) {
                    stats.textVisits++
                    while (j > 0) {
                        stats.comparisons++
                        if (message[next] == pattern[j]) break
                        j = table[j - 1]
                    }
                    stats.comparisons++
                    if (message[next] == pattern[j]) j++
                    if (j == pattern.size) {
                        position = next - pattern.size + 1
                        j = table[j - 1]
                        found = true
                        next++
                        break
                    }
                    next++
                }
                if (!found) reject("missing-anchor")
                val capture = fromScalars(message.subList(cursor, position))
                validateCapture(capture)
                if (validateTypes) {
                    if (detectDiscriminators(capture).array("roles").isNotEmpty())
                        reject("discriminator")
                    if (plan != null)
                        extract(
                            captures + capture,
                            JsonObject(
                                plan + ("slots" to JsonArray(plan.array("slots").take(blank + 1)))
                            ),
                        )
                }
                while (next < message.size) {
                    stats.textVisits++
                    while (j > 0) {
                        stats.comparisons++
                        if (message[next] == pattern[j]) break
                        j = table[j - 1]
                    }
                    stats.comparisons++
                    if (message[next] == pattern[j]) j++
                    if (j == pattern.size) reject("ambiguity")
                    next++
                }
            } else {
                val capture = fromScalars(message.subList(cursor, position))
                validateCapture(capture)
                if (validateTypes && detectDiscriminators(capture).array("roles").isNotEmpty())
                    reject("discriminator")
                if (validateTypes && plan != null)
                    extract(
                        captures + capture,
                        JsonObject(
                            plan + ("slots" to JsonArray(plan.array("slots").take(blank + 1)))
                        ),
                    )
            }
            captures += fromScalars(message.subList(cursor, position))
            cursor = position + pattern.size
        }
        if (cursor != message.size) reject("suffix")
        return obj(
            "captures" to captures,
            "fields" to
                if (validateTypes) {
                    if (plan != null) extract(captures, plan, anchors) else emptyFields("none")
                } else null,
            "stats" to stats.json(),
        )
    }

    companion object {
        internal fun create(anchors: List<String>): CompiledAnchors {
            validateAnchors(anchors)
            return CompiledAnchors(anchors)
        }
    }
}

fun compileAnchors(anchors: List<String>): CompiledAnchors = CompiledAnchors.create(anchors)

fun scan(
    anchors: List<String>,
    input: String,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = scanNormalized(anchors, normalize(input), plan, validateTypes)

fun scan(
    anchors: List<String>,
    input: ByteArray,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = scanNormalized(anchors, normalize(input), plan, validateTypes)

fun scan(
    anchors: CompiledAnchors,
    input: String,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = scanNormalized(anchors, normalize(input), plan, validateTypes)

fun scan(
    anchors: CompiledAnchors,
    input: ByteArray,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = scanNormalized(anchors, normalize(input), plan, validateTypes)

fun scanNormalized(
    anchors: List<String>,
    text: String,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = compileAnchors(anchors).run(text, plan, validateTypes)

fun scanNormalized(
    anchors: CompiledAnchors,
    text: String,
    plan: JsonObject? = null,
    validateTypes: Boolean = true,
): JsonObject = anchors.run(text, plan, validateTypes)

fun kmpOccurrences(text: String, literal: String, start: Int = 0): JsonObject {
    val message = text.codePoints().toArray().toList()
    val pattern = literal.codePoints().toArray().toList()
    if (pattern.isEmpty() || start !in 0..message.size) reject("grammar")
    val stats = ScanStats(pattern.size, message.size)
    val table = failureTable(pattern, stats)
    val positions = mutableListOf<Int>()
    var j = 0
    for (i in start until message.size) {
        stats.textVisits++
        while (j > 0) {
            stats.comparisons++
            if (message[i] == pattern[j]) break
            j = table[j - 1]
        }
        stats.comparisons++
        if (message[i] == pattern[j]) j++
        if (j == pattern.size) {
            positions += i - pattern.size + 1
            j = table[j - 1]
        }
    }
    return obj("positions" to positions, "stats" to stats.json())
}
