package marra

import kotlinx.serialization.json.*

data class Token(val text: String, val start: Int, val end: Int)

private object UnicodeData {
    private val data =
        Json.parseToJsonElement(
                requireNotNull(javaClass.getResourceAsStream("/marra/unicode-15.1.0.json"))
                    .bufferedReader(Charsets.UTF_8)
                    .use { it.readText() }
            )
            .jsonObject
    val categories = data.getValue("categories").jsonArray.map { it.jsonPrimitive.content }

    fun ranges(name: String) =
        data.getValue(name).jsonArray.map { it.jsonPrimitive.int }.toIntArray()

    fun mappings(name: String) =
        data
            .getValue(name)
            .jsonObject
            .mapKeys { it.key.toInt() }
            .mapValues { (_, value) -> value.jsonArray.map { it.jsonPrimitive.int } }

    val categoryRanges = ranges("categoryRanges")
    val combiningRanges = ranges("combiningRanges")
    val decimalRanges = ranges("decimalRanges")
    val whiteSpaceRanges = ranges("whiteSpaceRanges")
    val bidiControlRanges = ranges("bidiControlRanges")
    val noncharacterRanges = ranges("noncharacterRanges")
    val decomposition = mappings("canonicalDecomposition")
    val folding = mappings("caseFolding")
    val composition =
        data
            .getValue("composition")
            .jsonObject
            .mapKeys { it.key.toLong() }
            .mapValues { it.value.jsonPrimitive.int }
}

fun scalarValues(text: String, stage: String = "decode"): List<Int> {
    val result = mutableListOf<Int>()
    var index = 0
    while (index < text.length) {
        val first = text[index++].code
        if (first in 0xd800..0xdbff) {
            if (index == text.length || text[index].code !in 0xdc00..0xdfff) reject(stage)
            result.add(0x10000 + ((first - 0xd800) shl 10) + text[index++].code - 0xdc00)
        } else {
            if (first in 0xdc00..0xdfff) reject(stage)
            result.add(first)
        }
    }
    return result
}

fun fromScalars(points: Iterable<Int>): String = buildString {
    for (cp in points) appendCodePoint(cp)
}

private fun rangeValue(cp: Int, ranges: IntArray): Int? {
    var low = 0
    var high = ranges.size / 3 - 1
    while (low <= high) {
        val middle = (low + high) / 2
        val offset = middle * 3
        if (cp < ranges[offset]) high = middle - 1
        else if (cp > ranges[offset + 1]) low = middle + 1 else return ranges[offset + 2]
    }
    return null
}

private fun inRanges(cp: Int, ranges: IntArray): Boolean {
    for (i in ranges.indices step 2) {
        if (cp < ranges[i]) return false
        if (cp <= ranges[i + 1]) return true
    }
    return false
}

fun category(cp: Int): String =
    rangeValue(cp, UnicodeData.categoryRanges)?.let { UnicodeData.categories[it] } ?: "Cn"

fun decimal(cp: Int): Int? = rangeValue(cp, UnicodeData.decimalRanges)?.let { cp - it }

fun hasNumber(text: String): Boolean =
    scalarValues(text).any { category(it) in listOf("Nd", "Nl", "No") }

private fun checkCharacters(points: List<Int>, stage: String) {
    for (cp in points) {
        val kind = category(cp)
        if (
            cp == 0xfeff ||
                cp == 0x1e ||
                cp == 0x1f ||
                kind == "Cn" ||
                inRanges(cp, UnicodeData.noncharacterRanges) ||
                inRanges(cp, UnicodeData.bidiControlRanges) ||
                (kind == "Cc" && !inRanges(cp, UnicodeData.whiteSpaceRanges))
        )
            reject(stage)
    }
}

fun assertCharacters(text: String) = checkCharacters(scalarValues(text), "forbidden-character")

fun utf8(text: String): ByteArray {
    scalarValues(text)
    return text.toByteArray(Charsets.UTF_8)
}

fun decode(input: ByteArray): String {
    val output = mutableListOf<Int>()
    var i = 0
    while (i < input.size) {
        val first = input[i++].toInt() and 255
        val count: Int
        var cp: Int
        when (first) {
            in 0..0x7f -> {
                count = 1
                cp = first
            }
            in 0xc2..0xdf -> {
                count = 2
                cp = first and 31
            }
            in 0xe0..0xef -> {
                count = 3
                cp = first and 15
            }
            in 0xf0..0xf4 -> {
                count = 4
                cp = first and 7
            }
            else -> reject("decode")
        }
        for (j in 1 until count) {
            if (i >= input.size || (input[i].toInt() and 255) !in 0x80..0xbf) reject("decode")
            cp = (cp shl 6) or (input[i++].toInt() and 63)
        }
        if (
            (count == 2 && cp < 0x80) ||
                (count == 3 && cp < 0x800) ||
                (count == 4 && cp < 0x10000) ||
                cp > 0x10ffff ||
                cp in 0xd800..0xdfff
        )
            reject("decode")
        output.add(cp)
    }
    return fromScalars(output)
}

private fun decompose(cp: Int, result: MutableList<Int>) {
    val syllable = cp - 0xac00
    if (syllable in 0 until 11172) {
        result.add(0x1100 + syllable / 588)
        result.add(0x1161 + (syllable % 588) / 28)
        if (syllable % 28 != 0) result.add(0x11a7 + syllable % 28)
        return
    }
    val mapping = UnicodeData.decomposition[cp]
    if (mapping == null) result.add(cp) else mapping.forEach { decompose(it, result) }
}

private fun compose(first: Int, second: Int): Int? {
    val leading = first - 0x1100
    val vowel = second - 0x1161
    if (leading in 0 until 19 && vowel in 0 until 21) return 0xac00 + (leading * 21 + vowel) * 28
    val syllable = first - 0xac00
    val trailing = second - 0x11a7
    if (syllable in 0 until 11172 && syllable % 28 == 0 && trailing in 1 until 28)
        return first + trailing
    return UnicodeData.composition[first.toLong() * 0x110000 + second]
}

fun nfc(text: String): String {
    val decomposed = mutableListOf<Int>()
    scalarValues(text).forEach { decompose(it, decomposed) }
    val classes =
        decomposed.map { rangeValue(it, UnicodeData.combiningRanges) ?: 0 }.toMutableList()
    for (i in 1 until decomposed.size) {
        var cursor = i
        while (cursor > 0 && classes[cursor] != 0 && classes[cursor - 1] > classes[cursor]) {
            val cp = decomposed[cursor - 1]
            decomposed[cursor - 1] = decomposed[cursor]
            decomposed[cursor] = cp
            val cls = classes[cursor - 1]
            classes[cursor - 1] = classes[cursor]
            classes[cursor] = cls
            cursor--
        }
    }
    val output = mutableListOf<Int>()
    var starter = -1
    var previousClass = 0
    for (i in decomposed.indices) {
        val cp = decomposed[i]
        val currentClass = classes[i]
        val composite =
            if (starter >= 0 && (previousClass == 0 || previousClass < currentClass))
                compose(output[starter], cp)
            else null
        if (composite != null) output[starter] = composite
        else {
            if (currentClass == 0) starter = output.size
            output.add(cp)
            previousClass = currentClass
        }
    }
    return fromScalars(output)
}

fun fold(text: String): String =
    nfc(fromScalars(scalarValues(text).flatMap { UnicodeData.folding[it] ?: listOf(it) }))

private fun collapseSpaces(text: String): String {
    val output = StringBuilder()
    var pending = false
    for (cp in scalarValues(text)) {
        if (inRanges(cp, UnicodeData.whiteSpaceRanges)) pending = output.isNotEmpty()
        else {
            if (pending) output.append(' ')
            output.appendCodePoint(cp)
            pending = false
        }
    }
    return output.toString()
}

fun checkLimit(target: String, text: String): JsonObject {
    val (limit, stage) =
        when (target) {
            "raw-bytes" -> 16384 to "raw-limit"
            "raw-scalars" -> 4096 to "raw-limit"
            "normalized-bytes" -> 16384 to "normalized-limit"
            "normalized-scalars" -> 4096 to "normalized-limit"
            "tokens" -> 256 to "token-limit"
            "anchor-bytes" -> 512 to "anchor-limit"
            "capture-scalars" -> 512 to "capture"
            "capture-bytes" -> 2048 to "capture"
            else -> error("Unknown limit: $target")
        }
    val actual =
        if (target == "tokens") text.split(' ').count { it.isNotEmpty() }
        else if (target.endsWith("bytes")) utf8(text).size else scalarValues(text).size
    val ok = actual <= limit && (!target.startsWith("capture") || actual > 0)
    return if (ok) obj("ok" to true, "actual" to actual, "limit" to limit)
    else obj("ok" to false, "actual" to actual, "limit" to limit, "stage" to stage)
}

fun normalize(input: ByteArray): String = normalize(decode(input))

fun normalize(input: String): String {
    val points = scalarValues(input)
    if (!checkLimit("raw-scalars", input).bool("ok") || !checkLimit("raw-bytes", input).bool("ok"))
        reject("raw-limit")
    checkCharacters(points, "forbidden-character")
    val result = collapseSpaces(nfc(input))
    if (
        result.isEmpty() ||
            !checkLimit("normalized-scalars", result).bool("ok") ||
            !checkLimit("normalized-bytes", result).bool("ok")
    )
        reject("normalized-limit")
    tokenize(result)
    return result
}

fun tokenize(normalized: String): List<Token> {
    val points = scalarValues(normalized)
    if (!checkLimit("tokens", normalized).bool("ok")) reject("token-limit")
    val output = mutableListOf<Token>()
    var start = 0
    for (end in 0..points.size) {
        if (end == points.size || points[end] == 32) {
            if (end > start) output.add(Token(fromScalars(points.subList(start, end)), start, end))
            start = end + 1
        }
    }
    return output
}

fun compareUtf8(a: String, b: String): Int {
    val left = utf8(a)
    val right = utf8(b)
    for (i in 0 until minOf(left.size, right.size)) {
        val difference = (left[i].toInt() and 255) - (right[i].toInt() and 255)
        if (difference != 0) return difference
    }
    return left.size - right.size
}

fun validateCapture(text: String) {
    val points = scalarValues(text, "capture")
    if (
        !checkLimit("capture-scalars", text).bool("ok") ||
            text.startsWith(' ') ||
            text.endsWith(' ')
    )
        reject("capture")
    checkCharacters(points, "capture")
    if (!checkLimit("capture-bytes", text).bool("ok") || collapseSpaces(nfc(text)) != text)
        reject("capture")
}
