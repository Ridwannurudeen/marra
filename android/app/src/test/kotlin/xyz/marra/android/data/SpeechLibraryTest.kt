package xyz.marra.android.data

import java.util.Base64
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class SpeechLibraryTest {
    private val timestamp = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private fun bytes(value: ByteArray) = obj("\$bytes" to Base64.getEncoder().encodeToString(value))
    private fun book() = obj("version" to "PHRASEBOOK-A", "lang" to "en", "phraseIds" to PHRASEBOOK_IDS.toList(),
        "numberGrammar" to bytes(byteArrayOf(1, 2)), "numberGrammarSha256" to sha256(byteArrayOf(1, 2)), "clipIds" to listOf("money-left"), "verifiedAt" to timestamp)
    private fun clip() = obj("version" to "PCM-A", "lang" to "en", "phrasebookVersion" to "PHRASEBOOK-A", "clipId" to "money-left",
        "sampleRateHz" to 24000, "channels" to 1, "bitsPerSample" to 16, "pcm" to bytes(byteArrayOf(1, 2)), "sha256" to sha256(byteArrayOf(1, 2)))
    @Test fun acceptsOnlyBoundReviewedArtifacts() {
        assertEquals(listOf("money-left"), validatePhrasebook("en", book()))
        assertArrayEquals(byteArrayOf(1, 2), validateRegistryClip("en", "money-left", clip()).pcm)
    }
    @Test fun rejectsGrammarDigestTamperingAndUnboundedIds() {
        assertThrows(IllegalArgumentException::class.java) { validatePhrasebook("en", JsonObject(book() + obj("numberGrammarSha256" to "A".repeat(64)))) }
        assertThrows(IllegalArgumentException::class.java) { validatePhrasebook("en", JsonObject(book() + obj("clipIds" to listOf("../private")))) }
        assertThrows(IllegalArgumentException::class.java) { validatePhrasebook("en", JsonObject(book() + obj("clipIds" to listOf("money-left", "money-left")))) }
    }
    @Test fun rejectsUnknownPhrasesAndTimestampForgery() {
        assertThrows(IllegalArgumentException::class.java) { validatePhrasebook("en", JsonObject(book() + obj("phraseIds" to listOf("unknown-phrase")))) }
        assertThrows(IllegalArgumentException::class.java) { validatePhrasebook("en", JsonObject(book() + obj("verifiedAt" to "yesterday"))) }
    }
    @Test fun rejectsWrongLanguageClipAndOddPcm() {
        assertThrows(IllegalArgumentException::class.java) { validateRegistryClip("fr", "money-left", clip()) }
        assertThrows(IllegalArgumentException::class.java) { validateRegistryClip("en", "money-left", JsonObject(clip() + obj("pcm" to bytes(byteArrayOf(1))))) }
    }
    @Test fun capsGrammarBeforeAllocation() {
        assertThrows(IllegalArgumentException::class.java) { registryBytes(bytes(ByteArray(65537)), 65536) }
    }
}
