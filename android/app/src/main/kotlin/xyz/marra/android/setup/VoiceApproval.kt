package xyz.marra.android.setup

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.ComponentActivity
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CancellableContinuation
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import xyz.marra.ai.UnknownConsent
import xyz.marra.device.LocalSpeech
import xyz.marra.device.SpeechPart
import kotlin.coroutines.resume

private val NEGATIONS = setOf("no", "nope", "nah", "not", "don't", "stop", "cancel")
private val WORD_SEPARATOR = Regex("""[^\p{L}\p{M}\p{N}']+""")

private fun hasNegation(candidate: String): Boolean =
    candidate.trim().lowercase().replace('’', '\'').split(WORD_SEPARATOR)
        .any { it.trim('\'') in NEGATIONS }

fun isExplicitApproval(candidates: List<String>, confidence: FloatArray?): Boolean =
    candidates.isNotEmpty() && candidates.first().trim().equals("yes", ignoreCase = true) &&
        candidates.none(::hasNegation) &&
        confidence != null && confidence.isNotEmpty() && confidence[0].isFinite() && confidence[0] in 0.8f..1f

class VoiceApproval(
    private val activity: ComponentActivity,
    private val localSpeech: LocalSpeech,
    private val onError: (String) -> Unit = {},
) {
    private var recognizer: SpeechRecognizer? = null
    private var pending: CancellableContinuation<Boolean>? = null
    private var busy = false
    private var closed = false

    suspend fun approve(payload: String, prompt: String): UnknownConsent = requestConsent(payload, prompt)

    suspend fun requestConsent(payload: String, prompt: String): UnknownConsent = withContext(Dispatchers.Main.immediate) {
        if (closed || busy) return@withContext UnknownConsent(payload, false, false)
        if (Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(activity)) {
            onError("Voice approval needs an on-device speech recognizer. Nothing was sent.")
            return@withContext UnknownConsent(payload, false, false)
        }
        if (ContextCompat.checkSelfPermission(activity, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            onError("Microphone permission is required for local voice approval. Nothing was sent.")
            return@withContext UnknownConsent(payload, false, false)
        }
        busy = true
        try {
            val spoken = withTimeoutOrNull(30_000) {
                suspendCancellableCoroutine { continuation ->
                    pending = continuation
                    val started = localSpeech.speak(listOf(SpeechPart(prompt)), "en") { success ->
                        if (pending === continuation) finish(success)
                    }
                    if (!started && continuation.isActive) finish(false)
                    continuation.invokeOnCancellation { activity.runOnUiThread { if (pending === continuation) pending = null } }
                }
            } == true
            if (!spoken || closed) {
                onError("The local approval prompt could not finish. Nothing was sent.")
                return@withContext UnknownConsent(payload, spoken, false)
            }
            val approved = withTimeoutOrNull(15_000) {
                suspendCancellableCoroutine { continuation ->
                    pending = continuation
                    val listener = object : RecognitionListener {
                        override fun onReadyForSpeech(params: Bundle?) = Unit
                        override fun onBeginningOfSpeech() = Unit
                        override fun onRmsChanged(rmsdB: Float) = Unit
                        override fun onBufferReceived(buffer: ByteArray?) = Unit
                        override fun onEndOfSpeech() = Unit
                        override fun onError(error: Int) { if (pending === continuation) finish(false) }
                        override fun onResults(results: Bundle?) {
                            if (pending === continuation) finish(isExplicitApproval(results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty(), results?.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)))
                        }
                        override fun onPartialResults(partialResults: Bundle?) = Unit
                        override fun onEvent(eventType: Int, params: Bundle?) = Unit
                    }
                    try {
                        val localRecognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(activity)
                        recognizer = localRecognizer
                        localRecognizer.setRecognitionListener(listener)
                        localRecognizer.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US")
                            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
                            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                        })
                    } catch (_: RuntimeException) {
                        onError("On-device voice approval is unavailable. Nothing was sent.")
                        finish(false)
                    }
                    continuation.invokeOnCancellation {
                        activity.runOnUiThread { if (pending === continuation) stopRecognizer() }
                    }
                }
            } == true
            if (!approved) onError("Voice approval was not confirmed. Nothing was sent.")
            UnknownConsent(payload, true, approved && !closed)
        } finally {
            stopRecognizer()
            busy = false
        }
    }

    private fun finish(approved: Boolean) {
        val continuation = pending
        pending = null
        if (continuation?.isActive == true) continuation.resume(approved)
    }
    private fun stopRecognizer() {
        val current = recognizer
        recognizer = null
        pending = null
        current?.cancel()
        current?.destroy()
    }
    fun close() {
        check(android.os.Looper.myLooper() == android.os.Looper.getMainLooper())
        closed = true
        finish(false)
        stopRecognizer()
    }
}
