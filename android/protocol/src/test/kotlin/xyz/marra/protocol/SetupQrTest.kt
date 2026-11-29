package xyz.marra.protocol

import java.io.ByteArrayOutputStream
import java.util.Base64
import java.util.zip.GZIPOutputStream
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class SetupQrTest {
    private fun refuses(block: () -> Unit) { assertThrows(Exception::class.java, block) }
    @Test fun productionRoundTrip() {
        val selection = SetupQr.production("ha", listOf("en", "ha"), listOf("A".repeat(64)))
        assertEquals(selection, SetupQr.decode(SetupQr.encode(selection)))
        assertEquals(selection, SetupQr.decode("https://reader.example/#${SetupQr.encode(selection)}"))
    }
    @Test fun practiceRoundTrip() {
        for (language in SetupQr.languages) for (bank in PRACTICE_BANKS) {
            val selection = SetupQr.practice(language, "a".repeat(22), bank)
            assertEquals(selection, SetupQr.decode(SetupQr.encode(selection)))
        }
    }
    @Test fun productionCannotCarryInlineTrust() {
        val selection = SetupQr.production("en", listOf("en"), emptyList())
        refuses { SetupQr.encode(JsonObject(selection + obj("trusted" to true))) }
        refuses { SetupQr.production("ha", listOf("ha"), emptyList()) }
    }
    @Test fun malformedAndOversizedMarkerRefused() {
        listOf("MARRA1-", "MARRA1-abc=", "MARRA1-" + "a".repeat(2001), "MARRA1-abc").forEach { refuses { SetupQr.decode(it) } }
    }
    @Test fun decompressionBombRefused() {
        val output = ByteArrayOutputStream()
        GZIPOutputStream(output).use { it.write(ByteArray(131073) { 32 }) }
        refuses { SetupQr.decode("MARRA1-" + Base64.getUrlEncoder().withoutPadding().encodeToString(output.toByteArray())) }
    }
    @Test fun duplicateSelectionsRefused() {
        refuses { SetupQr.production("en", listOf("en", "en"), emptyList()) }
        refuses { SetupQr.production("en", listOf("en"), listOf("A".repeat(64), "A".repeat(64))) }
    }
    @Test fun productionCannotPromotePracticeSnapshot() {
        val practice = SetupQr.practice("en", "a".repeat(22))
        refuses { SetupQr.encode(JsonObject(practice + obj("namespace" to "production"))) }
    }
    @Test fun generatedSessionHasWebLength() { repeat(50) { requireSession(createPracticeSession()) } }
    @Test fun decodesWebCompressionStreamFixture() {
        // Node 24 CompressionStream executes the same UTF-8/JSON/gzip/base64url recipe as web/src/setup.ts.
        val marker = "MARRA1-H4sIAAAAAAAACqtWKkstKs7Mz1OyUvJ1DApy1A12DQkN0HVU0lHKS8xNLS5ITE5VslIqKMpPKU0uASnUUcpJzEsvTUwHiWckIvGLlayilVJBKjISlWJBZHEGRNCRQqAUWwsAAjmntqoAAAA"
        assertEquals(SetupQr.production("ha", listOf("en", "ha"), listOf("A".repeat(64))), SetupQr.decode(marker))
    }
}
