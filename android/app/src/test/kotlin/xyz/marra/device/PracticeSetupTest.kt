package xyz.marra.device

import kotlinx.serialization.json.JsonObject
import marra.*
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.protocol.PRACTICE_BANKS
import xyz.marra.protocol.SetupQr

class PracticeSetupTest {
    @Test fun allSelectedBanksUseTheirOwnFrameAndSender() {
        val hashes = mutableSetOf<String?>()
        for (bank in PRACTICE_BANKS) {
            val selection = SetupQr.practice("en", "a".repeat(22), bank)
            val read = readPracticeSetup(selection)
            assertEquals(bank, read.result.sender)
            assertEquals(selection.str("hash"), read.result.hash)
            hashes += read.result.hash
            assertEquals("$bank debit 84.00 to Example balance 100.00 end", read.originalText)
            assertEquals("debit", read.result.kind)
            assertEquals("matched", read.result.status)
            assertEquals("8400", read.result.fields?.str("amount"))
            assertEquals(0, read.result.modelCalls)
            assertTrue(read.practice)
            assertFalse(read.observedSource)
            assertFalse(read.result.events.toString().contains("10000"))
            assertEquals(bank, read.result.events[0].let { (it as JsonObject).str("value") })
        }
        assertEquals(3, hashes.size)
    }

    @Test fun scannedQrLanguageAndSessionAreHonoredForEveryBank() {
        for ((index, language) in SetupQr.languages.withIndex()) for (bank in PRACTICE_BANKS) {
            val session = ('a' + index).toString().repeat(22)
            val read = readPracticeSetup(SetupQr.decode(SetupQr.encode(SetupQr.practice(language, session, bank))))
            assertEquals(language, read.language)
            assertEquals(session, read.sessionId)
            assertEquals(bank, read.result.sender)
        }
    }

    @Test fun alteredHashCanonicalAndAnchorsAreRejected() {
        val selection = SetupQr.practice("en", "a".repeat(22))
        for (change in listOf(
            obj("hash" to "A".repeat(64)),
            obj("canonical" to selection.str("canonical") + " "),
            obj("anchors" to listOf("Private bank debit ", " to ", " balance ", " end")),
            obj("sessionId" to "short"), obj("language" to "unsupported"), obj("trusted" to true),
        )) {
            assertThrows(Exception::class.java) { readPracticeSetup(JsonObject(selection + change)) }
        }
    }

    @Test fun evenSelfConsistentUnapprovedBankQrIsRejected() {
        val selection = SetupQr.practice("en", "a".repeat(22))
        val anchors = listOf("Other Practice Bank debit ", " to ", " balance ", " end")
        val changed = JsonObject(selection + obj("anchors" to anchors, "canonical" to serialize(anchors), "hash" to skeletonHash(anchors)))
        assertThrows(IllegalArgumentException::class.java) { readPracticeSetup(changed) }
    }

    @Test fun productionSelectionCannotEnterPracticePath() {
        assertThrows(IllegalArgumentException::class.java) {
            readPracticeSetup(SetupQr.production("en", listOf("en"), emptyList()))
        }
    }
}
