package xyz.marra.android.setup

import org.junit.Assert.*
import org.junit.Test

class VoiceApprovalTest {
    @Test fun acceptsOnlyClearAffirmative() {
        assertTrue(isExplicitApproval(listOf("yes"), floatArrayOf(0.95f)))
        assertTrue(isExplicitApproval(listOf(" Yes ", "YES"), floatArrayOf(0.8f, 0.7f)))
        assertTrue(isExplicitApproval(listOf("Yes "), floatArrayOf(0.9f)))
        assertTrue(isExplicitApproval(listOf("yes"), floatArrayOf(1f)))
    }
    @Test fun acceptsClearTopCandidateWithNonNegativeAlternatives() {
        assertTrue(isExplicitApproval(listOf("yes", "yeah"), floatArrayOf(0.95f)))
        assertTrue(isExplicitApproval(listOf("yes", "yes please"), floatArrayOf(0.95f, 0.1f)))
    }
    @Test fun refusesEveryExactNegationAtAnyRank() {
        for (negation in listOf("no", "nope", "not", "don't", "do not", "stop", "cancel")) {
            val normalized = " ${negation.uppercase()} "
            assertFalse(negation, isExplicitApproval(listOf(normalized, "yes"), floatArrayOf(0.95f)))
            assertFalse(negation, isExplicitApproval(listOf("yes", normalized), floatArrayOf(0.95f)))
            assertFalse(negation, isExplicitApproval(listOf("yes", "yeah", normalized), floatArrayOf(0.95f)))
        }
    }
    @Test fun refusesTheWordNoInAnyAlternative() {
        for (alternative in listOf("yes no", "NO!", "yes, no thanks", "no-one", "say (no)")) {
            assertFalse(alternative, isExplicitApproval(listOf("yes", alternative), floatArrayOf(0.95f)))
            assertFalse(alternative, isExplicitApproval(listOf("yes", "yeah", alternative), floatArrayOf(0.95f)))
        }
    }
    @Test fun refusesANegationWordAnywhereInAnAlternativeLikeTheWebReader() {
        for (alternative in listOf("not now", "stop it", "cancel that", "do  not", "DON’T", "nah"))
            assertFalse(alternative, isExplicitApproval(listOf("yes", alternative), floatArrayOf(0.95f)))
    }
    @Test fun doesNotTreatNoInsideAnotherWordAsANegation() {
        for (alternative in listOf("nobody", "unknown", "noteworthy", "snow"))
            assertTrue(alternative, isExplicitApproval(listOf("yes", alternative), floatArrayOf(0.95f)))
    }
    @Test fun refusesNegativeAmbiguousAndQuotedAffirmative() {
        listOf("no", "yes no", "not yes", "say yes", "yesterday", "yes please", "I said yes", "").forEach {
            assertFalse(isExplicitApproval(listOf(it), floatArrayOf(1f)))
        }
        assertFalse(isExplicitApproval(listOf("yes", "no"), floatArrayOf(0.9f, 0.1f)))
        assertFalse(isExplicitApproval(listOf("no", "yes"), floatArrayOf(0.95f)))
        assertFalse(isExplicitApproval(listOf("yeah", "yes"), floatArrayOf(0.95f)))
        assertFalse(isExplicitApproval(listOf("yes please", "yes"), floatArrayOf(0.95f)))
    }
    @Test fun refusesMissingLowOrNonFiniteConfidence() {
        assertFalse(isExplicitApproval(listOf("yes"), null))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf()))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(0.79f)))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(Float.NaN)))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(Float.POSITIVE_INFINITY)))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(Float.NEGATIVE_INFINITY)))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(-0.1f)))
        assertFalse(isExplicitApproval(listOf("yes"), floatArrayOf(1.1f)))
        assertFalse(isExplicitApproval(emptyList(), floatArrayOf(1f)))
    }
}
