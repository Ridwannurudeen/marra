package xyz.marra.protocol

import kotlinx.serialization.json.*
import marra.*
import org.junit.Assert.*
import org.junit.Test

class ProtocolTest {
    private val anchors = listOf("Kite Bank transaction debit ", " to ", " balance ", " end")
    private val hash = skeletonHash(anchors)
    private val plan = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT", "slots" to listOf("amount", "counterparty", "balance"))
    private val now = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    private val salt = "000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F"
    private fun state(uid: String = "teacher-one", parent: JsonObject? = null, teacher: JsonObject? = null, used: Int = 0) = ProtocolState(googleMember(uid), now, used, parent, teacher, salt)
    private fun teacher(uid: String = "teacher-one") = composeCommit(hash, "listener", null, true, state(uid))[1].data
    private fun parent() = composeCommit(hash, "listener", anchors, true, state("teacher-two", obj("revealed" to false, "teacherCount" to 1, "trusted" to false)))[0].data
    private fun ready(): JsonObject {
        val wire = wireTyping(plan)
        return JsonObject(parent() + obj("typing" to wire, "typeSupport" to obj(wire.str("digest") to 2)))
    }
    private fun reading() = obj("version" to "READING-A", "hash" to hash, "typingDigest" to typingDigest(plan), "promptVersion" to "explain-a",
        "phrasebookVersion" to "PHRASEBOOK-A", "modelKey" to "reviewed-model", "modelVersion" to "model-a", "temperature" to 0,
        "kind" to "debit", "effect" to "debit", "feeMode" to "none", "steps" to listOf(obj("phrase" to "money-left", "slot" to "amount"), obj("phrase" to "party-private", "slot" to "counterparty"), obj("phrase" to "balance-private", "slot" to "balance")), "tariffId" to "none", "tariffPage" to 0)
    private fun context() = obj("hash" to hash, "typingDigest" to typingDigest(plan), "model" to obj("key" to "reviewed-model", "modelVersion" to "model-a", "enabled" to true, "requestedTemperature" to 0, "temperatureZeroVerified" to true))
    private fun refuses(block: () -> Unit) { assertThrows(Exception::class.java, block) }

    @Test fun firstCommitContainsOnlyDigestAndNoSkeleton() {
        val batch = composeCommit(hash, "listener", anchors, true, state())
        assertEquals(3, batch.size)
        assertEquals(obj("revealed" to false, "teacherCount" to 1, "trusted" to false), batch[0].data)
        assertFalse(batch.toString().contains("Kite Bank"))
        assertEquals("commit", batch[2].data.str("action"))
    }
    @Test fun pasteCannotStart() { refuses { composeCommit(hash, "paste", anchors, true, state()) } }
    @Test fun auditRequired() { refuses { composeCommit(hash, "listener", anchors, false, state()) } }
    @Test fun duplicateAccountRefused() { refuses { composeCommit(hash, "listener", anchors, true, state(teacher = teacher())) } }
    @Test fun secondCommitAtomicallyRevealsCanonical() {
        val result = parent()
        assertTrue(result.bool("trusted")); assertEquals(2, result.int("teacherCount"))
        assertEquals(serialize(anchors), result.str("canonical"))
        assertEquals(anchors, result.strings("anchors"))
    }
    @Test fun secondCommitWrongPreimageRefused() { refuses { composeCommit("A".repeat(64), "listener", anchors, true, state(parent = obj("revealed" to false, "teacherCount" to 1))) } }
    @Test fun firstContributorAfterFullWithdrawalDoesNotRestoreTrust() {
        val withdrawnParent = JsonObject(parent() + obj("teacherCount" to 0, "trusted" to false))
        val batch = composeCommit(hash, "listener", anchors, true, state("new-teacher", withdrawnParent))
        assertEquals(1, batch[0].data.int("teacherCount"))
        assertFalse(batch[0].data.bool("trusted"))
    }
    @Test fun firstVoteDoesNotLock() {
        val batch = composeTypeVote(hash, plan, state(parent = parent(), teacher = teacher()))
        assertEquals(JsonNull, batch[0].data["typing"])
        assertEquals(1, batch[0].data.obj("typeSupport").int(typingDigest(plan)))
    }
    @Test fun secondVoteLocks() {
        val first = composeTypeVote(hash, plan, state(parent = parent(), teacher = teacher()))
        val second = composeTypeVote(hash, plan, state("teacher-two", first[0].data, teacher("teacher-two")))
        assertEquals(wireTyping(plan), second[0].data.obj("typing"))
        assertEquals(2, second[0].data.obj("typeSupport").int(typingDigest(plan)))
    }
    @Test fun immutableTypeVote() { refuses { composeTypeVote(hash, plan, state(parent = parent(), teacher = JsonObject(teacher() + obj("typeVote" to wireTyping(plan))))) } }
    @Test fun withdrawalUnchargesAndRevokesSupport() {
        val voted = composeTypeVote(hash, plan, state(parent = parent(), teacher = teacher()))
        val batch = composeWithdrawal(hash, state(parent = voted[0].data, teacher = voted[1].data))
        assertEquals(2, batch.size); assertFalse(batch[0].data.bool("trusted"))
        assertEquals(obj(), batch[0].data.obj("typeSupport")); assertTrue(batch[1].data.bool("withdrawn"))
    }
    @Test fun explicitLockUsesPriorBallot() {
        val parent = JsonObject(ready() + obj("typing" to null))
        val ballot = JsonObject(teacher() + obj("typeVote" to wireTyping(plan)))
        assertEquals(wireTyping(plan), composeLock(hash, state(parent = parent, teacher = ballot))[0].data.obj("typing"))
    }
    @Test fun quotaBoundary() {
        assertEquals(256, usageOperation(state(used = 255), "lock", "templates/$hash").data.int("used"))
        refuses { usageOperation(state(used = 256), "lock", "templates/$hash") }
    }
    @Test fun pathInjectionRefused() { refuses { ProtocolState("unsafe/path", now) }; refuses { teacherPath(hash, "unsafe/path") } }
    @Test fun readingProposalDoesNotRevealPayload() {
        val batch = composeProposal(hash, reading(), context(), state(parent = ready(), teacher = teacher()))
        assertEquals(3, batch.size); assertNull(batch[0].data["payload"])
        assertEquals(setOf("status", "digest", "proposerTag", "createdAt", "confirmation"), batch[0].data.keys)
        assertEquals("readings/$hash/proposalTags/${saltedAccountTag(hash, googleMember("teacher-one"), salt)}", batch[1].path)
        assertEquals(saltedAccountTag(hash, googleMember("teacher-one"), salt), batch[0].data.str("proposerTag"))
        assertTrue(batch.filterNot { it.path.startsWith("usage/") }.none { it.data.toString().contains(salt) })
    }
    @Test fun blindPrecedesIndependentReveal() {
        val s = state("teacher-two", ready(), teacher("teacher-two"))
        val blind = composeBlind(hash, reading(), context(), s)[0].data
        assertEquals(saltedAccountTag(hash, s.uid, salt), blind.str("accountTag"))
        val result = composeReveal(hash, saltedAccountTag(hash, googleMember("teacher-one"), salt), now, blind, reading(), context(), s)
        assertEquals(2, result.size); checkConfirmed(result[0].data, hash, readingDigest(reading(), plan, context()))
    }
    @Test fun sameAccountRevealRefused() {
        val s = state(parent = ready(), teacher = teacher())
        refuses { composeReveal(hash, saltedAccountTag(hash, s.uid, salt), now, composeBlind(hash, reading(), context(), s)[0].data, reading(), context(), s) }
    }
    @Test fun noBlindRevealRefused() { refuses { composeReveal(hash, "A".repeat(64), now, null, reading(), context(), state(parent = ready(), teacher = teacher())) } }
    @Test fun senderRequiresWinningListenerVote() {
        val s = state(parent = ready(), teacher = teacher())
        val senderPlan = obj("readingDigest" to readingDigest(reading(), plan, context()), "typingDigest" to typingDigest(plan), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        refuses { composeSenderVote(hash, "sms-id:KITE", senderPlan, obj("status" to "confirmed", "digest" to senderPlan["readingDigest"], "payload" to reading()), s) }
    }
    @Test fun libraryTamperedCanonicalRefused() { refuses { verifyPublicTemplate(hash, JsonObject(ready() + obj("canonical" to "tampered"))) } }
    @Test fun librarySelfConfirmationRefused() {
        val s = state("teacher-two", ready(), teacher("teacher-two"))
        val result = composeReveal(hash, saltedAccountTag(hash, googleMember("teacher-one"), salt), now, composeBlind(hash, reading(), context(), s)[0].data, reading(), context(), s)[0].data
        refuses { checkConfirmed(JsonObject(result + obj("proposerTag" to result.obj("confirmation")["accountTag"])), hash, result.str("digest")) }
    }
    @Test fun practiceVocabularyClosed() {
        assertEquals(3, composePractice("a".repeat(22), listOf("Kite Practice Bank debit ", " to ", " balance ", " end"), state()).size)
        refuses { composePractice("a".repeat(22), listOf("Kite Practice Bank debit Ada ", " to ", " balance ", " end"), state()) }
        refuses { validateClosedAnchors(listOf("Kite Bank dEbIt ", " to ", " balance ", " end"), listOf("Kite Bank")) }
    }
    @Test fun candidateRemainsRestricted() {
        val batch = composeCandidate("sms-id:KITE", anchors, plan, listOf("Kite Bank"), state())
        assertEquals("restricted", batch[0].data.str("status")); assertNull(batch[0].data["trusted"])
        assertEquals(saltedBehaviourTag(senderDigest("sms-id:KITE"), hash, state().uid, salt), batch[0].data.str("creatorTag"))
        assertFalse(batch[0].data.toString().contains(salt))
        refuses { composeBehaviour(senderDigest("sms-id:KITE"), hash, batch[0].data, plan, 4, state()) }
        val confirmed = composeBehaviour(senderDigest("sms-id:KITE"), hash, batch[0].data, plan, 4, state("teacher-two"))
        assertEquals(2, confirmed.size)
        assertEquals(saltedBehaviourTag(senderDigest("sms-id:KITE"), hash, state("teacher-two").uid, salt), confirmed[0].data.str("accountTag"))
        assertFalse(confirmed[0].data.toString().contains(salt))
    }
    @Test fun enrolAndWithdrawalComposeExactly() {
        val batch = composeEnrol("sms-id:KITE", state())
        assertEquals(2, batch.size)
        val withdrawn = composeWithdrawSender("sms-id:KITE", batch[0].data, state())
        assertEquals(1, withdrawn.size); assertTrue(withdrawn[0].data.bool("withdrawn"))
    }
    @Test fun winningSenderBindsExactConfirmedReadingAndSnapshot() {
        val s = state("teacher-two", ready(), teacher("teacher-two"))
        val record = composeReveal(hash, saltedAccountTag(hash, googleMember("teacher-one"), salt), now, composeBlind(hash, reading(), context(), s)[0].data, reading(), context(), s)[0].data
        val senderPlan = obj("readingDigest" to record["digest"], "typingDigest" to typingDigest(plan), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        val ballot = JsonObject(teacher() + obj("typeVote" to wireTyping(plan)))
        val first = composeSenderVote(hash, "sms-id:KITE", senderPlan, record, state(parent = ready(), teacher = ballot))[0].data
        val parent = composeSenderVote(hash, "sms-id:KITE", senderPlan, record, state("teacher-two", parent = first, teacher = JsonObject(teacher("teacher-two") + obj("typeVote" to wireTyping(plan)))))[0].data
        val entry = LibraryEntry(hash, parent, listOf(record), context())
        val snapshot = buildLibrarySnapshot("2026-11-22T00:00:00Z", listOf("en"), listOf(entry), mapOf("sms-id:KITE" to listOf("Kite Bank")))
        assertEquals("MARRA-READER-A", snapshot.str("version"))
        assertEquals(1, snapshot.array("templates").size)
        assertEquals(senderDigest("sms-id:KITE"), snapshot.array("bindings")[0].jsonObject.str("senderHash"))
        refuses { verifyLibraryEntry(hash, parent, emptyList(), context()) }
    }
    @Test fun registryRequiresRealTimestampAndEnabledZeroTemperature() {
        val manifest = obj("provider" to "google-ai", "modelName" to "gemini-reviewed", "modelVersion" to "model-a", "requestedTemperature" to 0,
            "temperatureZeroVerified" to true, "enabled" to true, "checkedAt" to now, "gateDigest" to "A".repeat(64))
        assertEquals("reviewed-model", modelContext("reviewed-model", manifest).str("key"))
        refuses { modelContext("reviewed-model", JsonObject(manifest + obj("checkedAt" to "yesterday"))) }
        refuses { modelContext("reviewed-model", JsonObject(manifest + obj("requestedTemperature" to 1))) }
    }
    @Test fun everyChargedUsageIncludesItsPrivateImmutableSalt() {
        assertTrue(usageOperation(state(), "lock", "templates/$hash").data.containsKey("tagSalt"))
    }
    @Test fun existingMembershipAndLockWritesLeaveSupportMapsUntouched() {
        val old = JsonObject(ready() + obj("typeSupport" to obj(typingDigest(plan) to 2, "A".repeat(64) to 2.0)))
        val commit = composeCommit(hash, "listener", null, true, state("new-member", old))[0]
        assertEquals(listOf(FieldUpdate(listOf("teacherCount"), JsonPrimitive(3))), commit.fieldUpdates)
        val unlocked = JsonObject(old + obj("typing" to null))
        val ballot = JsonObject(teacher() + obj("typeVote" to wireTyping(plan)))
        val lock = composeLock(hash, state(parent = unlocked, teacher = ballot))[0]
        assertEquals(listOf(FieldUpdate(listOf("typing"), wireTyping(plan))), lock.fieldUpdates)
    }
    @Test fun senderVoteAndLastWithdrawalUpdateOnlyTheOwnedPair() {
        val s = state("teacher-two", ready(), teacher("teacher-two"))
        val record = composeReveal(hash, saltedAccountTag(hash, googleMember("teacher-one"), salt), now, composeBlind(hash, reading(), context(), s)[0].data, reading(), context(), s)[0].data
        val senderPlan = obj("readingDigest" to record["digest"], "typingDigest" to typingDigest(plan), "kind" to "debit", "effect" to "debit", "feeMode" to "none")
        val pair = senderPair("sms-id:KITE", record.str("digest"))
        val other = senderPair("sms-id:OTHER", record.str("digest"))
        val old = JsonObject(ready() + obj("senderSupport" to obj(other to 2.0), "senderPlans" to obj(other to senderPlan)))
        val ballot = JsonObject(teacher() + obj("typeVote" to wireTyping(plan)))
        val vote = composeSenderVote(hash, "sms-id:KITE", senderPlan, record, state(parent = old, teacher = ballot))
        assertEquals(listOf(FieldUpdate(listOf("senderSupport", pair), JsonPrimitive(1)), FieldUpdate(listOf("senderPlans", pair), senderPlan)), vote[0].fieldUpdates)
        val withdrawal = composeWithdrawal(hash, state(parent = vote[0].data, teacher = vote[1].data))[0]
        assertTrue(withdrawal.fieldUpdates!!.contains(FieldUpdate(listOf("senderSupport", pair), null)))
        assertTrue(withdrawal.fieldUpdates!!.contains(FieldUpdate(listOf("senderPlans", pair), null)))
        assertFalse(withdrawal.fieldUpdates!!.any { it.path.last() == other })
        assertEquals(JsonPrimitive(2.0), withdrawal.data.obj("senderSupport")[other])
        val invalid = JsonObject(old + obj("senderSupport" to obj(other to 2.0, pair to 2.0)))
        val increment = composeSenderVote(hash, "sms-id:KITE", senderPlan, record, state(parent = invalid, teacher = ballot))
        assertEquals(JsonPrimitive(3), increment[0].data.obj("senderSupport")[pair])
        assertEquals(JsonPrimitive(2.0), increment[0].data.obj("senderSupport")[other])
    }
    @Test fun withdrawalWithoutBallotsDoesNotRewriteEitherSupportMap() {
        val old = JsonObject(ready() + obj("typeSupport" to obj(typingDigest(plan) to 2.0)))
        val withdrawal = composeWithdrawal(hash, state(parent = old, teacher = teacher()))
        assertEquals(listOf(FieldUpdate(listOf("teacherCount"), JsonPrimitive(1)), FieldUpdate(listOf("trusted"), JsonPrimitive(false))), withdrawal[0].fieldUpdates)
        assertEquals(listOf(FieldUpdate(listOf("withdrawn"), JsonPrimitive(true)), FieldUpdate(listOf("withdrawnAt"), now)), withdrawal[1].fieldUpdates)
    }
    @Test fun tariffCannotUseCredentialsOrNonHttps() {
        val manifest = obj("pdfUrl" to "https://public.example/tariff.pdf", "institution" to "Kite Bank", "senderKeys" to listOf("sms-id:KITE"), "pdfSha256" to "A".repeat(64), "pageCount" to 3, "verifiedAt" to now, "enabled" to true)
        assertEquals(3, tariffContext("tariff-a", manifest).int("pageCount"))
        refuses { tariffContext("tariff-a", JsonObject(manifest + obj("pdfUrl" to "https://user:pass@public.example/tariff.pdf"))) }
        refuses { tariffContext("tariff-a", JsonObject(manifest + obj("pdfUrl" to "http://public.example/tariff.pdf"))) }
    }
}
