package xyz.marra.ai

import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.JsonObject
import marra.EngineError
import marra.allowedDecisions
import marra.assertKindEvidence
import marra.composeReading
import marra.explainPrompt
import marra.obj
import marra.parseCanonical
import marra.readingDigest
import marra.str
import marra.validateReading
import xyz.marra.protocol.modelContext

data class ReadingInput(val skeleton: String, val typing: JsonObject, val modelManifest: JsonObject)

data class ReadingResult(
    val reading: JsonObject,
    val digest: String,
    val origin: InferenceOrigin,
    val modelVersion: String,
    val prompt: String,
    val decidedBy: String,
)

class ReadingError(val reason: Reason, cause: Throwable? = null) : RuntimeException(when (reason) {
    Reason.INPUT -> "Stopped: the public skeleton or locked typing plan is invalid."
    Reason.MANIFEST -> "Stopped: the on-device model is disabled or has no verified reading gate."
    Reason.MODEL -> "Stopped: the reported on-device model does not match the enabled model manifest."
    Reason.SOURCE -> "Stopped: the reading response was not generated on this phone."
    Reason.RESPONSE -> "Stopped: the reading decision failed validation or public kind evidence."
    Reason.DIGEST_MISMATCH -> "Stopped: two fresh reading sessions produced different digests. Nothing is ready to publish."
    Reason.UNAVAILABLE -> "Stopped: the stable on-device model is unavailable."
    Reason.BACKGROUND -> "Stopped: keep Marra in the foreground while generating a reading."
    Reason.TIMEOUT -> "Stopped: on-device reading generation timed out."
    Reason.INFERENCE -> "Stopped: on-device reading generation failed."
}, cause) {
    enum class Reason { INPUT, MANIFEST, MODEL, SOURCE, RESPONSE, DIGEST_MISMATCH, UNAVAILABLE, BACKGROUND, TIMEOUT, INFERENCE }
}

class ReadingService(private val nano: NanoTeacher) {
    companion object { const val MODEL_KEY = "gemini-nano-stable-a" }

    suspend fun generate(input: ReadingInput): ReadingResult {
        val prompt = try {
            explainPrompt(input.skeleton, input.typing)
        } catch (error: IllegalArgumentException) {
            throw ReadingError(ReadingError.Reason.INPUT, error)
        }
        val allowed = allowedDecisions(input.typing)
        val schema = try {
            ReadingSchema.forDecisions(allowed)
        } catch (error: EngineError) {
            throw ReadingError(ReadingError.Reason.INPUT, error)
        }
        val model = try {
            modelContext(MODEL_KEY, input.modelManifest)
        } catch (error: IllegalArgumentException) {
            throw ReadingError(ReadingError.Reason.MANIFEST, error)
        }
        val context = obj("skeleton" to input.skeleton, "model" to model)
        var first: ReadingResult? = null
        repeat(2) {
            val response = try {
                nano.completeFresh(AiTask.READING, prompt, schema)
            } catch (error: CancellationException) {
                throw error
            } catch (error: TeacherError) {
                val reason = when (error.reason) {
                    TeacherError.Reason.SOURCE -> ReadingError.Reason.SOURCE
                    TeacherError.Reason.UNAVAILABLE -> ReadingError.Reason.UNAVAILABLE
                    TeacherError.Reason.BACKGROUND -> ReadingError.Reason.BACKGROUND
                    TeacherError.Reason.TIMEOUT -> ReadingError.Reason.TIMEOUT
                    TeacherError.Reason.RESPONSE -> ReadingError.Reason.RESPONSE
                    TeacherError.Reason.DOWNLOAD -> ReadingError.Reason.INFERENCE
                }
                throw ReadingError(reason, error)
            } catch (error: Exception) {
                throw ReadingError(ReadingError.Reason.INFERENCE, error)
            }
            if (response.origin != InferenceOrigin.ON_DEVICE) throw ReadingError(ReadingError.Reason.SOURCE)
            if (response.modelVersion != model.str("modelVersion")) throw ReadingError(ReadingError.Reason.MODEL)
            val reading: JsonObject
            val digest: String
            try {
                if (response.value !in allowed) throw EngineError("reading", "reading:allowed-decision")
                reading = composeReading(response.value, input.typing, context)
                validateReading(reading, input.typing, context)
                assertKindEvidence(parseCanonical(input.skeleton), reading.str("kind"), input.typing)
                digest = readingDigest(reading, input.typing, context)
            } catch (error: EngineError) {
                throw ReadingError(ReadingError.Reason.RESPONSE, error)
            }
            if (first == null) first = ReadingResult(reading, digest, response.origin, model.str("modelVersion"), prompt, schema.decidedBy)
            else if (first.digest != digest) throw ReadingError(ReadingError.Reason.DIGEST_MISMATCH)
        }
        return checkNotNull(first)
    }
}
