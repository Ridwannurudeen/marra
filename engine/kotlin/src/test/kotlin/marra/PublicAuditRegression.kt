package marra

import kotlinx.serialization.json.*
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test

class PublicAuditRegression {
    @Test
    fun everyFixedPublicWordRemainsValid() {
        val tokens = array(PUBLIC_WORDS.mapIndexed { id, text -> obj("id" to id, "text" to text,
            "occurrences" to listOf(obj("sampleIndex" to 0, "tokenIndex" to id, "start" to id, "end" to id + 1))) })
        assertEquals(emptyList<Int>(), auditLiterals(tokens))
    }

    @Test
    fun verifiedInstitutionRequiresAdjacencyInEverySample() {
        val contiguous = listOf(10, 20, 30, 40).map { "Vezqari Bank debit $it end" }
        assertEquals(listOf("Vezqari Bank debit ", " end"), buildStructure(contiguous, listOf("Vezqari Bank")).strings("anchors"))
        val separated = listOf(10, 20, 30, 40).map { "Vezqari $it Bank debit 100 end" }
        assertFalse(buildStructure(separated, listOf("Vezqari Bank")).strings("anchors").any { "Vezqari" in it })
        rejects("optional-gap") {
            buildStructure(listOf("Vezqari Ada Bank debit 10 end", "Vezqari Bank debit 20 end", "Vezqari Bank debit 30 end", "Vezqari Bank debit 40 end"), listOf("Vezqari Bank"))
        }
    }

    @Test
    fun unknownConstantsAreAlwaysBlanked() {
        val samples = listOf(10, 20, 30, 40).map { "Account debit $it holder Neruli branch Taluvin mystery end" }
        val built = buildStructure(samples)
        assertFalse(built.strings("anchors").any { "Neruli" in it || "Taluvin" in it || "mystery" in it })
    }

    @Test
    fun foldedLabelsAndPunctuationRemainPublic() {
        val samples = listOf(10, 20, 30, 40).map { "COMPTE: Référence Montant Crédité $it Solde disponible fin" }
        assertEquals(listOf("COMPTE: Référence Montant Crédité ", " Solde disponible fin"), buildStructure(samples).strings("anchors"))
    }

    @Test
    fun unknownOnlyAnchorsCannotBeAdmitted() {
        val built = buildStructure(listOf(10, 20, 30, 40).map { "Neruli Taluvin $it Qelvorie" })
        rejects("grammar") { admit(built.strings("anchors")) }
    }

    @Test
    fun copiedValueVetoTrimsPunctuationAndRefusesPartlyRetainedName() {
        for (name in listOf("Ada,", "(Ada)", "«ADA»", "\uD800\uDD00Ada\uD800\uDD00")) {
            rejects("copied-value") {
                enforceCopiedValueVeto(listOf("Public $name ", " end"), array(listOf(obj("slot" to "holderName", "surface" to "Ada"))), "NONE")
            }
        }
        rejects("copied-value") {
            enforceCopiedValueVeto(listOf("Dear «Neruli Vosken,» Public debit ", " end"), array(listOf(obj("slot" to "holderName", "surface" to "NERULI VOSKEN"))), "NONE")
        }
        for (name in listOf("\$Ada", "Ada's", "Adaline")) {
            enforceCopiedValueVeto(listOf("Public $name ", " end"), array(listOf(obj("slot" to "holderName", "surface" to "Ada"))), "NONE")
        }
        rejects("copied-value") {
            dispatch(fixture("PUBLIC-AUDIT", "partly-retained-name-Marie-Le-Gall"))
        }
    }
}
