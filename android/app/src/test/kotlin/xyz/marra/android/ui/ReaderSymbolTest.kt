package xyz.marra.android.ui

import org.junit.Assert.assertEquals
import org.junit.Test
import xyz.marra.device.ReaderResult

class ReaderSymbolTest {
    @Test fun readyAndIdleUseTheSpeakerWithoutImplyingMoneyMoved() {
        assertEquals(ReaderSymbol.SPEAKER, readerSymbol(null, voiceReady = true))
        assertEquals(ReaderSymbol.SPEAKER, readerSymbol(ReaderResult("private"), voiceReady = true))
    }

    @Test fun missingOfflineVoiceNeverShowsTheSpeaker() {
        assertEquals(ReaderSymbol.SOUND_OFF, readerSymbol(null, voiceReady = false))
        assertEquals(ReaderSymbol.SOUND_OFF, readerSymbol(ReaderResult("matched", "credit"), voiceReady = false))
        assertEquals(ReaderSymbol.SOUND_OFF, readerSymbol(ReaderResult("private"), voiceReady = false))
    }

    @Test fun cautionAndSecretTakePrecedenceOverMoneyDirection() {
        val credit = ReaderResult("matched", "credit")
        assertEquals(ReaderSymbol.INCOMING, readerSymbol(credit, voiceReady = true))
        assertEquals(ReaderSymbol.OUTGOING, readerSymbol(credit.copy(kind = "debit"), voiceReady = true))
        assertEquals(ReaderSymbol.OUTGOING, readerSymbol(credit.copy(kind = "fee"), voiceReady = true))
        assertEquals(ReaderSymbol.CAUTION, readerSymbol(credit.copy(warnings = listOf("balance-mismatch")), voiceReady = true))
        assertEquals(ReaderSymbol.LOCK, readerSymbol(ReaderResult("secret"), voiceReady = false))
    }

    @Test fun failedReversedAndNonPaymentAlertsNeverShowMoneyLeaving() {
        for (kind in listOf("failed", "reversal", "loan_due", "token")) {
            assertEquals(kind, ReaderSymbol.ENVELOPE, readerSymbol(ReaderResult("matched", kind), voiceReady = true))
        }
    }
}
