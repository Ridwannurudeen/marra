package marra

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import kotlinx.serialization.json.*

fun j(value: Any?): JsonElement =
    when (value) {
        null -> JsonNull
        is JsonElement -> value
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value)
        is Iterable<*> -> array(value)
        is Map<*, *> ->
            JsonObject(value.entries.associate { (key, item) -> key.toString() to j(item) })
        else -> error("Unsupported JSON value type: ${value.javaClass.name}")
    }

fun obj(vararg values: Pair<String, Any?>): JsonObject =
    JsonObject(values.associate { (key, value) -> key to j(value) })

fun array(values: Iterable<*>): JsonArray = JsonArray(values.map(::j))

fun JsonObject.stringOrNull(key: String): String? =
    (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.content

fun JsonObject.str(key: String): String = stringOrNull(key) ?: reject("input")

fun JsonObject.bool(key: String, default: Boolean = false): Boolean =
    if (key in listOf("otpSignal", "uncertainCode", "redacted", "pending"))
        this[key] != null && this[key] != JsonNull && this[key] != JsonPrimitive(false)
    else (this[key] as? JsonPrimitive)?.takeUnless { it.isString }?.booleanOrNull ?: default

fun JsonObject.int(key: String): Int =
    (this[key] as? JsonPrimitive)?.takeUnless { it.isString }?.intOrNull ?: reject("input")

fun JsonObject.long(key: String): Long =
    (this[key] as? JsonPrimitive)?.takeUnless { it.isString }?.longOrNull ?: reject("input")

fun JsonObject.array(key: String): JsonArray = this[key] as? JsonArray ?: reject("input")

fun JsonObject.obj(key: String): JsonObject = this[key] as? JsonObject ?: reject("input")

fun JsonObject.strings(key: String): List<String> =
    array(key).map {
        (it as? JsonPrimitive)?.takeIf { value -> value.isString }?.content ?: reject("input")
    }

fun JsonObject.ints(key: String): List<Int> =
    array(key).map {
        (it as? JsonPrimitive)?.takeUnless { value -> value.isString }?.intOrNull ?: reject("input")
    }

private fun quoteJson(text: String): String = buildString {
    append('"')
    var index = 0
    while (index < text.length) {
        val char = text[index++]
        when (char) {
            '"' -> append("\\\"")
            '\\' -> append("\\\\")
            '\b' -> append("\\b")
            '\u000c' -> append("\\f")
            '\n' -> append("\\n")
            '\r' -> append("\\r")
            '\t' -> append("\\t")
            else ->
                when {
                    char.code in 0xd800..0xdbff &&
                        index < text.length &&
                        text[index].code in 0xdc00..0xdfff -> {
                        append(char)
                        append(text[index++])
                    }
                    char.code < 0x20 || char.code in 0xd800..0xdfff -> {
                        append("\\u")
                        append(char.code.toString(16).padStart(4, '0'))
                    }
                    else -> append(char)
                }
        }
    }
    append('"')
}

private fun jsonNumber(text: String): String {
    // JSON.stringify uses binary64 numbers; monetary values stay decimal strings.
    val number = text.toDoubleOrNull() ?: reject("payload")
    if (!number.isFinite()) return "null"
    if (number == 0.0) return "0"
    val negative = number < 0
    val magnitude = if (negative) -number else number
    val exact = BigDecimal(magnitude)
    val shortest =
        (1..17)
            .asSequence()
            .map { exact.round(MathContext(it, RoundingMode.HALF_EVEN)) }
            .first { it.toDouble() == magnitude }
            .stripTrailingZeros()
    val digits = shortest.unscaledValue().toString()
    val n = digits.length - shortest.scale()
    val result =
        if (n in -5..21) shortest.toPlainString()
        else {
            val fraction = if (digits.length > 1) ".${digits.substring(1)}" else ""
            val exponent = n - 1
            "${digits[0]}${fraction}e${if (exponent >= 0) "+" else ""}$exponent"
        }
    return (if (negative) "-" else "") + result
}

internal fun compactJson(value: JsonElement): String =
    when (value) {
        is JsonObject -> {
            val (indices, rest) =
                value.keys.partition { key ->
                    val index = key.toLongOrNull()
                    index != null && index in 0..4294967294L && key == index.toString()
                }
            (indices.sortedBy { it.toLong() } + rest).joinToString(",", "{", "}") { key ->
                "${quoteJson(key)}:${compactJson(value.getValue(key))}"
            }
        }
        is JsonArray -> value.joinToString(",", "[", "]", transform = ::compactJson)
        is JsonPrimitive ->
            when {
                value.isString -> quoteJson(value.content)
                value == JsonNull || value.booleanOrNull != null -> value.content
                else -> jsonNumber(value.content)
            }
    }
