package xyz.marra.android.data

import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test
import xyz.marra.protocol.*

class ReadingProtocolTest {
    private val member = googleMember("fictional-reading-helper")
    private val timestamp = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private val model = obj("provider" to "google-ai", "modelName" to "gemini-nano-fixture", "modelVersion" to "fixture-a", "requestedTemperature" to 0,
        "temperatureZeroVerified" to true, "enabled" to true, "checkedAt" to timestamp, "gateDigest" to "C".repeat(64))
    private val anchors = listOf("Kopa Bank transaction debit ", " to ", " balance ", " end")
    private val hash = skeletonHash(anchors)
    private val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "balance"))
    private val wire = wireTyping(typing)
    private val parent = obj("revealed" to true, "trusted" to true, "teacherCount" to 2, "canonical" to serialize(anchors), "anchors" to anchors,
        "typing" to wire, "typeSupport" to obj(wire.str("digest") to 2), "senderSupport" to obj(), "senderPlans" to obj())
    private val contracts = obj("version" to "contracts-a", "canonicalVersion" to "MARRA-A", "unicodeVersion" to "UNICODE-FIFTEEN-ONE", "lexiconVersion" to "LEXICON-A",
        "typingVersion" to "TYPING-A", "promptVersion" to "explain-a", "phrasebookVersion" to "PHRASEBOOK-A", "libraryRevision" to "library-a", "us" to US, "rs" to RS,
        "languages" to SetupQr.languages, "modelKey" to "gemini-nano-stable-a", "verifiedSenderNames" to obj(),
        "readingKinds" to listOf("credit", "debit", "failed", "fee", "loan_due", "reversal", "token").associateWith { obj() })
    private val security = obj("version" to "security-a", "writesEnabled" to true)
    private val blind = obj("digest" to "D".repeat(64), "accountTag" to "E".repeat(64), "createdAt" to timestamp)

    private fun records(): Map<String, JsonObject?> = mapOf("templates/$hash" to parent, teacherPath(hash, member) to obj("withdrawn" to false),
        "settings/contracts" to contracts, "settings/security" to security, "models/gemini-nano-stable-a" to model,
        "readings/$hash/confirmations/$member" to blind)
    private fun target() = ReadingTarget(hash, parent, model, member, blind)
    private fun context() = obj("hash" to hash, "typingDigest" to wire.str("digest"), "model" to modelContext("gemini-nano-stable-a", model))
    private fun confirmed(kind: String = "debit"): JsonObject {
        val payload = obj("version" to "READING-A", "hash" to hash, "typingDigest" to wire.str("digest"), "promptVersion" to "explain-a",
            "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "gemini-nano-stable-a", "modelVersion" to "fixture-a", "temperature" to 0,
            "kind" to kind, "effect" to "debit", "feeMode" to "none", "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount")),
            "tariffId" to "none", "tariffPage" to 0)
        val digest = readingDigest(payload, typing, context())
        return obj("status" to "confirmed", "digest" to digest, "proposerTag" to "A".repeat(64), "createdAt" to timestamp,
            "confirmation" to obj("accountTag" to "B".repeat(64), "digest" to digest, "promptVersion" to "explain-a", "modelKey" to "gemini-nano-stable-a",
                "modelVersion" to "fixture-a", "temperature" to 0, "confirmedAt" to timestamp), "payload" to payload,
            "canonical" to readingCanonical(payload, typing, context()))
    }

    @Test fun releasedTypedTemplateCanGenerateBeforeAnySenderBallotsExist() {
        val loaded = readingTargetFromRecords(hash, member, records())
        assertEquals(target(), loaded)
        assertEquals(typing, validateReadingTarget(loaded))
        assertTrue(loaded.parent.obj("senderSupport").isEmpty())
    }

    @Test fun absentBlindIsAllowedBeforeTheFirstConfirmation() {
        assertNull(readingTargetFromRecords(hash, member, records() + ("readings/$hash/confirmations/$member" to null)).blind)
    }

    @Test fun ownProposalGuardUsesOnlyTheServerStoredSaltAndOwnerProposalExistence() {
        val salt = "F".repeat(64)
        val path = "readings/$hash/proposals/${saltedAccountTag(hash, member, salt)}"
        val current = records() + ("usage/$member" to obj("tagSalt" to salt)) + (path to obj())
        assertTrue(readingTargetFromRecords(hash, member, current).hasOwnProposal)
        assertFalse(readingTargetFromRecords(hash, member, current + (path to null)).hasOwnProposal)
        assertFalse(readingTargetFromRecords(hash, member, records() + ("usage/$member" to null)).hasOwnProposal)
    }

    @Test fun ownProposalLookupCannotBeSkippedOrUseANewSaltWhenUsageAlreadyExists() {
        val current = records() + ("usage/$member" to obj("tagSalt" to "F".repeat(64)))
        assertThrows(IllegalArgumentException::class.java) { readingTargetFromRecords(hash, member, current) }
        assertThrows(UsageMigrationRequired::class.java) {
            readingTargetFromRecords(hash, member, records() + ("usage/$member" to obj("used" to 1)))
        }
    }

    @Test fun ownProposalReadRefusesInactiveTeachersBeforeRequestingTheOwnerOnlyPath() = runTest {
        for (teacher in listOf(null, obj("withdrawn" to true), obj())) {
            val paths = mutableListOf<String>()
            val current = records() + (teacherPath(hash, member) to teacher) + ("usage/$member" to obj("tagSalt" to "F".repeat(64)))
            val error = runCatching { loadOwnReadingProposal(hash, member, current) { path -> paths += path; null } }.exceptionOrNull()
            assertTrue("Inactive teacher requested $paths", paths.isEmpty())
            assertTrue(error is ActiveReadingTeacherRequired)
            assertEquals("Active teacher required", error?.message)
        }
    }

    @Test fun inactiveTeacherRefusalPrecedesUsageSaltMigration() = runTest {
        val current = records() + (teacherPath(hash, member) to null) + ("usage/$member" to obj("used" to 1))
        val error = runCatching { loadOwnReadingProposal(hash, member, current) { error("Owner-only read must not run") } }.exceptionOrNull()
        assertTrue(error is ActiveReadingTeacherRequired)
        assertEquals("Active teacher required", error?.message)
    }

    @Test fun activeTeacherProposalLookupUsesTheStoredSaltAndSkipsAbsentUsage() = runTest {
        val salt = "F".repeat(64)
        val path = "readings/$hash/proposals/${saltedAccountTag(hash, member, salt)}"
        val current = records() + ("usage/$member" to obj("tagSalt" to salt))
        val paths = mutableListOf<String>()
        val proposal = obj("fixture" to true)
        val loaded = loadOwnReadingProposal(hash, member, current) { requested -> paths += requested; proposal }
        assertEquals(listOf(path), paths)
        assertEquals(current + (path to proposal), loaded)
        paths.clear()
        assertEquals(records(), loadOwnReadingProposal(hash, member, records()) { requested -> paths += requested; null })
        assertTrue(paths.isEmpty())
    }

    @Test fun targetRequiresActiveTeacherAndCurrentContributionSettings() {
        for ((path, value) in listOf(teacherPath(hash, member) to null, teacherPath(hash, member) to obj("withdrawn" to true),
            "settings/security" to JsonObject(security + obj("writesEnabled" to false)),
            "settings/contracts" to JsonObject(contracts + obj("modelKey" to "different-model")))) {
            assertThrows(path, IllegalArgumentException::class.java) { readingTargetFromRecords(hash, member, records() + (path to value)) }
        }
    }

    @Test fun targetRejectsUnreleasedUnlockedUntrustedOrCorruptTemplates() {
        val invalid = listOf(JsonObject(parent + obj("revealed" to false)), JsonObject(parent + obj("typing" to null)),
            JsonObject(parent + obj("trusted" to false)), JsonObject(parent + obj("canonical" to "corrupt")),
            JsonObject(parent + obj("typeSupport" to obj(wire.str("digest") to 1))),
            JsonObject(parent + obj("typeSupport" to obj(wire.str("digest") to 3))))
        for (value in invalid) assertThrows(Exception::class.java) { validateReadingTarget(target().copy(parent = value)) }
    }

    @Test fun targetRejectsInvalidMemberModelAndBlindEvidence() {
        assertThrows(IllegalArgumentException::class.java) { validateReadingTarget(target().copy(member = "not-a-member")) }
        for (value in listOf(JsonObject(model + obj("enabled" to false)), JsonObject(model + obj("temperatureZeroVerified" to false)),
            JsonObject(model + obj("requestedTemperature" to 1)), JsonObject(model + obj("gateDigest" to "invalid")))) {
            assertThrows(IllegalArgumentException::class.java) { validateReadingTarget(target().copy(modelManifest = value)) }
        }
        for (value in listOf(JsonObject(blind + obj("digest" to "invalid")), JsonObject(blind + obj("createdAt" to null)),
            JsonObject(blind + obj("payload" to obj())))) {
            assertThrows(IllegalArgumentException::class.java) { validateReadingTarget(target().copy(blind = value)) }
        }
    }

    @Test fun targetRejectsValuesEvenWhenCanonicalAndHashAgree() {
        val numbered = listOf("Kopa Bank debit 12345 ", " to ", " balance ", " end")
        val canonical = HEADER + numbered.joinToString(US)
        val invalid = JsonObject(parent + obj("canonical" to canonical, "anchors" to numbered))
        assertThrows(Exception::class.java) { validateReadingTarget(target().copy(hash = sha256(canonical), parent = invalid)) }
    }

    @Test fun confirmedServerRecordProducesSenderPlanWithoutCircularSenderQuorum() {
        val record = confirmed()
        assertEquals(obj("readingDigest" to record.str("digest"), "typingDigest" to wire.str("digest"), "kind" to "debit", "effect" to "debit", "feeMode" to "none"),
            confirmedSenderPlan(target(), record))
    }

    @Test fun senderPlanRejectsTamperedCanonicalDigestPayloadAndConfirmation() {
        val record = confirmed()
        val invalid = listOf(JsonObject(record + obj("canonical" to "corrupt")), JsonObject(record + obj("digest" to "D".repeat(64))),
            JsonObject(record + obj("payload" to JsonObject(record.obj("payload") + obj("modelVersion" to "rotated")))),
            JsonObject(record + obj("confirmation" to JsonObject(record.obj("confirmation") + obj("accountTag" to "A".repeat(64))))))
        for (value in invalid) assertThrows(Exception::class.java) { confirmedSenderPlan(target(), value) }
        assertThrows(Exception::class.java) { confirmedSenderPlan(target().copy(modelManifest = JsonObject(model + obj("modelVersion" to "rotated"))), record) }
    }

    @Test fun senderPlanRejectsCryptographicallyConsistentButUnsupportedKindEvidence() {
        val record = confirmed()
        val payload = JsonObject(record.obj("payload") + obj("kind" to "reversal", "steps" to listOf(obj("phrase" to "reversal", "slot" to "amount"))))
        val digest = readingDigest(payload, typing, context())
        val invalid = JsonObject(record + obj("digest" to digest, "payload" to payload, "canonical" to readingCanonical(payload, typing, context()),
            "confirmation" to JsonObject(record.obj("confirmation") + obj("digest" to digest))))
        assertThrows(Exception::class.java) { confirmedSenderPlan(target(), invalid) }
    }

    @Test fun senderWriteRevalidatesEnabledModelRecordAndPlanInsideComposition() {
        val record = confirmed()
        val plan = confirmedSenderPlan(target(), record)
        val path = "readings/$hash/confirmed/${record.str("digest")}"
        val state = ProtocolState(member, timestamp, parent = parent,
            teacher = obj("source" to "listener", "withdrawn" to false, "typeVote" to wire, "senderVote" to null), tagSalt = "F".repeat(64))
        val current = records() + (path to record)
        assertEquals(3, composeReadingSenderVote(hash, "sms-id:KOPA", plan, state, current).size)
        val invalidRecords = listOf(
            current + ("models/gemini-nano-stable-a" to JsonObject(model + obj("modelVersion" to "rotated"))),
            current + ("models/gemini-nano-stable-a" to JsonObject(model + obj("enabled" to false))),
            current + ("settings/contracts" to JsonObject(contracts + obj("modelKey" to "other-model"))),
            current + (path to JsonObject(record + obj("canonical" to "corrupt"))),
        )
        for (value in invalidRecords) assertThrows(Exception::class.java) { composeReadingSenderVote(hash, "sms-id:KOPA", plan, state, value) }
        assertThrows(Exception::class.java) { composeReadingSenderVote(hash, "sms-id:KOPA", JsonObject(plan + obj("kind" to "reversal")), state, current) }
    }

    @Test fun proposalPagesValidateTagsAndTimestampsAndAdvanceAtFifty() {
        val documents = (1..50).map { "%064X".format(it) to obj("createdAt" to timestamp) }
        val page = validatedReadingPage(hash, "proposalTags", documents, null)
        assertEquals(documents, page.items)
        assertEquals(documents.last().first, page.cursor)
        assertNull(validatedReadingPage(hash, "proposalTags", documents.take(49), null).cursor)
        assertThrows(IllegalArgumentException::class.java) { validatedReadingPage(hash, "proposalTags", listOf("invalid" to obj("createdAt" to timestamp)), null) }
        assertThrows(IllegalArgumentException::class.java) { validatedReadingPage(hash, "proposalTags", listOf("A".repeat(64) to obj("createdAt" to null)), null) }
    }

    @Test fun pagesRejectDuplicateReversedStaleAndOversizedResults() {
        val first = "A".repeat(64) to obj("createdAt" to timestamp)
        val second = "B".repeat(64) to obj("createdAt" to timestamp)
        for ((documents, cursor) in listOf(listOf(first, first) to null, listOf(second, first) to null, listOf(first) to first.first,
            List(51) { first } to null)) {
            assertThrows(IllegalArgumentException::class.java) { validatedReadingPage(hash, "proposalTags", documents, cursor) }
        }
    }

    @Test fun confirmedPagesBindEachServerDocumentIdToItsPayloadAndProof() {
        val record = confirmed()
        assertEquals(listOf(record.str("digest") to record), validatedReadingPage(hash, "confirmed", listOf(record.str("digest") to record), null).items)
        assertThrows(IllegalArgumentException::class.java) { validatedReadingPage(hash, "confirmed", listOf("D".repeat(64) to record), null) }
        assertThrows(IllegalArgumentException::class.java) { validatedReadingPage("D".repeat(64), "confirmed", listOf(record.str("digest") to record), null) }
    }
}
