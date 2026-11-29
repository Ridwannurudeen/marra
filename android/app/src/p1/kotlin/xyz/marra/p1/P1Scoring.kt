package xyz.marra.p1

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

data class P1SlotDetail(val truth: String, val got: String?, val ok: Boolean)
data class P1SlotScore(
    val correct: Int,
    val total: Int,
    val accuracy: Double?,
    val extras: Map<String, String>,
    val detail: Map<String, P1SlotDetail>,
)

object P1Scoring {
    private val slots = listOf("amount", "currency", "direction", "counterparty", "balance",
        "available_balance", "fee", "date", "time", "reference", "account", "holder_name", "phone", "branch", "other")
    private val numeric = setOf("amount", "balance", "available_balance", "fee")
    private val aliases = mapOf("availableBalance" to "available_balance", "holderName" to "holder_name")

    // ECMAScript String.trim / \s, as used by the frozen P0b scorer.
    private fun space(char: Char): Boolean = char in '\u0009'..'\u000d' || char == '\u0020' ||
        char == '\u00a0' || char == '\u1680' || char in '\u2000'..'\u200a' ||
        char == '\u2028' || char == '\u2029' || char == '\u202f' || char == '\u205f' ||
        char == '\u3000' || char == '\ufeff'

    private fun trimmed(value: String?): String? = value?.trim(::space)?.takeIf { it.isNotEmpty() }

    fun copiedSlots(copied: JsonObject): Map<String, String?> {
        val fields = copied.getValue("fields") as JsonObject
        return fields.entries.associate { (slot, value) ->
            aliases.getOrDefault(slot, slot) to when (value) {
                JsonNull -> null
                is JsonPrimitive -> value.content
                is JsonArray -> value.joinToString(",") { (it as JsonPrimitive).content }
                else -> error("Unexpected copied field $slot")
            }
        }
    }

    fun scoreSlots(truth: Map<String, String?>, extraction: Map<String, String?>?): P1SlotScore {
        val detail = slots.mapNotNull { slot ->
            val expected = trimmed(truth[slot]) ?: return@mapNotNull null
            val got = trimmed(extraction?.get(slot))
            val ok = got != null && if (slot in numeric) {
                val actual = parseAmount(got)
                actual != null && actual == parseAmount(expected)
            } else got == expected
            slot to P1SlotDetail(expected, got, ok)
        }.toMap()
        val correct = detail.values.count { it.ok }
        val extras = extraction.orEmpty().filter { (slot, value) -> trimmed(value) != null && trimmed(truth[slot]) == null }
            .mapValues { it.value!! }
        return P1SlotScore(correct, detail.size, if (detail.isEmpty()) null else 100.0 * correct / detail.size, extras, detail)
    }

    private fun parseAmount(value: String): Double? {
        val normalized = StringBuilder()
        value.codePoints().forEach { code ->
            when {
                code == 0x066b -> normalized.append('.')
                code == 0x066c -> normalized.append(',')
                Character.getType(code) == Character.DECIMAL_DIGIT_NUMBER.toInt() -> normalized.append(Character.digit(code, 10))
                code == '.'.code || code == ','.code -> normalized.appendCodePoint(code)
                code <= Char.MAX_VALUE.code && space(code.toChar()) -> Unit
            }
        }
        var text = normalized.toString()
        if (text.isEmpty()) return null
        val dot = text.lastIndexOf('.')
        val comma = text.lastIndexOf(',')
        if (dot >= 0 && comma >= 0) {
            text = if (dot > comma) text.replace(",", "") else text.replace(".", "").replaceFirst(',', '.')
        } else if (comma >= 0) {
            text = if (Regex(",\\d{2}$").containsMatchIn(text) && text.count { it == ',' } == 1)
                text.replaceFirst(',', '.') else text.replace(",", "")
        }
        // Number("") is zero after a grouping-only comma was removed.
        return (if (text.isEmpty()) 0.0 else text.toDoubleOrNull())?.takeIf { it.isFinite() }
    }
}
