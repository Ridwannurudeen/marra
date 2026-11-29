package xyz.marra.android

import kotlinx.serialization.json.*
import marra.*
import xyz.marra.android.data.ReadingTarget
import xyz.marra.protocol.*

internal object ReadingLaneFixture {
    const val modelKey = "gemini-nano-stable-a"
    val memberA = googleMember("fictional-vezqari")
    val memberB = googleMember("fictional-qelvorie")
    val timestamp = obj("\$timestamp" to obj("seconds" to 1800000000L, "nanoseconds" to 0))
    val anchors = listOf("Kopa Bank transaction debit ", " to ", " balance ", " end")
    val hash = skeletonHash(anchors)
    val typing = obj("version" to "TYPING-A", "direction" to "debit", "moneyProfile" to "NGN_DOT",
        "slots" to listOf("amount", "counterparty", "balance"))
    val model = obj("provider" to "google-ai", "modelName" to "nano-fixture", "modelVersion" to "nano-fixture-a",
        "requestedTemperature" to 0, "temperatureZeroVerified" to true, "enabled" to true,
        "checkedAt" to timestamp, "gateDigest" to "C".repeat(64))
    val context = obj("skeleton" to serialize(anchors), "hash" to hash, "typingDigest" to typingDigest(typing),
        "model" to modelContext(modelKey, model))
    val payload = composeReading(obj("kind" to "debit", "feeMode" to "none"), typing, context)
    val digest = readingDigest(payload, typing, context)
    val plan = obj("readingDigest" to digest, "typingDigest" to typingDigest(typing), "kind" to "debit",
        "effect" to "debit", "feeMode" to "none")
    val record = obj("status" to "confirmed", "digest" to digest, "payload" to payload,
        "canonical" to readingCanonical(payload, typing, context), "proposerTag" to "A".repeat(64),
        "createdAt" to timestamp, "confirmation" to obj("accountTag" to "B".repeat(64), "digest" to digest,
            "promptVersion" to "explain-a", "modelKey" to modelKey, "modelVersion" to "nano-fixture-a",
            "temperature" to 0, "confirmedAt" to timestamp))
    val contracts = obj("version" to "contracts-a", "canonicalVersion" to "MARRA-A", "unicodeVersion" to "UNICODE-FIFTEEN-ONE",
        "lexiconVersion" to "LEXICON-A", "typingVersion" to "TYPING-A", "promptVersion" to "explain-a",
        "phrasebookVersion" to "PHRASEBOOK-A", "libraryRevision" to "library-a", "us" to US, "rs" to RS,
        "languages" to SetupQr.languages, "modelKey" to modelKey, "verifiedSenderNames" to obj("sms-id:KOPA" to listOf("Kopa Bank")),
        "readingKinds" to listOf("credit", "debit", "failed", "fee", "loan_due", "reversal", "token").associateWith { obj() })
    val source = obj("kind" to "sms", "originatingAddress" to "KOPA", "originProof" to "receiver")
    const val text = "Kopa Bank transaction debit NGN1200 to Vezqari balance NGN9000 end"

    fun parent(supporters: Int = 0): JsonObject {
        val pair = senderDigest("sms-id:KOPA") + ":" + digest
        return obj("revealed" to true, "trusted" to true, "teacherCount" to 2,
            "anchors" to anchors, "canonical" to serialize(anchors), "typing" to wireTyping(typing),
            "typeSupport" to obj(typingDigest(typing) to 2),
            "senderSupport" to if (supporters == 0) obj() else obj(pair to supporters),
            "senderPlans" to if (supporters == 0) obj() else obj(pair to plan))
    }

    fun target(member: String = memberA, blind: JsonObject? = null, hasOwnProposal: Boolean = false) =
        ReadingTarget(hash, parent(), model, member, blind, hasOwnProposal)
}
