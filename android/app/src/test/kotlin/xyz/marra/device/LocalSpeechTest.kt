package xyz.marra.device

import android.speech.tts.Voice
import java.io.File
import java.security.MessageDigest
import java.util.Locale
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import marra.EngineError
import marra.MONEY_PROFILES
import marra.array
import marra.obj
import marra.speechEvents
import marra.str
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.junit.Rule
import org.junit.rules.TemporaryFolder
import android.speech.tts.TextToSpeech
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows
import org.robolectric.shadows.ShadowTextToSpeech

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = android.app.Application::class)
class LocalSpeechTest {
    @get:Rule val temporary = TemporaryFolder()
    private val pcm = byteArrayOf(0, 0, 1, 0)
    private val hash = MessageDigest.getInstance("SHA-256").digest(pcm).joinToString("") { "%02X".format(it.toInt() and 255) }

    @Test fun platformInventoryKeepsNetworkVoicesVisibleWithoutMakingThemEligibleForSpeech() {
        val local = Voice("offline-fixture", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet())
        val network = Voice("network-fixture", Locale.ENGLISH, Voice.QUALITY_VERY_HIGH, Voice.LATENCY_NORMAL, true, emptySet())
        ShadowTextToSpeech.addVoice(network)
        ShadowTextToSpeech.addVoice(local)
        val speech = LocalSpeech(RuntimeEnvironment.getApplication())
        try {
            val platform = ShadowTextToSpeech.getLastTextToSpeechInstance()
            Shadows.shadowOf(platform).onInitListener.onInit(TextToSpeech.SUCCESS)
            val inventory = speech.voiceInventory()
            assertTrue(inventory.first { it.name == network.name }.isNetworkConnectionRequired)
            assertFalse(inventory.first { it.name == local.name }.isNetworkConnectionRequired)
            assertTrue(inventory.indexOf(local) < inventory.indexOf(network))
            assertFalse(requireNotNull(selectLocalVoice(inventory.toSet(), "en")).isNetworkConnectionRequired)
            assertNull(selectLocalVoice(inventory.filter { it.name == network.name }.toSet(), "en"))
        } finally { speech.close() }
    }

    @Test fun applicableTariffUsesFixedPublicPhrase() {
        val result = ReaderResult("matched", events = marra.array(listOf(marra.obj("phrase" to "tariff-note"))))
        assertEquals(listOf(SpeechPart("A public tariff note is available.", "tariff-note")), renderSpeech(result, ENGLISH_PHRASES, "en"))
    }

    @Test fun skippedOtherPartyDoesNotRequireAReviewedClip() {
        val result = ReaderResult("matched", events = marra.array(listOf(obj("phrase" to "money-in"), obj("phrase" to "other-party"))))
        val requested = mutableListOf<String>()
        val parts = reviewedSpeech(result, "fr") { requested += it; it == "money-in" }
        assertEquals(listOf("money-in"), requested)
        assertEquals(listOf(SpeechPart("Money came in.", "money-in")), parts)
    }

    @Test fun refreshRecoversWhenTheSpeechEnginePreviouslyFailedToInitialize() {
        val speech = LocalSpeech(RuntimeEnvironment.getApplication())
        try {
            val failed = ShadowTextToSpeech.getLastTextToSpeechInstance()
            Shadows.shadowOf(failed).onInitListener.onInit(TextToSpeech.ERROR)
            assertTrue(speech.voiceInventory().isEmpty())
            speech.refresh()
            val restarted = ShadowTextToSpeech.getLastTextToSpeechInstance()
            assertNotSame(failed, restarted)
            ShadowTextToSpeech.addVoice(Voice("installed-en", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
            Shadows.shadowOf(restarted).onInitListener.onInit(TextToSpeech.SUCCESS)
            assertNotNull(selectLocalVoice(speech.voiceInventory().toSet(), "en"))
            assertTrue(speech.speak(listOf(SpeechPart("Marra is ready.")), "en"))
        } finally { speech.close() }
    }

    @Test fun refreshRebindsASuccessfullyInitializedEngineWithNoOfflineEnglishVoice() {
        val speech = LocalSpeech(RuntimeEnvironment.getApplication())
        try {
            val missing = ShadowTextToSpeech.getLastTextToSpeechInstance()
            Shadows.shadowOf(missing).onInitListener.onInit(TextToSpeech.SUCCESS)
            assertNull(selectLocalVoice(speech.voiceInventory().toSet(), "en"))
            speech.refresh()
            val restarted = ShadowTextToSpeech.getLastTextToSpeechInstance()
            assertNotSame(missing, restarted)
            assertTrue(speech.voiceInventory().isEmpty())
            ShadowTextToSpeech.addVoice(Voice("installed-en", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet()))
            Shadows.shadowOf(restarted).onInitListener.onInit(TextToSpeech.SUCCESS)
            assertTrue(speech.speak(listOf(SpeechPart("Marra is ready.")), "en"))
        } finally { speech.close() }
    }

    private fun creditWithFee(currency: String, amount: String, fee: String): ReaderResult {
        val fields = obj("currency" to currency, "amount" to amount, "fee" to fee, "balance" to "7498123", "availableBalance" to "7365612")
        val events = speechEvents(obj("kind" to "credit", "verified" to true, "fields" to fields, "action" to "replay"))
        return ReaderResult("matched", "credit", fields = fields, events = events)
    }

    @Test fun englishAmountAndFeeMatchEverySharedSpokenAmountCase() {
        val file = generateSequence(File(".").canonicalFile) { it.parentFile }
            .map { File(it, "engine/vectors/numbers.json") }.first { it.isFile }
        val cases = Json.parseToJsonElement(file.readText()).jsonObject.array("vectors")
            .single { it.jsonObject.str("id") == "NUMBERS-AMOUNT-EN" }.jsonObject.array("cases")
        assertEquals(50, cases.size)
        for (case in cases.map { it.jsonObject }) {
            val input = case.obj("input")
            val currency = requireNotNull(MONEY_PROFILES.getValue(input.str("profile")).currency)
            val result = creditWithFee(currency, input.str("minorUnits"), input.str("minorUnits"))
            val words = SpeechPart(case.str("expected"))
            assertEquals(case.str("name"), listOf(SpeechPart("Money came in.", "money-in"), words,
                SpeechPart("Fee charged.", "fee-charged"), words), renderSpeech(result, ENGLISH_PHRASES, input.str("lang")))
        }
    }

    @Test fun validAmountsBeyondTheWordRangeKeepExactDigitsAndMalformedAmountsAreRejected() {
        val result = creditWithFee("NGN", "1234567890123456789012", "100000000000001")
        assertEquals(listOf("12345678901234567890.12 NGN", "1000000000000.01 NGN"),
            renderSpeech(result, ENGLISH_PHRASES, "en").filter { it.clipId == null }.map { it.text })
        val francs = creditWithFee("XOF", "1000000000000", "1")
        assertEquals(listOf("1000000000000 XOF", "one West African CFA franc"),
            renderSpeech(francs, ENGLISH_PHRASES, "en").filter { it.clipId == null }.map { it.text })
        for (invalid in listOf("-101", "1e3", "01", "-0")) {
            for (payment in listOf(creditWithFee("NGN", "1", invalid), creditWithFee("NGN", invalid, "1"))) {
                val error = assertThrows(EngineError::class.java) { renderSpeech(payment, ENGLISH_PHRASES, "en") }
                assertEquals("number-range", error.stage)
            }
        }
    }

    @Test fun newlyReviewedClipReplacesPreviousRevision() {
        val cache = ReviewedClipCache(temporary.newFolder())
        cache.install(ReviewedClip("en", "money-left", pcm, hash))
        val nextPcm = byteArrayOf(2, 0, 3, 0)
        val nextHash = MessageDigest.getInstance("SHA-256").digest(nextPcm).joinToString("") { "%02X".format(it.toInt() and 255) }
        val next = ReviewedClip("en", "money-left", nextPcm, nextHash)
        cache.install(next)
        assertArrayEquals(next.wav(), requireNotNull(cache.find("en", "money-left")).readBytes())
    }

    @Test fun pcmReleaseRequiresExactHashAndFormat() {
        val clip = ReviewedClip("en", "money-left", pcm, hash)
        clip.validate()
        assertEquals(48, clip.wav().size)
        assertThrows(IllegalArgumentException::class.java) { clip.copy(sha256 = "A".repeat(64)).validate() }
        assertThrows(IllegalArgumentException::class.java) { clip.copy(sampleRateHz = 16000).validate() }
        assertThrows(IllegalArgumentException::class.java) { clip.copy(pcm = byteArrayOf(1)).validate() }
        assertThrows(IllegalArgumentException::class.java) { clip.copy(clipId = "number-123").validate() }
    }
    @Test fun voiceRequiresLocalSameLanguage() {
        val local = Voice("local", Locale.ENGLISH, Voice.QUALITY_NORMAL, Voice.LATENCY_NORMAL, false, emptySet())
        val remote = Voice("remote", Locale.ENGLISH, Voice.QUALITY_VERY_HIGH, Voice.LATENCY_NORMAL, true, emptySet())
        assertEquals(local, selectLocalVoice(setOf(remote, local), "en"))
        assertNull(selectLocalVoice(setOf(remote), "en"))
        assertNull(selectLocalVoice(setOf(local), "ha"))
    }
    @Test fun minorUnitsNeverUseFloatingPoint() {
        assertEquals("12345678901234567890.12 NGN", formatMinorUnits("1234567890123456789012", "NGN"))
        assertEquals("-1.01 NGN", formatMinorUnits("-101", "NGN"))
        assertEquals("1 XOF", formatMinorUnits("1", "XOF"))
        assertThrows(IllegalArgumentException::class.java) { formatMinorUnits("1e3", "NGN") }
    }
    @Test fun cacheVerifiesBytesAgainBeforePlaybackAndRejectsAmbiguousVersions() {
        val directory = temporary.newFolder()
        val cache = ReviewedClipCache(directory)
        val clip = ReviewedClip("en", "money-left", pcm, hash)
        cache.install(clip)
        val file = cache.find("en", "money-left")!!
        assertArrayEquals(clip.wav(), file.readBytes())
        file.writeBytes(file.readBytes().apply { this[lastIndex] = 3 })
        assertThrows(IllegalArgumentException::class.java) { cache.find("en", "money-left") }
        cache.install(clip)
        java.io.File(directory, "en-money-left-${"A".repeat(64)}.wav").writeBytes(clip.wav())
        assertNull(cache.find("en", "money-left"))
    }
}
