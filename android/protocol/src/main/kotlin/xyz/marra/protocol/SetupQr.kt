package xyz.marra.protocol

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.net.URI
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction
import java.util.Base64
import java.util.zip.GZIPInputStream
import java.util.zip.GZIPOutputStream
import kotlinx.serialization.json.*
import marra.*

object SetupQr {
    val languages = listOf("en", "ha", "sw", "hi", "fr")
    fun production(language: String, languages: List<String>, hashes: List<String>): JsonObject = validate(obj(
        "version" to "MARRA-SETUP-A", "namespace" to "production", "language" to language, "languages" to languages, "hashes" to hashes))
    fun practice(language: String, sessionId: String, bank: String = "Kite Practice Bank"): JsonObject {
        require(bank in PRACTICE_BANKS)
        val anchors = listOf("$bank debit ", " to ", " balance ", " end")
        return validate(obj("version" to "MARRA-SETUP-A", "namespace" to "practice", "language" to language, "sessionId" to sessionId,
            "hash" to skeletonHash(anchors), "anchors" to anchors, "canonical" to serialize(anchors)))
    }
    fun validate(value: JsonObject): JsonObject {
        require(value.str("version") == "MARRA-SETUP-A" && value.str("language") in languages)
        when (value.str("namespace")) {
            "production" -> {
                require(exactKeys(value, listOf("version", "namespace", "language", "languages", "hashes")))
                val selected = value.strings("languages")
                val hashes = value.strings("hashes")
                require(selected.size in 1..5 && "en" in selected && value.str("language") in selected && selected.all { it in languages } && selected.toSet().size == selected.size)
                require(hashes.size <= 100 && hashes.toSet().size == hashes.size && hashes.all(::isHash))
                return obj("version" to "MARRA-SETUP-A", "namespace" to "production", "language" to value["language"], "languages" to selected, "hashes" to hashes)
            }
            "practice" -> {
                require(exactKeys(value, listOf("version", "namespace", "language", "sessionId", "hash", "anchors", "canonical")))
                requireSession(value.str("sessionId"))
                val anchors = value.strings("anchors")
                require(PRACTICE_BANKS.any { anchors == listOf("$it debit ", " to ", " balance ", " end") })
                require(value.str("canonical") == serialize(anchors) && value.str("hash") == skeletonHash(anchors))
                return obj("version" to "MARRA-SETUP-A", "namespace" to "practice", "language" to value["language"], "sessionId" to value["sessionId"], "hash" to value["hash"], "anchors" to anchors, "canonical" to value["canonical"])
            }
            else -> error("Invalid namespace")
        }
    }
    fun encode(value: JsonObject): String {
        val bytes = utf8(validate(value).toString())
        val output = ByteArrayOutputStream()
        GZIPOutputStream(output).use { it.write(bytes) }
        val base64 = Base64.getUrlEncoder().withoutPadding().encodeToString(output.toByteArray())
        require(base64.length <= 2000) { "Setup too large" }
        return "MARRA1-$base64"
    }
    fun decode(text: String): JsonObject {
        val marker = if (text.startsWith("MARRA1-")) text else URI(text).rawFragment ?: error("Missing setup fragment")
        require(marker.length <= 2007 && Regex("MARRA1-[A-Za-z0-9_-]+").matches(marker)) { "Invalid setup encoding" }
        val compressed = Base64.getUrlDecoder().decode(marker.substring(7))
        val output = ByteArrayOutputStream()
        GZIPInputStream(ByteArrayInputStream(compressed)).use { input ->
            val buffer = ByteArray(4096)
            while (true) {
                val count = input.read(buffer)
                if (count == -1) break
                require(output.size() + count <= 131072) { "Setup expands beyond limit" }
                output.write(buffer, 0, count)
            }
        }
        val decoder = Charsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT)
        return validate(Json.parseToJsonElement(decoder.decode(ByteBuffer.wrap(output.toByteArray())).toString()).jsonObject)
    }
}
