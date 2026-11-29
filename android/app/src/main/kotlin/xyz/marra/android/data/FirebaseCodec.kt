package xyz.marra.android.data

import com.google.firebase.Timestamp
import com.google.firebase.firestore.Blob
import com.google.firebase.firestore.FieldValue
import kotlinx.serialization.json.*
import marra.*
import java.util.Base64
import xyz.marra.protocol.requireTimestamp

object FirebaseCodec {
    val requestTime: JsonObject = obj("\$requestTime" to true)
    fun encode(value: JsonElement): Any? = when (value) {
        JsonNull -> null
        is JsonObject -> when {
            value == requestTime -> FieldValue.serverTimestamp()
            value.keys == setOf("\$timestamp") -> {
                requireTimestamp(value)
                val timestamp = value.obj("\$timestamp")
                Timestamp(timestamp.long("seconds"), timestamp.int("nanoseconds"))
            }
            value.keys == setOf("\$bytes") -> Blob.fromBytes(Base64.getDecoder().decode(value.str("\$bytes")))
            else -> value.mapValues { encode(it.value) }
        }
        is JsonArray -> value.map(::encode)
        is JsonPrimitive -> when {
            value.isString -> value.content
            value.booleanOrNull != null -> value.boolean
            value.longOrNull != null -> value.long
            else -> value.double.also { require(it.isFinite()) }
        }
    }
    fun encodeDocument(value: JsonObject): Map<String, Any?> = value.mapValues { encode(it.value) }
    fun decode(value: Any?): JsonElement = when (value) {
        null -> JsonNull
        is Timestamp -> obj("\$timestamp" to obj("seconds" to value.seconds, "nanoseconds" to value.nanoseconds))
        is Blob -> obj("\$bytes" to Base64.getEncoder().encodeToString(value.toBytes()))
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value)
        is List<*> -> JsonArray(value.map(::decode))
        is Map<*, *> -> JsonObject(value.entries.associate { (key, item) -> require(key is String); key to decode(item) })
        else -> error("Unsupported Firestore value")
    }
}
