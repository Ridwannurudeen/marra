package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class PracticeAndPasteRegression {
    @Test
    fun practiceNamesUsePinnedFoldingAndOriginalLetterDigitBoundaries() {
        val anchors = listOf("", " credited ", " from ", " balance ", " end")
        val typing = obj("version" to "TYPING-A", "direction" to "credit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("holderName", "amount", "counterparty", "balance"))
        val frame = installed(anchors, typing)
        for (bank in listOf("Kite Practice Bank,", "Kite Practice Bank:", "kite practice bank", "KITE PRACTICE BANK",
            "«kItE PrAcTiCe BaNk»", "\u0307kite practice bank\u0307", "\u0345kite practice bank\u0345", "Kite Practice Bank:", "木:kite practice bank:木",
            "Marra Practice Bank,", "cedar practice bank:")) {
            val text = "$bank credited 10 from Ada balance 100 end"
            assertEquals(normalize(bank), scan(anchors, text, typing).obj("fields").str("holderName"))
            rejects("practice-isolation") { matchLibrary(listOf(LibraryEntry(frame, "credit")), text) }
            rejects("practice-isolation") { matchLibrary(listOf(LibraryEntry(frame, "credit")), utf8(text)) }
            rejects("practice-isolation") { installed(listOf("${normalize(bank)} credit ", " from ", " balance ", " end"), patch(debitTyping, "direction" to "credit")) }
            val base = teachingInput()
            val input = patch(base, "samples" to base.array("samples").map { element ->
                val sample = element.jsonObject
                patch(sample, "text" to sample.str("text").replace("Public bank posted", bank))
            })
            rejects("practice-isolation") { prepareTeaching(input) }
        }
        for (bank in listOf("Kite Practice Bankers", "SuperKite Practice Bank", "木kite practice bank", "kite practice bank木",
            "١kite practice bank", "kite practice bank١", "İkite practice bank", "kite practice bankİ", "𮯰kite practice bank")) {
            val text = "$bank credited 10 from Ada balance 100 end"
            assertEquals(bank, matchLibrary(listOf(LibraryEntry(frame, "credit")), text).result.obj("fields").str("holderName"))
        }
    }

    @Test
    fun pastedSpeechRequiresPasteSourceBeforeOtpShortcuts() {
        val base = obj("text" to "ordinary message")
        val sources = listOf(JsonNull, j("paste"), obj(), obj("kind" to "app"), obj("kind" to "sms"), obj("kind" to "listener"), obj("kind" to "Paste"))
        rejects("source") { pastedSpeechEvents(base) }
        for (source in sources) {
            rejects("source") { pastedSpeechEvents(patch(base, "source" to source)) }
            for (flag in listOf("otpSignal", "uncertainCode", "redacted")) {
                rejects("source") { pastedSpeechEvents(obj("source" to source, flag to true, "text" to obj())) }
            }
        }
        assertEquals(array(listOf(obj("phrase" to "unknown-sender"), obj("phrase" to "private-message"))),
            speechEvents(obj("source" to obj("kind" to "listener"), "kind" to "credit", "verified" to false)))
    }

    @Test
    fun genericProductionFramesCannotReadPracticeNamesCapturedAcrossBlanks() {
        val anchors = listOf("", " Bank credit ", " from ", " balance ", " end")
        val typing = obj("version" to "TYPING-A", "direction" to "credit", "moneyProfile" to "NGN_DOT",
            "slots" to listOf("holderName", "amount", "counterparty", "balance"))
        val frame = installed(anchors, typing)
        for (bank in listOf("Marra Practice Bank", "Kite Practice Bank", "Cedar Practice Bank")) {
            val text = "$bank credit 10 from Ada balance 100 end"
            assertEquals("1000", scan(anchors, text, typing).obj("fields").str("amount"))
            rejects("practice-isolation") { matchLibrary(listOf(LibraryEntry(frame, "credit")), text) }
            rejects("practice-isolation") { matchLibrary(listOf(LibraryEntry(frame, "credit")), utf8(text)) }
            rejects("practice-isolation") { matchLibrary(emptyList(), "Alert $text") }
            rejects("otp") { matchLibrary(emptyList(), "$text code 123456") }
            rejects("practice-isolation") {
                installed(listOf("Alert $bank credit ", " from ", " balance ", " end"), patch(debitTyping, "direction" to "credit"))
            }
            val input = teachingInput().let { original ->
                patch(original, "samples" to original.array("samples").map { element ->
                    val sample = element.jsonObject
                    patch(sample, "text" to sample.str("text").replace("Public bank posted", "Alert $bank"))
                })
            }
            rejects("practice-isolation") { prepareTeaching(input) }
            rejects("practice-isolation") { prepareConfirmation(patch(input, "source" to obj("kind" to "paste"), "existingHash" to "A".repeat(64))) }
        }
    }

    @Test
    fun oneSyntheticAlertUsesClosedValuesAndArrivalSpeech() {
        for (kind in listOf("debit", "credit")) {
            val practice = preparePractice(kind)
            val link = if (kind == "debit") "to" else "from"
            val reading = readPractice(kind, "Kite Practice Bank $kind 12.34 $link Invented Person balance 100 end")
            assertEquals("1234", reading.obj("fields").str("amount"))
            assertEquals("10000", reading.obj("fields").str("balance"))
            assertEquals(false, reading.bool("observedSource"))
            assertEquals(array(listOf(obj("phrase" to "sender", "value" to "Kite Practice Bank"),
                obj("phrase" to if (kind == "debit") "money-left" else "money-in", "slot" to "amount", "value" to "1234"),
                obj("phrase" to "other-party", "value" to "the other party"))), reading["events"])
            assertFalse(practice.toString().contains("Invented Person"))
            assertFalse(practice.containsKey("trusted"))
            assertFalse(practice.containsKey("count"))
            rejects("practice-isolation") { installFrame(practice) }
            assertEquals(reading, readPractice(kind, utf8("Kite Practice Bank $kind 12.34 $link Invented Person balance 100 end")))
        }
        rejects("practice") { preparePractice("reversal") }
        rejects("practice") { readPractice("reversal", "ordinary message") }
        rejects("prefix") { readPractice("credit", "Real Bank credit 10 from Ada balance 100 end") }
        rejects("typing") { readPractice("credit", "Kite Practice Bank credit bad from Ada balance 100 end") }
    }

    @Test
    fun practiceCannotEnterProductionThroughTeachingOrConfirmation() {
        for (bank in listOf("Marra Practice Bank", "Kite Practice Bank", "Cedar Practice Bank")) {
            val input = teachingInput().let { original ->
                patch(original, "samples" to original.array("samples").map { element ->
                    val sample = element.jsonObject
                    patch(sample, "text" to sample.str("text").replace("Public bank posted", bank))
                })
            }
            rejects("practice-isolation") { prepareTeaching(input) }
            rejects("practice-isolation") { prepareConfirmation(patch(input, "source" to obj("kind" to "paste"), "existingHash" to "A".repeat(64))) }
            val anchors = listOf("$bank credit ", " from ", " balance ", " end")
            rejects("practice-isolation") { installed(anchors, patch(debitTyping, "direction" to "credit")) }
        }
    }

    @Test
    fun otpQuarantinePrecedesPracticeKindAndMalformedBody() {
        for (flag in listOf("otpSignal", "uncertainCode", "redacted")) {
            rejects("otp") { readPractice("bad", "\ud800", obj(flag to true)) }
            rejects("otp") { readPractice("bad", byteArrayOf(0xc0.toByte()), obj(flag to true)) }
        }
        rejects("otp") { readPractice("bad", "Your code is 123456") }
    }

    @Test
    fun pastedCaveatCannotBeUpgradedBySuppliedFieldsOrVerification() {
        val expected = array(listOf(obj("phrase" to "pasted-message", "value" to "This message was pasted. Its sender cannot be checked."), obj("phrase" to "private-message")))
        val base = obj("source" to obj("kind" to "paste"), "text" to "Kite Bank credit 10 from Ada balance 100 end", "verified" to true,
            "sender" to "Spoofed", "kind" to "credit", "fields" to patch(emptyFields("credit"), "amount" to "123456"), "action" to "balance-tap")
        assertEquals(expected, pastedSpeechEvents(base))
        assertEquals(array(listOf(obj("phrase" to "secret-code", "value" to "Secret code. Tell no one."))), pastedSpeechEvents(patch(base, "text" to "Your code is 123456")))
        for (flag in listOf("otpSignal", "uncertainCode")) {
            assertEquals(array(listOf(obj("phrase" to "secret-code", "value" to "Secret code. Tell no one."))), pastedSpeechEvents(obj("source" to obj("kind" to "paste"), flag to true, "text" to obj())))
        }
        assertEquals(array(listOf(obj("phrase" to "private-message"))), pastedSpeechEvents(obj("source" to obj("kind" to "paste"), "redacted" to true, "text" to "\ud800")))
        rejects("input") { pastedSpeechEvents(obj("source" to obj("kind" to "paste"))) }
        rejects("normalized-limit") { pastedSpeechEvents(obj("source" to obj("kind" to "paste"), "text" to "")) }
        rejects("decode") { pastedSpeechEvents(obj("source" to obj("kind" to "paste"), "text" to "\ud800")) }
    }
}
