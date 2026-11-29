package xyz.marra.ai

import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import marra.MONEY_PROFILES
import marra.SLOT_IDS
import marra.array
import marra.bool
import marra.emptyFields
import marra.exactKeys
import marra.int
import marra.j
import marra.normalize
import marra.obj
import marra.parseSlot
import marra.planUnknownRequest
import marra.str
import marra.strings
import marra.tokenize
import marra.unknownSpeech
import marra.utf8
import xyz.marra.android.BuildConfig

internal object NativeUnknownRelease {
    fun permits(release: ModelRelease): Boolean = !BuildConfig.DEBUG && !BuildConfig.USE_EMULATORS &&
        BuildConfig.FLAVOR in setOf("production", "sideload") &&
        BuildConfig.UNKNOWN_B2_RECEIPT.matches(Regex(release.name + ":[0-9a-f]{64}"))
}

data class UnknownReview(val payload: String, val byteCount: Int)
data class UnknownConsent(val reviewedPayload: String, val spokenPromptCompleted: Boolean, val approved: Boolean)

data class UnknownReading(
    val kind: String,
    val localFields: JsonObject,
    val phraseIds: List<String>,
    val origin: InferenceOrigin,
    val modelVersion: String?,
    val payloadBytes: Int,
    val speechPolicy: JsonObject,
) {
    val trusted: Boolean get() = false
}

class UnknownAlertService internal constructor(
    private val sdk: () -> NanoSdk,
    private val foreground: () -> Boolean,
    private val evidence: (InferenceEvidence) -> Unit = {},
    private val reviewed: (ModelRelease) -> Boolean = NativeUnknownRelease::permits,
) {
    constructor(sdk: NanoSdk, foreground: () -> Boolean, evidence: (InferenceEvidence) -> Unit = {}) :
        this({ sdk }, foreground, evidence)

    suspend fun read(
        text: String,
        intake: JsonObject = obj(),
        release: ModelRelease = ModelRelease.STABLE,
        reviewAndSpeak: suspend (UnknownReview) -> UnknownConsent,
    ): UnknownReading? {
        if (!reviewed(release)) return null
        val plan = planUnknownRequest(text, true, null, intake)
        if (plan.int("calls") == 0) return null
        val payload = plan.array("payload").map { (it as JsonPrimitive).content.toInt().toByte() }.toByteArray().toString(Charsets.UTF_8)
        val review = UnknownReview(payload, utf8(payload).size)
        val consent = reviewAndSpeak(review)
        if (!consent.approved || !consent.spokenPromptCompleted || consent.reviewedPayload != payload) return null
        if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
        var sdkCalls = 0
        var lastResponse: AiResponse? = null
        var outcome = "error"
        try {
            val result = withTimeout(60_000) {
                val session = sdk().session(AiMode.PREFER_ON_DEVICE, release)
                try {
                    val response = try {
                        sdkCalls = 1
                        session.generate(AiTask.UNKNOWN, payload)
                    } catch (error: Exception) {
                        currentCoroutineContext().ensureActive()
                        throw error
                    }
                    currentCoroutineContext().ensureActive()
                    lastResponse = response
                    if (!foreground()) throw TeacherError(TeacherError.Reason.BACKGROUND)
                    if (response.origin !in listOf(InferenceOrigin.ON_DEVICE, InferenceOrigin.IN_CLOUD)) throw TeacherError(TeacherError.Reason.SOURCE)
                    response
                } finally {
                    session.discard()
                }
            }
            val answer = result.value
            if (!exactKeys(answer, listOf("kind", "moneyProfile", "slots", "phraseIds")) ||
                answer.str("kind") !in listOf("debit", "credit", "failed", "reversal", "fee", "loan_due", "token", "unknown") ||
                answer.str("moneyProfile") !in MONEY_PROFILES) throw TeacherError(TeacherError.Reason.RESPONSE)
            val slots = answer.strings("slots")
            val tokens = tokenize(normalize(text))
            if (slots.size != tokens.size || slots.any { it !in SLOT_IDS && it != "none" || it == "direction" })
                throw TeacherError(TeacherError.Reason.RESPONSE)
            val phrases = answer.strings("phraseIds")
            if (phrases.size !in 1..6 || phrases.any { it !in listOf("money-left", "money-in", "failed", "reversal", "fee-charged", "loan-private", "token-private", "private-message") })
                throw TeacherError(TeacherError.Reason.RESPONSE)
            val fields = emptyFields("none").toMutableMap()
            var index = 0
            while (index < slots.size) {
                val slot = slots[index]
                var end = index + 1
                while (end < slots.size && slots[end] == slot) end++
                if (slot != "none") {
                    val surface = tokens.subList(index, end).joinToString(" ") { it.text }
                    val parsed = j(parseSlot(surface, slot, answer.str("moneyProfile")))
                    if (slot == "other") {
                        fields[slot] = JsonArray((fields[slot] as? JsonArray).orEmpty() + parsed)
                    } else {
                        if (fields[slot] != JsonNull && fields[slot] != parsed) throw TeacherError(TeacherError.Reason.RESPONSE)
                        fields[slot] = parsed
                    }
                    if (slot in listOf("amount", "balance", "fee", "availableBalance")) fields["currency"] = j(MONEY_PROFILES.getValue(answer.str("moneyProfile")).currency)
                }
                index = end
            }
            val speech = unknownSpeech(obj("independentNonOtpEvidence" to false,
                "otpSignal" to intake.bool("otpSignal"), "uncertainCode" to intake.bool("uncertainCode")))
            outcome = "untrusted"
            return UnknownReading(answer.str("kind"), JsonObject(fields), phrases, result.origin,
                result.modelVersion, review.byteCount, speech)
        } catch (error: TimeoutCancellationException) {
            outcome = "timeout"
            throw error
        } catch (error: CancellationException) {
            outcome = "cancelled"
            throw error
        } finally {
            evidence(InferenceEvidence(AiTask.UNKNOWN, AiMode.PREFER_ON_DEVICE, release, lastResponse?.origin,
                lastResponse?.modelVersion, review.byteCount, outcome, sdkCalls))
        }
    }
}
