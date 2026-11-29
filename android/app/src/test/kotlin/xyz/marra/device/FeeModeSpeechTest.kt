package xyz.marra.device

import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import java.security.MessageDigest
import java.util.Locale
import marra.obj
import marra.speechEvents
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowTextToSpeech

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class FeeModeSpeechTest {
    private val fields = obj("currency" to "NGN", "amount" to "1000", "fee" to "100", "balance" to "8900")
    private val result = ReaderResult("matched", "debit", fields = fields, events = speechEvents(obj("kind" to "debit", "verified" to true,
        "fields" to fields, "action" to "replay",
        "reading" to obj("feeMode" to "unknown", "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"))))))
    private val english = listOf(SpeechPart("Money went out.", "money-left"), SpeechPart("ten Nigerian nairas"),
        SpeechPart("A fee was charged."), SpeechPart("one Nigerian naira"),
        SpeechPart("Whether it was added to the amount or included in it is not confirmed."))

    @Test fun unknownFeeSpeaksTheFeeAmountBetweenTheChargeAndTheUnconfirmedTreatment() {
        assertEquals(english, renderSpeech(result, ENGLISH_PHRASES, "en"))
        assertEquals(listOf(SpeechPart("Money went out.", "money-left"), SpeechPart("10.00 NGN"),
            SpeechPart("Des frais ont été prélevés."), SpeechPart("1.00 NGN"),
            SpeechPart("Il n\u2019est pas confirmé s\u2019ils ont été ajoutés au montant ou inclus dans celui-ci.")),
            renderSpeech(result, ENGLISH_PHRASES, "fr"))
    }

    @Test fun unreviewedFeeSentenceIsNeverSentToTextToSpeech() {
        for (language in listOf("ha", "sw", "hi", "fr")) assertNull(reviewedSpeech(result, language) { true })
        assertEquals(english, reviewedSpeech(result, "en") { false })

        for (locale in listOf(Locale.ENGLISH, Locale.FRENCH)) {
            ShadowTextToSpeech.addVoice(Voice("offline-" + locale.language, locale, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
        }
        val speech = LocalSpeech(RuntimeEnvironment.getApplication())
        try {
            val shadow = Shadows.shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
            shadow.onInitListener.onInit(TextToSpeech.SUCCESS)
            val pcm = byteArrayOf(0, 0)
            val hash = MessageDigest.getInstance("SHA-256").digest(pcm).joinToString("") { "%02X".format(it.toInt() and 255) }
            speech.cacheReviewedClip(ReviewedClip("fr", "money-left", pcm, hash))
            assertNull(reviewedSpeech(result, "fr") { speech.hasReviewedClip("fr", it) })
            assertTrue(shadow.spokenTextList.isEmpty())
            assertTrue(speech.speak(requireNotNull(reviewedSpeech(result, "en") { speech.hasReviewedClip("en", it) }), "en"))
            assertEquals(english.map { it.text }, shadow.spokenTextList)
        } finally { speech.close() }
    }
}
