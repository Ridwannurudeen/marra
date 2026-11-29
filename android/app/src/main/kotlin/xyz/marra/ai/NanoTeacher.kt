package xyz.marra.ai

import com.google.mlkit.genai.common.GenAiException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonObject
import marra.bool
import marra.guardInference
import marra.obj
import marra.utf8

enum class ModelRelease { STABLE, PREVIEW }
enum class ModelAvailability { AVAILABLE, DOWNLOADABLE, DOWNLOADING, UNAVAILABLE }
enum class InferenceOrigin { ON_DEVICE, IN_CLOUD, UNKNOWN }
enum class AiMode { ONLY_ON_DEVICE, PREFER_ON_DEVICE }
enum class AiTask { CATEGORY, EXTRACTION, TYPING, UNKNOWN, READING }

data class AiResponse(val value: JsonObject, val origin: InferenceOrigin, val modelVersion: String?,
    val rawDecision: JsonObject? = null)

interface NanoSession {
    suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema? = null): AiResponse
    fun discard()
}

interface NanoSdk {
    suspend fun availability(release: ModelRelease): ModelAvailability
    suspend fun download(release: ModelRelease, progress: (Long) -> Unit)
    fun session(mode: AiMode, release: ModelRelease): NanoSession
}

class TeacherError(
    val reason: Reason,
    val stage: Stage? = null,
    cause: Throwable? = null,
    val slot: String? = null,
    val surface: String? = null,
    val validationCheck: String? = null,
    val readingResponse: AiResponse? = null,
) : RuntimeException(reason.name, cause) {
    enum class Reason { UNAVAILABLE, BACKGROUND, TIMEOUT, SOURCE, RESPONSE, DOWNLOAD }
    enum class Stage { OTP, SOURCE, CATEGORY, TYPING, EXTRACTION, VALIDATION, ENGINE }

    fun statusMessage(debug: Boolean): String {
        val detail = if (debug && stage != null) " (${stage.name}${validationCheck?.let { "/$it" } ?: ""})" else ""
        return "Stopped: ${reason.name}$detail. Review setup and try again."
    }
}

data class InferenceEvidence(
    val task: AiTask,
    val mode: AiMode,
    val release: ModelRelease,
    val origin: InferenceOrigin?,
    val modelVersion: String?,
    val promptBytes: Int,
    val outcome: String,
    val sdkCalls: Int,
    val retries: Int = 0,
)

class NanoTeacher(
    private val sdk: NanoSdk,
    private val foreground: () -> Boolean,
    private val evidence: (InferenceEvidence) -> Unit = {},
) {
    suspend fun availability(release: ModelRelease = ModelRelease.STABLE): ModelAvailability {
        if (!foreground()) return ModelAvailability.UNAVAILABLE
        return withTimeout(60_000) { sdk.availability(release) }
    }

    suspend fun download(release: ModelRelease, progress: (Long) -> Unit) {
        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
        sdk.download(release, progress)
    }

    suspend fun complete(
        task: AiTask,
        prompt: String,
        release: ModelRelease = ModelRelease.STABLE,
        readingSchema: ReadingSchema? = null,
    ): AiResponse {
        require(task != AiTask.UNKNOWN)
        require(task != AiTask.READING || release == ModelRelease.STABLE)
        require((task == AiTask.READING) == (readingSchema != null))
        val lastAttempt = if (task == AiTask.READING) 0 else 1
        var generationCalls = 0
        for (attempt in 0..lastAttempt) {
            var session: NanoSession? = null
            var result: AiResponse? = null
            var sdkFailure: GenAiException? = null
            val callsBefore = generationCalls
            fun record(outcome: String, response: AiResponse? = null) {
                val calls = generationCalls - callsBefore
                evidence(InferenceEvidence(task, AiMode.ONLY_ON_DEVICE, release, response?.origin, response?.modelVersion,
                    utf8(prompt).size, outcome, calls, retries = if (callsBefore > 0) calls else 0))
            }
            try {
                val accepted = try {
                    withTimeout(60_000) {
                        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
                        val status = sdk.availability(release)
                        currentCoroutineContext().ensureActive()
                        val guard = guardInference(obj(
                            "job" to "teach", "platform" to "android",
                            "availability" to if (status == ModelAvailability.AVAILABLE) "available" else "unavailable",
                        ))
                        if (!guard.bool("acceptsInput")) throw TeacherError(TeacherError.Reason.UNAVAILABLE)
                        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
                        val current = sdk.session(AiMode.ONLY_ON_DEVICE, release)
                        session = current
                        currentCoroutineContext().ensureActive()
                        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
                        val response = try {
                            generationCalls++
                            current.generate(task, prompt, readingSchema)
                        } catch (error: Exception) {
                            result = (error as? TeacherError)?.readingResponse
                            currentCoroutineContext().ensureActive()
                            sdkFailure = generateSequence(error as Throwable) { it.cause }
                                .firstOrNull { it is GenAiException || it is TeacherError || it is CancellationException } as? GenAiException
                            throw error
                        }
                        currentCoroutineContext().ensureActive()
                        result = response
                        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND,
                            readingResponse = response.takeIf { task == AiTask.READING })
                        if (response.origin != InferenceOrigin.ON_DEVICE) throw TeacherError(TeacherError.Reason.SOURCE,
                            readingResponse = response.takeIf { task == AiTask.READING })
                        response
                    }
                } catch (error: TimeoutCancellationException) {
                    record(if (currentCoroutineContext().isActive) "timeout" else "cancelled")
                    currentCoroutineContext().ensureActive()
                    if (attempt == lastAttempt) throw TeacherError(TeacherError.Reason.TIMEOUT)
                    continue
                } catch (error: CancellationException) {
                    record("cancelled")
                    throw error
                } catch (error: Exception) {
                    record(if (error is TeacherError && error.reason == TeacherError.Reason.SOURCE) "discarded" else "error", result)
                    val transient = sdkFailure
                    if (attempt == lastAttempt || transient == null || transient.errorCode !in
                        listOf(GenAiException.ErrorCode.BUSY, GenAiException.ErrorCode.RESPONSE_PROCESSING_ERROR)) throw error
                    currentCoroutineContext().ensureActive()
                    if (transient.errorCode == GenAiException.ErrorCode.BUSY) {
                        val previous = session
                        session = null
                        previous?.discard()
                        delay(transient.retryDelay.toMillis().coerceAtLeast(1_000))
                    }
                    continue
                }
                record("accepted", accepted)
                return accepted
            } finally {
                session?.discard()
            }
        }
        throw TeacherError(TeacherError.Reason.TIMEOUT)
    }

    suspend fun completeFresh(task: AiTask, prompt: String, readingSchema: ReadingSchema): AiResponse {
        require(task == AiTask.READING)
        return complete(task, prompt, ModelRelease.STABLE, readingSchema)
    }
}
