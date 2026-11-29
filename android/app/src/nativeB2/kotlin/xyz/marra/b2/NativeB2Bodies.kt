package xyz.marra.b2

import java.security.MessageDigest
import kotlinx.serialization.json.*
import marra.PUBLIC_WORDS
import marra.array
import marra.bool
import marra.fold
import marra.normalize
import marra.obj
import marra.planUnknownRequest
import marra.tokenize

internal fun b2Hash(bytes: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

internal object B2Bodies {
    const val MAX_REQUEST = 48 * 1024
    const val MAX_RESPONSE = 64 * 1024
    val modelVersion = Regex("[A-Za-z0-9._-]{1,128}")
    private val markers = Regex("\\{(?:WORD|CAPS|NUM)}(?: \\{(?:WORD|CAPS|NUM)})*")

    private fun shape(text: String): String {
        val planned = planUnknownRequest(text, true)
        require(planned["calls"] == JsonPrimitive(1) && !planned.bool("trusted"))
        return planned.array("payload").map { it.jsonPrimitive.int.toByte() }.toByteArray().decodeToString(throwOnInvalidSequence = true)
    }

    fun plantedShape(text: String, expected: String): String {
        require(expected.length <= 4096 && markers.matches(expected) && shape(text) == expected)
        val tokens = tokenize(normalize(text)).map { it.text }.toMutableList()
        val types = expected.split(' ')
        val names = types.indices.filter { types[it] != "{NUM}" }
        val numbers = types.indices.filter { types[it] == "{NUM}" }
        require(tokens.size == types.size && names.size >= 2 && numbers.size >= 2)
        val publicName = if (types[names[0]] == "{CAPS}") "CREDIT" else "Credit"
        val privateName = if (types[names[1]] == "{CAPS}") "ZORAVINE" else "Zoravine"
        require(fold(publicName) in PUBLIC_WORDS && fold(privateName) !in PUBLIC_WORDS)
        tokens[names[0]] = publicName
        tokens[names[1]] = privateName
        tokens[numbers[0]] = "891732048"
        tokens[numbers[1]] = "+12025550174"
        val planted = shape(tokens.joinToString(" "))
        require(planted == expected && listOf(publicName, privateName, "891732048", "12025550174").none { planted.contains(it, ignoreCase = true) })
        return planted
    }

    fun request(bytes: ByteArray, model: String, shape: String, schema: JsonObject) {
        require(bytes.size in 1..MAX_REQUEST && shape.length <= 4096 && markers.matches(shape))
        val wire = bytes.decodeToString(throwOnInvalidSequence = true)
        val parsed = Json.parseToJsonElement(wire)
        val expected = obj("model" to model, "contents" to listOf(obj("role" to "user", "parts" to listOf(obj("text" to shape, "thought" to false)))),
            "generationConfig" to obj("temperature" to 0.0, "topK" to 1, "maxOutputTokens" to 2048,
                "responseMimeType" to "application/json", "responseJsonSchema" to schema), "tools" to emptyList<String>())
        require(parsed == expected && wire == parsed.toString()) // Preserve duplicate-key detection in the SDK's compact JSON.
    }

    fun response(bytes: ByteArray, shape: String, schema: JsonObject): JsonObject {
        require(bytes.size in 1..MAX_RESPONSE)
        val reply = Json.parseToJsonElement(bytes.decodeToString(throwOnInvalidSequence = true)).jsonObject
        val version = (reply["modelVersion"] as? JsonPrimitive)?.takeIf { it.isString }?.content
        require(version != null && modelVersion.matches(version))
        val candidate = (reply["candidates"] as? JsonArray)?.singleOrNull() as? JsonObject
        require(candidate != null && candidate["finishReason"] == JsonPrimitive("STOP") &&
            (reply["promptFeedback"] as? JsonObject)?.get("blockReason") == null)
        val content = candidate["content"] as? JsonObject
        require(content != null && content["role"] == JsonPrimitive("model"))
        val parts = content["parts"] as? JsonArray
        require(parts != null && parts.size in 1..32)
        val answer = parts.map { it.jsonObject }.filter { it["thought"] != JsonPrimitive(true) }.joinToString(" ") {
            val value = it["text"] as? JsonPrimitive
            require(value != null && value.isString)
            value.content
        }
        val decision = Json.parseToJsonElement(answer).jsonObject
        val props = schema.getValue("properties").jsonObject
        require(decision.keys == props.keys)
        for (key in listOf("kind", "moneyProfile")) {
            require(decision[key] in props.getValue(key).jsonObject.getValue("enum").jsonArray)
        }
        for (key in listOf("slots", "phraseIds")) {
            val values = decision[key] as? JsonArray
            val allowed = props.getValue(key).jsonObject.getValue("items").jsonObject.getValue("enum").jsonArray
            require(values != null && values.all { it in allowed } &&
                (if (key == "slots") values.size == shape.split(' ').size else values.size in 1..6))
        }
        return obj("decision" to decision, "modelVersion" to version)
    }
}
