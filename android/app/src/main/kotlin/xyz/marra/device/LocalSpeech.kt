package xyz.marra.device

import android.content.Context
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import java.util.Locale
import kotlinx.serialization.json.JsonObject
import marra.EngineError
import marra.FEE_MODE_UNCONFIRMED
import marra.MONEY_PROFILES
import marra.spellAmount
import marra.str
import marra.stringOrNull

private const val SPEAK_AMOUNT_WORDS = true

data class SpeechPart(val text: String, val clipId: String? = null)

fun formatMinorUnits(value: String, currency: String): String {
    val profile = requireNotNull(MONEY_PROFILES.values.firstOrNull { it.currency == currency })
    require(Regex("-?(0|[1-9][0-9]*)").matches(value) && value != "-0")
    val negative = value.startsWith('-')
    val digits = value.removePrefix("-").padStart(profile.minorDigits + 1, '0')
    val amount = if (profile.minorDigits == 0) digits else digits.dropLast(profile.minorDigits) + "." + digits.takeLast(profile.minorDigits)
    return "${if (negative) "-" else ""}$amount $currency"
}

private fun spokenAmount(value: String, currency: String, language: String): String {
    if (!SPEAK_AMOUNT_WORDS || language != "en") return formatMinorUnits(value, currency)
    val profile = requireNotNull(MONEY_PROFILES.entries.firstOrNull { it.value.currency == currency }).key
    return try {
        spellAmount(language, profile, value)
    } catch (error: EngineError) {
        if (error.stage != "number-range" || !Regex("[1-9][0-9]*").matches(value)) throw error
        formatMinorUnits(value, currency)
    }
}

/** Published phrases use the reviewed phrasebook; local policy fixes the fee disclosure. */
fun renderSpeech(result: ReaderResult, phrases: Map<String, String>, language: String): List<SpeechPart> = buildList {
    for (value in result.events) {
        val event = value as JsonObject
        val phrase = event.str("phrase")
        val slot = event.stringOrNull("slot")
        require(slot == null || slot in listOf("amount", "fee"))
        if (phrase == "other-party") continue
        if (phrase == "sender") {
            event.stringOrNull("value")?.let { add(SpeechPart(it)) }
        } else if (phrase == "fee-mode-unconfirmed") {
            val disclosure = FEE_MODE_UNCONFIRMED.getValue(language)
            add(SpeechPart(disclosure.charged))
            add(SpeechPart(spokenAmount(event.str("value"), requireNotNull(result.fields).str("currency"), language)))
            add(SpeechPart(disclosure.treatment))
        } else {
            add(SpeechPart(requireNotNull(phrases[phrase]), phrase))
            if (slot != null) add(SpeechPart(spokenAmount(event.str("value"), requireNotNull(result.fields).str("currency"), language)))
        }
    }
}

/** Null when any phrase lacks reviewed speech in [language]; an unreviewed sentence is shown but never spoken. */
fun reviewedSpeech(result: ReaderResult, language: String, hasReviewedClip: (String) -> Boolean): List<SpeechPart>? {
    val reviewed = result.events.all { value ->
        when (val id = (value as JsonObject).str("phrase")) {
            "sender", "other-party" -> true
            "fee-mode-unconfirmed" -> FEE_MODE_UNCONFIRMED.getValue(language).reviewed
            else -> language == "en" || hasReviewedClip(id)
        }
    }
    return if (reviewed) renderSpeech(result, ENGLISH_PHRASES, language) else null
}

val ENGLISH_PHRASES: Map<String, String> = mapOf(
    "secret-code" to "Secret code. Tell no one.", "private-message" to "A private message arrived.",
    "unknown-sender" to "This did not come from the usual sender.",
    "balance-mismatch" to "The balance does not follow from the previous alert.",
    "money-left" to "Money went out.", "money-in" to "Money came in.", "fee-charged" to "Fee charged.",
    "reversal" to "A reversal was reported.", "failed" to "The transaction failed.",
    "token-private" to "A private token arrived.", "other-party" to "The other party.",
    "pasted-message" to "This message was pasted. Its sender cannot be checked.",
    "tariff-note" to "A public tariff note is available.",
)

data class ReviewedClip(val language: String, val clipId: String, val pcm: ByteArray, val sha256: String,
    val version: String = "PCM-A", val phrasebookVersion: String = "PHRASEBOOK-A",
    val sampleRateHz: Int = 24000, val channels: Int = 1, val bitsPerSample: Int = 16) {
    fun validate() {
        require(version == "PCM-A" && phrasebookVersion == "PHRASEBOOK-A")
        require(language in listOf("en", "ha", "sw", "hi", "fr"))
        require(Regex("[a-z-]{1,64}").matches(clipId))
        require(sampleRateHz == 24000 && channels == 1 && bitsPerSample == 16)
        require(pcm.isNotEmpty() && pcm.size <= 524288 && pcm.size % 2 == 0)
        val digest = MessageDigest.getInstance("SHA-256").digest(pcm).joinToString("") { "%02X".format(it.toInt() and 255) }
        require(digest == sha256)
    }

    fun wav(): ByteArray {
        validate()
        return ByteBuffer.allocate(44 + pcm.size).order(ByteOrder.LITTLE_ENDIAN).apply {
            put("RIFF".toByteArray(Charsets.US_ASCII)); putInt(36 + pcm.size); put("WAVEfmt ".toByteArray(Charsets.US_ASCII))
            putInt(16); putShort(1); putShort(1); putInt(24000); putInt(48000); putShort(2); putShort(16)
            put("data".toByteArray(Charsets.US_ASCII)); putInt(pcm.size); put(pcm)
        }.array()
    }
}

fun selectLocalVoice(voices: Set<Voice>, language: String): Voice? = voices
    .filter { !it.isNetworkConnectionRequired && it.locale.language == Locale.forLanguageTag(language).language }
    .sortedWith(compareByDescending<Voice> { it.quality }.thenBy { it.name }).firstOrNull()

class ReviewedClipCache(private val directory: File) {
    @Synchronized
    fun install(clip: ReviewedClip) {
        clip.validate()
        check(directory.isDirectory || directory.mkdirs()) { "Could not create public audio directory" }
        val file = File(directory, "${clip.language}-${clip.clipId}-${clip.sha256}.wav")
        val target = android.util.AtomicFile(file)
        val output = target.startWrite()
        try {
            output.write(clip.wav())
            target.finishWrite(output)
        } catch (error: Exception) {
            target.failWrite(output)
            throw error
        }
        directory.listFiles().orEmpty().filter {
            it != file && it.name.startsWith("${clip.language}-${clip.clipId}-") && it.name.endsWith(".wav")
        }.forEach { check(it.delete()) { "Previous public audio revision could not be removed" } }
    }

    @Synchronized
    fun find(language: String, id: String): File? {
        require(language in listOf("en", "ha", "sw", "hi", "fr") && Regex("[a-z-]{1,64}").matches(id))
        val prefix = "$language-$id-"
        val file = directory.listFiles().orEmpty().filter { it.name.startsWith(prefix) && it.name.endsWith(".wav") }.singleOrNull() ?: return null
        require(file.length() in 46..524332)
        val bytes = file.readBytes()
        val hash = file.name.removePrefix(prefix).removeSuffix(".wav")
        val clip = ReviewedClip(language, id, bytes.copyOfRange(44, bytes.size), hash)
        require(clip.wav().contentEquals(bytes))
        return file
    }
}

class LocalSpeech(private val context: Context, private val onReady: (Boolean) -> Unit = {}) {
    private val clips = ReviewedClipCache(File(context.noBackupFilesDir, "public-audio"))
    private var ready = false
    private var initializing = true
    private var player: MediaPlayer? = null
    private val main = Handler(Looper.getMainLooper())
    private var completion: ((Boolean) -> Unit)? = null
    private var sequence = 0L
    private var finalUtterance = ""
    private var tts: TextToSpeech = createTextToSpeech()

    private fun createTextToSpeech(): TextToSpeech {
        var initializedEngine: TextToSpeech? = null
        val engine = TextToSpeech(context.applicationContext) { status ->
            initializing = false
            ready = status == TextToSpeech.SUCCESS
            val initialized = initializedEngine
            if (initialized != null) onReady(ready && selectLocalVoice(initialized.voices.orEmpty(), "en") != null)
            else main.post { onReady(ready && selectLocalVoice(tts.voices.orEmpty(), "en") != null) }
        }
        initializedEngine = engine
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) = Unit
            override fun onDone(utteranceId: String?) {
                main.post { if (utteranceId == finalUtterance) complete(true) }
            }
            @Deprecated("Platform callback")
            override fun onError(utteranceId: String?) {
                main.post { if (utteranceId?.startsWith("marra-$sequence-") == true) complete(false) }
            }
        })
        return engine
    }

    private fun complete(success: Boolean) {
        val callback = completion
        completion = null
        finalUtterance = ""
        callback?.let { main.post { it(success) } }
    }

    /** Public release clips only. Alert values must never be passed here. */
    fun cacheReviewedClip(clip: ReviewedClip) { clips.install(clip) }

    fun hasReviewedClip(language: String, id: String): Boolean = clips.find(language, id) != null

    fun voiceInventory(): List<Voice> = if (!ready) emptyList() else tts.voices.orEmpty()
        .sortedWith(compareBy<Voice> { it.locale.language }.thenBy { it.isNetworkConnectionRequired }.thenBy { it.name })

    fun refresh() {
        if (!initializing && (!ready || selectLocalVoice(tts.voices.orEmpty(), "en") == null)) {
            stop()
            ready = false
            tts.shutdown()
            initializing = true
            tts = createTextToSpeech()
        }
    }

    private fun playClips(files: List<File>, index: Int = 0) {
        if (index >= files.size) { complete(true); return }
        player = MediaPlayer().apply {
            setDataSource(files[index].absolutePath)
            setOnCompletionListener { completed -> completed.release(); player = null; playClips(files, index + 1) }
            setOnErrorListener { failed, _, _ -> failed.release(); player = null; complete(false); true }
            prepare()
            start()
        }
    }

    fun stop() {
        complete(false)
        sequence++
        player?.release()
        player = null
        tts.stop()
    }

    fun speak(parts: List<SpeechPart>, language: String, onComplete: ((Boolean) -> Unit)? = null): Boolean {
        val files = parts.map { part -> part.clipId?.let { clips.find(language, it) } }
        stop()
        if (parts.isNotEmpty() && files.all { it != null }) {
            completion = onComplete
            playClips(files.filterNotNull())
            return true
        }
        if (!ready) return false
        val voice = selectLocalVoice(tts.voices.orEmpty(), language) ?: return false
        if (tts.setVoice(voice) != TextToSpeech.SUCCESS || tts.voice?.isNetworkConnectionRequired != false) return false
        if (parts.isEmpty()) return false
        completion = onComplete
        finalUtterance = "marra-$sequence-${parts.lastIndex}"
        for ((index, part) in parts.withIndex()) {
            val file = files[index]
            val utterance = if (file == null) part.text else "marra-public:${file.name}"
            if (file != null && tts.addSpeech(utterance, file) != TextToSpeech.SUCCESS) { complete(false); return false }
            if (tts.speak(utterance, TextToSpeech.QUEUE_ADD, null, "marra-$sequence-$index") != TextToSpeech.SUCCESS) { complete(false); return false }
        }
        return true
    }

    fun close() { stop(); tts.shutdown() }
}
