package marra

import kotlinx.serialization.json.*

const val US = "\u001F"
const val RS = "\u001E"
const val HEADER = "MARRA-A${US}UNICODE-FIFTEEN-ONE${US}LEXICON-A${RS}"
val NEGATIVE_CORPUS: List<String> =
    java.util.Collections.unmodifiableList(
        listOf(
            "Kite Bank offers a loan today",
            "Kite Bank advert: save more now",
            "Your account statement is ready",
            "Maintenance tonight; services resume tomorrow",
            "Happy birthday Ada",
            "Kite Bank debit offer to everyone balance your life end",
        )
    )

fun validateAnchors(anchors: List<String>) {
    if (anchors.size !in 2..16 || anchors.all { it.isEmpty() }) reject("grammar")
    var total = 0
    var longest = 0
    for ((i, anchor) in anchors.withIndex()) {
        if (!checkLimit("anchor-bytes", anchor).bool("ok")) reject("anchor-limit")
        if (anchor.isEmpty()) {
            if (i != 0 && i != anchors.lastIndex) reject("grammar")
            continue
        }
        assertCharacters(anchor)
        if (nfc(anchor) != anchor || anchor.contains("  ")) reject("grammar")
        val start = if (anchor.startsWith(" ")) 1 else 0
        val end = anchor.length - if (anchor.endsWith(" ")) 1 else 0
        val inner = anchor.substring(start, maxOf(start, end))
        if (inner.isEmpty() || normalize(inner) != inner) reject("grammar")
        if (i < anchors.lastIndex && !anchor.endsWith(" ")) reject("anchor-edge")
        if (i > 0 && !anchor.startsWith(" ")) reject("anchor-edge")
        if (hasNumber(anchor)) reject("number-literal")
        val count = scalarValues(anchor).count { it != 32 }
        total += count
        longest = maxOf(longest, count)
    }
    if (longest < 8 || total < 12) reject("anchor-minimum")
    if (utf8(HEADER + anchors.joinToString(US)).size > 4096) reject("canonical-limit")
}

fun serialize(anchors: List<String>): String {
    validateAnchors(anchors)
    return HEADER + anchors.joinToString(US)
}

fun parseCanonical(input: ByteArray): List<String> = parseCanonical(decode(input))

fun parseCanonical(input: String): List<String> {
    utf8(input)
    if (!input.startsWith(HEADER)) reject("grammar")
    val anchors = input.substring(HEADER.length).split(US)
    if (serialize(anchors) != input) reject("grammar")
    return anchors
}

fun admit(anchors: List<String>, corpus: List<String>? = NEGATIVE_CORPUS) {
    validateAnchors(anchors)
    if (corpus == null || !NEGATIVE_CORPUS.all { it in corpus }) reject("negative-corpus")
    for (message in corpus) {
        if (normalize(message) != message) reject("negative-corpus")
        val matched =
            try {
                scan(anchors, message, validateTypes = false)
                true
            } catch (_: EngineError) {
                false
            }
        if (matched) reject("negative-corpus")
    }
}

internal fun readNegativeCorpus(input: JsonObject): List<String>? {
    if (!input.containsKey("negativeCorpus")) return NEGATIVE_CORPUS
    val corpus = input["negativeCorpus"] as? JsonArray ?: return null
    if (corpus.any { it !is JsonPrimitive || !it.isString }) return null
    return corpus.map { it.jsonPrimitive.content }
}
