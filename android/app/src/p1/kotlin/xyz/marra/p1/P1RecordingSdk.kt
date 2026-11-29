package xyz.marra.p1

import com.google.mlkit.genai.common.GenAiException
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import marra.EngineError
import java.security.MessageDigest
import xyz.marra.ai.AiMode
import xyz.marra.ai.AiResponse
import xyz.marra.ai.AiTask
import xyz.marra.ai.ModelAvailability
import xyz.marra.ai.ModelRelease
import xyz.marra.ai.NanoSdk
import xyz.marra.ai.NanoSession
import xyz.marra.ai.ReadingSchema
import xyz.marra.ai.TeacherError

@Serializable
data class P1Error(
    val type: String,
    val teacherReason: String?,
    val errorCode: Int?,
    val aiCoreErrorCode: Int?,
    val aiCoreErrorType: Int?,
    val causes: List<String>,
    val teacherStage: String? = null,
    val engineStage: String? = null,
    val retryDelayMs: Long? = null,
    val engineCode: String? = null,
    val engineMessage: String? = null,
    val failedSlot: String? = null,
    val failedSurface: String? = null,
    val validationCheck: String? = null,
)

fun p1Error(error: Exception): P1Error {
    val genAi = generateSequence(error as Throwable) { it.cause }.filterIsInstance<GenAiException>().firstOrNull()
    val engine = generateSequence(error as Throwable) { it.cause }.filterIsInstance<EngineError>().firstOrNull()
    val teacher = error as? TeacherError
    return P1Error(error.javaClass.name, (error as? TeacherError)?.reason?.name,
        genAi?.errorCode, genAi?.aiCoreErrorCode, genAi?.aiCoreErrorType,
        generateSequence(error.cause) { it.cause }.map { it.javaClass.name }.toList(),
        (error as? TeacherError)?.stage?.name,
        engine?.stage,
        genAi?.retryDelay?.toMillis(), engine?.stage, engine?.message,
        teacher?.slot, teacher?.surface, teacher?.validationCheck ?: engine?.validationCheck)
}

@Serializable
data class P1Call(
    val caseId: String,
    val mode: String,
    val requestedInferenceMode: String,
    val task: String,
    val attempt: Int,
    val sessionId: Int,
    val inferenceSource: String,
    val actualModel: String,
    val latencyMs: Double,
    val error: P1Error?,
    val extractedSlots: JsonObject?,
    val response: JsonObject?,
    val promptSha256: String? = null,
    val schemaSha256: String? = null,
)

@Serializable
data class P1Availability(val mode: String, val availability: String?, val latencyMs: Double, val error: P1Error?)

class P1RecordingSdk(private val delegate: NanoSdk, private val caseId: String) : NanoSdk {
    val calls = mutableListOf<P1Call>()
    val statuses = mutableListOf<P1Availability>()
    var sessions = 0
        private set
    var discardedSessions = 0
        private set

    override suspend fun availability(release: ModelRelease): ModelAvailability {
        val start = System.nanoTime()
        try {
            val status = delegate.availability(release)
            statuses += P1Availability(release.name, status.name, (System.nanoTime() - start) / 1_000_000.0, null)
            return status
        } catch (error: Exception) {
            statuses += P1Availability(release.name, null, (System.nanoTime() - start) / 1_000_000.0, p1Error(error))
            throw error
        }
    }

    override suspend fun download(release: ModelRelease, progress: (Long) -> Unit) = delegate.download(release, progress)

    override fun session(mode: AiMode, release: ModelRelease): NanoSession {
        check(mode == AiMode.ONLY_ON_DEVICE)
        val session = delegate.session(mode, release)
        val sessionId = ++sessions
        return object : NanoSession {
            override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
                val attempt = calls.count { it.task == task.name } + 1
                val start = System.nanoTime()
                val promptHash = p1PromptSha256(prompt)
                val schemaHash = readingSchema?.let(::p1SchemaSha256)
                try {
                    val result = session.generate(task, prompt, readingSchema)
                    calls += P1Call(caseId, release.name, mode.name, task.name, attempt, sessionId,
                        result.origin.name, result.modelVersion?.takeIf { it.isNotBlank() } ?: "unresolved",
                        (System.nanoTime() - start) / 1_000_000.0, null, result.value["fields"] as? JsonObject, result.value,
                        promptHash, schemaHash)
                    return result
                } catch (error: Exception) {
                    calls += P1Call(caseId, release.name, mode.name, task.name, attempt, sessionId,
                        "unresolved", "unresolved", (System.nanoTime() - start) / 1_000_000.0,
                        p1Error(error), null, null, promptHash, schemaHash)
                    throw error
                }
            }

            override fun discard() {
                session.discard()
                discardedSessions++
            }
        }
    }
}

private fun sha256Upper(bytes: ByteArray): String =
    MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02X".format(it.toInt() and 255) }

/** SHA-256 (uppercase hex) of the exact UTF-8 prompt string handed to [NanoSession.generate]. */
internal fun p1PromptSha256(prompt: String): String = sha256Upper(prompt.toByteArray(Charsets.UTF_8))

/** SHA-256 (uppercase hex) of the reading/response schema handed to a generation call. */
internal fun p1SchemaSha256(schema: ReadingSchema): String =
    sha256Upper(("${schema.name}\n${schema.choices.joinToString("\n")}").toByteArray(Charsets.UTF_8))

/**
 * Drift check for a recorded call: null when the receipt carried no [recordedSha256],
 * otherwise true when the prompt the current production path built no longer hashes to it.
 */
internal fun p1PromptDrift(recordedSha256: String?, builtPrompt: String): Boolean? =
    if (recordedSha256 == null) null else p1PromptSha256(builtPrompt) != recordedSha256
