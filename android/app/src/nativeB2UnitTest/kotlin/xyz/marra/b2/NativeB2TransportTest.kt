package xyz.marra.b2

import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import io.ktor.client.HttpClient
import io.ktor.client.engine.HttpClientEngineBase
import io.ktor.client.engine.HttpClientEngineConfig
import io.ktor.client.engine.callContext
import io.ktor.client.request.HttpRequestData
import io.ktor.client.request.HttpResponseData
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsBytes
import io.ktor.http.*
import io.ktor.http.content.TextContent
import io.ktor.util.date.GMTDate
import io.ktor.utils.io.ByteReadChannel
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.*
import marra.obj
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.ai.UnknownDecision
import xyz.marra.ai.firebaseAISchema

@OptIn(PublicPreviewAPI::class, io.ktor.utils.io.InternalAPI::class)
class NativeB2TransportTest {
    private val schema = checkNotNull(javaClass.classLoader!!.getResourceAsStream("unknown-schema.json")).bufferedReader().use {
        Json.parseToJsonElement(it.readText()).jsonObject
    }
    private val shape = "{WORD} {NUM}"
    private val resource = "projects/synthetic-project/models/gemini-3.5-flash-lite"

    @Suppress("UNCHECKED_CAST")
    private fun sdkEntity(): String {
        val config = generationConfig {
            temperature = 0f; topK = 1; maxOutputTokens = 2048
            responseMimeType = "application/json"; responseJsonSchema = UnknownDecision.firebaseAISchema()
        }
        fun internal(value: Any) = value.javaClass.getMethod("toInternal\$com_google_firebase_ai_logic_firebase_ai").invoke(value)
        val type = Class.forName("com.google.firebase.ai.common.GenerateContentRequest")
        val value = type.declaredConstructors.single { it.parameterCount == 7 }
            .newInstance(resource, listOf(internal(content { text(shape) })), null, internal(config), emptyList<Any>(), null, null)
        val companion = type.getField("Companion").get(null)
        val serializer = companion.javaClass.getMethod("serializer").invoke(companion) as KSerializer<Any>
        val format = Class.forName("com.google.firebase.ai.common.APIControllerKt").getMethod("getJSON").invoke(null) as Json
        return format.encodeToString(serializer, value)
    }

    @Test fun actualSdkSerializerAndKtorSendPreserveBothBodiesAndRefuseAnUnexpectedRequestBeforeTheEngine() = runBlocking {
        val text = sdkEntity()
        B2Bodies.request(text.toByteArray(), resource, shape, schema)
        val answer = obj("kind" to "debit", "moneyProfile" to "NONE", "slots" to listOf("none","none"), "phraseIds" to listOf("private-message"))
        val payload = obj("modelVersion" to "synthetic", "candidates" to listOf(obj("finishReason" to "STOP",
            "content" to obj("role" to "model", "parts" to listOf(obj("text" to answer.toString())))))).toString().toByteArray()
        var dispatches = 0
        val engine = object : HttpClientEngineBase("b2-in-memory") {
            override val config = HttpClientEngineConfig()
            override suspend fun execute(data: HttpRequestData): HttpResponseData {
                dispatches++
                assertArrayEquals(text.toByteArray(), (data.body as TextContent).bytes())
                return HttpResponseData(HttpStatusCode.OK, GMTDate(), headersOf(HttpHeaders.ContentType, "application/json"),
                    HttpProtocolVersion.HTTP_1_1, ByteReadChannel(payload), callContext())
            }
        }
        try {
            HttpClient(engine).use { client ->
                val observer = NativeB2Transport(resource, schema) { true }
                observer.observe(client)
                val first = NativeB2Transport.Observation(shape).also { observer.active = it }
                val url = "https://firebasevertexai.googleapis.com/v1beta/$resource:generateContent"
                val reply = client.post(url) { setBody(TextContent(text, ContentType.Application.Json)) }
                assertArrayEquals(payload, reply.bodyAsBytes())
                assertArrayEquals(payload, reply.bodyAsBytes())
                assertArrayEquals(text.toByteArray(), first.request)
                assertEquals(answer, first.response?.get("decision"))
                assertEquals(b2Hash(payload), first.responseDigest)
                val refused = NativeB2Transport.Observation(shape).also { observer.active = it }
                assertTrue(runCatching { client.post(url) { setBody(TextContent(text.replace(shape, "SyntheticName"), ContentType.Application.Json)) } }.isFailure)
                assertEquals("request-refused", refused.failure)
                assertNull(refused.request)
                assertEquals(1, dispatches)
            }
        } finally { engine.close() }
    }
}
