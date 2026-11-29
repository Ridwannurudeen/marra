package xyz.marra.b2

import com.google.firebase.ai.GenerativeModel
import io.ktor.client.HttpClient
import io.ktor.client.plugins.HttpSend
import io.ktor.client.plugins.isSaved
import io.ktor.client.plugins.plugin
import io.ktor.client.statement.bodyAsChannel
import io.ktor.http.HttpMethod
import io.ktor.http.URLProtocol
import io.ktor.http.encodedPath
import io.ktor.http.content.TextContent
import io.ktor.utils.io.readRemaining
import kotlinx.io.readByteArray
import kotlinx.serialization.json.JsonObject

/** Observes only the hybrid model created by the release test. */
internal class NativeB2Transport(private val resource: String, private val schema: JsonObject, private val foreground: () -> Boolean) {
    class Observation(val shape: String) {
        var sends = 0
        var request: ByteArray? = null
        var status: Int? = null
        var responseBytes: Int? = null
        var responseDigest: String? = null
        var response: JsonObject? = null
        var failure: String? = null
    }

    @Volatile var active: Observation? = null

    fun attach(model: GenerativeModel) {
        fun field(instance: Any, owner: String, name: String): Any {
            require(instance.javaClass.name == owner)
            return requireNotNull(instance.javaClass.getDeclaredField(name).apply { isAccessible = true }.get(instance))
        }
        val hybrid = field(model, "com.google.firebase.ai.GenerativeModel", "actualModel")
        val cloud = field(hybrid, "com.google.firebase.ai.generativemodel.FallbackGenerativeModelProvider", "fallbackModel")
        val controller = field(cloud, "com.google.firebase.ai.generativemodel.CloudGenerativeModelProvider", "controller")
        val client = field(controller, "com.google.firebase.ai.common.APIController", "client") as HttpClient
        observe(client)
    }

    fun observe(client: HttpClient) {
        client.plugin(HttpSend).intercept { request ->
            val current = requireNotNull(active)
            current.sends++
            current.failure = "request-refused"
            val url = request.url.build()
            require(current.sends == 1 && request.method == HttpMethod.Post && url.protocol == URLProtocol.HTTPS &&
                url.host == "firebasevertexai.googleapis.com" && url.port == 443 && url.encodedPath == "/v1beta/$resource:generateContent" &&
                url.parameters.isEmpty() && !url.trailingQuery && url.fragment.isEmpty() && url.user == null && url.password == null)
            val entity = request.body as? TextContent ?: error("native-b2-request-type")
            require(entity.contentLength <= B2Bodies.MAX_REQUEST)
            val bytes = entity.bytes().copyOf()
            B2Bodies.request(bytes, resource, current.shape, schema)
            if (!foreground()) throw B2ForegroundLost()
            current.request = bytes
            current.failure = "transport-failed"
            val call = execute(request)
            if (active !== current || !foreground()) throw B2ForegroundLost()
            current.status = call.response.status.value
            if (current.status == 200 && call.response.isSaved) {
                current.failure = "response-refused"
                val copy = call.response.bodyAsChannel().readRemaining(B2Bodies.MAX_RESPONSE.toLong() + 1).readByteArray()
                val reply = B2Bodies.response(copy, current.shape, schema)
                current.responseBytes = copy.size
                current.responseDigest = b2Hash(copy)
                current.response = reply
                current.failure = null
            } else current.failure = if (current.status == 200) "response-unsaved" else "http-error"
            call
        }
    }
}
