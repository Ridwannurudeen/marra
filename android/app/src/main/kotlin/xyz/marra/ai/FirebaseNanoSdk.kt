package xyz.marra.ai

import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelOption
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerateObjectResponse
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.generationConfig
import com.google.mlkit.genai.common.DownloadStatus
import com.google.mlkit.genai.common.FeatureStatus
import com.google.mlkit.genai.common.GenAiException
import com.google.mlkit.genai.prompt.Generation
import com.google.mlkit.genai.prompt.Feature
import com.google.mlkit.genai.prompt.GenerationConfig
import com.google.mlkit.genai.prompt.ModelConfig
import com.google.mlkit.genai.prompt.ModelPreference
import com.google.mlkit.genai.prompt.ModelReleaseStage
import kotlinx.coroutines.flow.collect
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import marra.guardInference
import marra.EngineError
import marra.obj
import xyz.marra.android.BuildConfig
import xyz.marra.android.data.firebaseOptions

@OptIn(PublicPreviewAPI::class)
class FirebaseNanoSdk(
    private val app: FirebaseApp,
    private val onDeviceOnly: Boolean = false,
    private val onReadingDecision: (AiResponse) -> Unit = {},
) : NanoSdk {
    override suspend fun availability(release: ModelRelease): ModelAvailability {
        val client = statusClient(release)
        try {
            return when (client.checkStatus()) {
                FeatureStatus.AVAILABLE -> if (Feature.STRUCTURED_OUTPUT in client.getAvailableFeatures()) ModelAvailability.AVAILABLE else ModelAvailability.UNAVAILABLE
                FeatureStatus.DOWNLOADABLE -> ModelAvailability.DOWNLOADABLE
                FeatureStatus.DOWNLOADING -> ModelAvailability.DOWNLOADING
                else -> ModelAvailability.UNAVAILABLE
            }
        } catch (error: GenAiException) {
            return ModelAvailability.UNAVAILABLE
        } finally {
            client.close()
        }
    }

    override suspend fun download(release: ModelRelease, progress: (Long) -> Unit) {
        val client = statusClient(release)
        try {
            client.download().collect { state ->
                when (state) {
                    is DownloadStatus.DownloadStarted -> progress(0)
                    is DownloadStatus.DownloadProgress -> progress(state.totalBytesDownloaded)
                    is DownloadStatus.DownloadCompleted -> Unit
                    is DownloadStatus.DownloadFailed -> throw TeacherError(TeacherError.Reason.DOWNLOAD)
                }
            }
        } finally {
            client.close()
        }
    }

    private fun statusClient(release: ModelRelease): com.google.mlkit.genai.prompt.GenerativeModel {
        val modelConfig = ModelConfig.Builder().apply {
            releaseStage = if (release == ModelRelease.STABLE) ModelReleaseStage.STABLE else ModelReleaseStage.PREVIEW
            preference = ModelPreference.FULL
        }.build()
        return Generation.getClient(GenerationConfig.Builder().apply { this.modelConfig = modelConfig }.build())
    }

    override fun session(mode: AiMode, release: ModelRelease): NanoSession {
        if (mode == AiMode.PREFER_ON_DEVICE && (onDeviceOnly || !NativeUnknownRelease.permits(release) ||
            app.options != firebaseOptions(false))) throw TeacherError(TeacherError.Reason.UNAVAILABLE)
        val session = FirebaseNanoSession(model(mode, release, 0f, 1, 42, 2048), mode, onReadingDecision)
        return if (mode == AiMode.PREFER_ON_DEVICE) UnknownShapeSession(session) else session
    }

    internal suspend fun readingGateProbe(prompt: String, seed: Int, temperature: Float): AiResponse {
        check(BuildConfig.DEBUG && BuildConfig.FLAVOR == "production")
        require(seed in 0..9 && temperature in listOf(0f, 1f))
        val model = model(AiMode.ONLY_ON_DEVICE, ModelRelease.STABLE, temperature, 40, seed, 128)
        val response = model.generateContent(prompt)
        if (response.inferenceSource != InferenceSource.ON_DEVICE) throw TeacherError(TeacherError.Reason.SOURCE)
        return AiResponse(obj("text" to (response.text ?: throw TeacherError(TeacherError.Reason.RESPONSE))),
            InferenceOrigin.ON_DEVICE, model.onDeviceExtension?.getModelName())
    }

    private fun model(mode: AiMode, release: ModelRelease, temperature: Float, topK: Int, seed: Int, maxTokens: Int): GenerativeModel =
        Firebase.ai(app = app, backend = GenerativeBackend.googleAI()).generativeModel(
            modelName = BuildConfig.NANO_CLOUD_MODEL,
            generationConfig = generationConfig { this.temperature = 0f; this.topK = 1; maxOutputTokens = 2048 },
            onDeviceConfig = OnDeviceConfig(
                mode = if (mode == AiMode.ONLY_ON_DEVICE) InferenceMode.ONLY_ON_DEVICE else InferenceMode.PREFER_ON_DEVICE,
                maxOutputTokens = maxTokens,
                temperature = temperature,
                topK = topK,
                seed = seed,
                candidateCount = 1,
                modelOption = if (release == ModelRelease.STABLE) OnDeviceModelOption.STABLE else OnDeviceModelOption.PREVIEW,
            ),
        )
}

internal class UnknownShapeSession(private val session: NanoSession) : NanoSession by session {
    override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
        if (task != AiTask.UNKNOWN) throw TeacherError(TeacherError.Reason.RESPONSE)
        guardInference(obj("job" to "unknown-shape", "consent" to true, "shape" to prompt))
        return session.generate(task, prompt, readingSchema)
    }
}

@OptIn(PublicPreviewAPI::class)
private class FirebaseNanoSession(model: GenerativeModel, private val mode: AiMode,
    private val onReadingDecision: (AiResponse) -> Unit) : NanoSession {
    private var current: GenerativeModel? = model

    override suspend fun generate(task: AiTask, prompt: String, readingSchema: ReadingSchema?): AiResponse {
        val model = current ?: throw TeacherError(TeacherError.Reason.RESPONSE)
        if ((task == AiTask.READING) != (readingSchema != null)) throw TeacherError(TeacherError.Reason.RESPONSE)
        return when (task) {
            AiTask.CATEGORY -> response(model, model.generateObject(CategoryDecision.firebaseAISchema(), prompt)) { Json.encodeToJsonElement(CategoryDecision.serializer(), it) as JsonObject }
            AiTask.EXTRACTION -> response(model, model.generateObject(ExtractionDecision.firebaseAISchema(), prompt)) { Json.encodeToJsonElement(ExtractionDecision.serializer(), it) as JsonObject }
            AiTask.TYPING -> response(model, model.generateObject(BlankRole.firebaseAISchema(), prompt)) { Json.encodeToJsonElement(BlankRole.serializer(), it) as JsonObject }
            AiTask.UNKNOWN -> response(model, model.generateObject(UnknownDecision.firebaseAISchema(), prompt)) { Json.encodeToJsonElement(UnknownDecision.serializer(), it) as JsonObject }
            AiTask.READING -> {
                val schema = checkNotNull(readingSchema)
                val raw = when (schema) {
                    ReadingSchema.FEE -> response(model, model.generateObject(ReadingFeeDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.DEBIT -> response(model, model.generateObject(ReadingDebitDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.DEBIT_FEE -> response(model, model.generateObject(ReadingDebitFeeDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.CREDIT -> response(model, model.generateObject(ReadingCreditDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.CREDIT_FEE -> response(model, model.generateObject(ReadingCreditFeeDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.NEUTRAL -> response(model, model.generateObject(ReadingNeutralDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.NEUTRAL_AMOUNT -> response(model, model.generateObject(ReadingNeutralAmountDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                    ReadingSchema.NEUTRAL_AMOUNT_FEE -> response(model, model.generateObject(ReadingNeutralAmountFeeDecision.firebaseAISchema(), prompt), reading = true) { obj("decision" to it.decision) }
                }
                val decision = try {
                    schema.decode(raw.value)
                } catch (error: EngineError) {
                    throw TeacherError(TeacherError.Reason.RESPONSE, cause = error, readingResponse = raw)
                }
                raw.copy(value = decision, rawDecision = raw.value)
            }
        }
    }

    private suspend fun <T : Any> response(
        model: GenerativeModel,
        result: GenerateObjectResponse<T>,
        reading: Boolean = false,
        encode: (T) -> JsonObject,
    ): AiResponse {
        if (current !== model) throw TeacherError(TeacherError.Reason.RESPONSE)
        val origin = when (result.response.inferenceSource) {
            InferenceSource.ON_DEVICE -> InferenceOrigin.ON_DEVICE
            InferenceSource.IN_CLOUD -> InferenceOrigin.IN_CLOUD
            else -> InferenceOrigin.UNKNOWN
        }
        if (mode == AiMode.ONLY_ON_DEVICE && origin != InferenceOrigin.ON_DEVICE && !reading) throw TeacherError(TeacherError.Reason.SOURCE)
        val value = result.getObject() ?: throw TeacherError(TeacherError.Reason.RESPONSE)
        val encoded = encode(value)
        val response = AiResponse(encoded, origin, null, encoded.takeIf { reading })
        if (reading) onReadingDecision(response)
        val version = if (origin == InferenceOrigin.ON_DEVICE) model.onDeviceExtension?.getModelName() else result.response.modelVersion
        if (mode == AiMode.ONLY_ON_DEVICE && origin != InferenceOrigin.ON_DEVICE)
            throw TeacherError(TeacherError.Reason.SOURCE, readingResponse = response.copy(modelVersion = version))
        return response.copy(modelVersion = version)
    }

    override fun discard() {
        current = null
    }
}
