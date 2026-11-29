package marra

import kotlinx.serialization.json.*

fun preparePractice(kind: String): JsonObject {
    if (kind !in listOf("debit", "credit")) reject("practice")
    val anchors =
        listOf("Kite Practice Bank $kind ", if (kind == "debit") " to " else " from ", " balance ", " end")
    val typing =
        obj(
            "version" to "TYPING-A",
            "direction" to kind,
            "moneyProfile" to "NGN_DOT",
            "slots" to listOf("amount", "counterparty", "balance"),
        )
    admit(anchors)
    validateTyping(typing, anchors.size - 1)
    assertSemanticEvidence(anchors, kind)
    assertKindEvidence(anchors, kind, typing)
    return obj(
        "practice" to true,
        "observedSource" to false,
        "bankName" to "Kite Practice Bank",
        "kind" to kind,
        "anchors" to anchors,
        "canonical" to serialize(anchors),
        "hash" to skeletonHash(anchors),
        "typing" to typing,
        "typingDigest" to typingDigest(typing),
        "steps" to listOf(
            obj("phrase" to if (kind == "debit") "money-left" else "money-in", "slot" to "amount"),
            obj("phrase" to "party-private", "slot" to "counterparty"),
            obj("phrase" to "balance-private", "slot" to "balance"),
        ),
    )
}

fun readPractice(kind: String, input: String, intake: JsonObject = obj()): JsonObject {
    if (!otpPolicy(intake).bool("teaching")) reject("otp")
    return readNormalizedPractice(kind, normalize(input), intake)
}

private fun readNormalizedPractice(kind: String, text: String, intake: JsonObject): JsonObject {
    if (!otpPolicy(JsonObject(intake + ("text" to j(text)))).bool("teaching")) reject("otp")
    val practice = preparePractice(kind)
    val result = scan(practice.strings("anchors"), text, practice.obj("typing"))
    val events =
        speechEvents(
            obj(
                "kind" to kind,
                "fields" to result["fields"],
                "verified" to true,
                "sender" to practice["bankName"],
                "action" to "arrival",
                "offlineNameVoice" to false,
                "reading" to obj("steps" to practice["steps"]),
            )
        )
    return obj(
        "practice" to true,
        "observedSource" to false,
        "hash" to practice["hash"],
        "captures" to result["captures"],
        "fields" to result["fields"],
        "events" to events,
    )
}

fun readPractice(kind: String, input: ByteArray, intake: JsonObject = obj()): JsonObject {
    if (!otpPolicy(intake).bool("teaching")) reject("otp")
    return readNormalizedPractice(kind, normalize(input), intake)
}
