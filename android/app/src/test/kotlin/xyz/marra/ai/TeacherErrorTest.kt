package xyz.marra.ai

import org.junit.Assert.*
import org.junit.Test

class TeacherErrorTest {
    @Test fun debugStatusNamesEveryStageAndCheck() {
        for (stage in TeacherError.Stage.entries) {
            val error = TeacherError(TeacherError.Reason.RESPONSE, stage, validationCheck = "response-keys")
            assertEquals("Stopped: RESPONSE (${stage.name}/response-keys). Review setup and try again.", error.statusMessage(true))
        }
    }

    @Test fun releaseStatusIsUnchangedForEveryReasonAndStage() {
        for (reason in TeacherError.Reason.entries) for (stage in TeacherError.Stage.entries) {
            val error = TeacherError(reason, stage, validationCheck = "response-keys")
            assertEquals("Stopped: ${reason.name}. Review setup and try again.", error.statusMessage(false))
        }
    }

    @Test fun absentCheckShowsStageOnly() {
        val error = TeacherError(TeacherError.Reason.TIMEOUT, TeacherError.Stage.ENGINE)
        assertEquals("Stopped: TIMEOUT (ENGINE). Review setup and try again.", error.statusMessage(true))
    }

    @Test fun absentStageRetainsExistingMessage() {
        val error = TeacherError(TeacherError.Reason.UNAVAILABLE)
        assertEquals("Stopped: UNAVAILABLE. Review setup and try again.", error.statusMessage(true))
    }

    @Test fun statusAndExceptionMessageExcludeCopiedValuesAndCauseText() {
        val error = TeacherError(TeacherError.Reason.RESPONSE, TeacherError.Stage.VALIDATION,
            IllegalArgumentException("FictionalCopiedValue"), "account", "FictionalCopiedValue", "surface-not-in-text")
        assertEquals("RESPONSE", error.message)
        for (debug in listOf(true, false)) {
            assertFalse(error.statusMessage(debug).contains("FictionalCopiedValue"))
            assertFalse(error.statusMessage(debug).contains("account"))
        }
    }
}
