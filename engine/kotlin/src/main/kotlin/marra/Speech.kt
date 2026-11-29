package marra

import kotlinx.serialization.json.*

/** The fee amount goes between the two sentences. Only a reviewed entry may be spoken. */
data class FeeDisclosure(val charged: String, val treatment: String, val reviewed: Boolean)

val FEE_MODE_UNCONFIRMED = mapOf(
    "en" to FeeDisclosure("A fee was charged.", "Whether it was added to the amount or included in it is not confirmed.", true),
    "ha" to FeeDisclosure("An caje kuɗin hidima.", "Ba a tabbatar ko an ƙara shi ko an haɗa shi cikin adadin ba.", false), // needs native check
    "sw" to FeeDisclosure("Ada imetozwa.", "Haijathibitishwa kama iliongezwa au ilijumuishwa.", false), // needs native check
    "hi" to FeeDisclosure("शुल्क लिया गया है।", "इसकी पुष्टि नहीं हुई है कि इसे अलग से जोड़ा गया था या राशि में शामिल किया गया था।", false), // needs native check
    "fr" to FeeDisclosure("Des frais ont été prélevés.", "Il n’est pas confirmé s’ils ont été ajoutés au montant ou inclus dans celui-ci.", false), // needs native check
)

fun pastedSpeechEvents(input: JsonObject): JsonArray {
    if ((input["source"] as? JsonObject)?.stringOrNull("kind") != "paste") reject("source")
    val signals =
        JsonObject(input.filterKeys { it in listOf("otpSignal", "uncertainCode", "redacted") })
    var policy = otpPolicy(signals)
    if (policy.bool("teaching"))
        policy = otpPolicy(JsonObject(signals + ("text" to j(input.str("text")))))
    if (policy.stringOrNull("phraseId") == "secret-code")
        return array(listOf(obj("phrase" to "secret-code", "value" to "Secret code. Tell no one.")))
    if (!policy.bool("teaching")) return array(listOf(obj("phrase" to "private-message")))
    return array(
        listOf(
            obj(
                "phrase" to "pasted-message",
                "value" to "This message was pasted. Its sender cannot be checked.",
            ),
            obj("phrase" to "private-message"),
        )
    )
}

fun speechEvents(input: JsonObject): JsonArray {
    val events = mutableListOf<JsonObject>()
    fun sender() {
        input
            .stringOrNull("sender")
            ?.takeIf { it.isNotEmpty() }
            ?.let { events += obj("phrase" to "sender", "value" to it) }
    }
    val kind = input.str("kind")
    if (kind == "otp" || input.bool("otpSignal") || input.bool("uncertainCode")) {
        sender()
        events += obj("phrase" to "secret-code", "value" to "Secret code. Tell no one.")
        return array(events)
    }
    if (input.bool("redacted")) return array(listOf(obj("phrase" to "private-message")))
    if (!input.bool("verified"))
        return array(listOf(obj("phrase" to "unknown-sender"), obj("phrase" to "private-message")))
    if (kind in listOf("loan_due", "unknown"))
        return array(listOf(obj("phrase" to "private-message")))
    if (input.bool("balanceMismatch"))
        events += obj("phrase" to "balance-mismatch", "value" to BALANCE_WARNING)
    sender()
    if (kind == "token" || kind == "failed") {
        events += obj("phrase" to if (kind == "token") "token-private" else "failed")
        return array(events)
    }
    val primary =
        when (kind) {
            "debit" -> "money-left"
            "credit" -> "money-in"
            "fee" -> "fee-charged"
            else -> "reversal"
        }
    val primarySlot = if (kind == "fee") "fee" else "amount"
    val fields = input.obj("fields")
    val primaryValue = fields.stringOrNull(primarySlot)
    if (primaryValue == null) {
        events += obj("phrase" to "private-message")
        return array(events)
    }
    events += obj("phrase" to primary, "slot" to primarySlot, "value" to primaryValue)
    val steps = (input["reading"] as? JsonObject)?.get("steps") as? JsonArray
    fun optional(phrase: String): Boolean =
        !input.containsKey("allowedOptionalPhrases") ||
            phrase in input.strings("allowedOptionalPhrases")
    fun hasStep(phrase: String): Boolean =
        steps == null || steps.any { (it as JsonObject).str("phrase") == phrase }
    fields.stringOrNull("counterparty")?.let { party ->
        if (hasStep("party-private") && optional("party-private")) {
            events +=
                if (input.bool("offlineNameVoice"))
                    obj("phrase" to "party-private", "slot" to "counterparty", "value" to party)
                else obj("phrase" to "other-party", "value" to "the other party")
        }
    }
    fields.stringOrNull("fee")?.let { fee ->
        if (kind != "fee") {
            if ((input["reading"] as? JsonObject)?.stringOrNull("feeMode") == "unknown")
                events += obj("phrase" to "fee-mode-unconfirmed", "slot" to "fee", "value" to fee)
            else if (hasStep("fee-charged") && optional("fee-charged"))
                events += obj("phrase" to "fee-charged", "slot" to "fee", "value" to fee)
        }
    }
    if (
        input.bool("tariffApplicable") &&
            steps?.any { (it as JsonObject).str("phrase") == "tariff-note" } == true &&
            optional("tariff-note")
    ) {
        events += obj("phrase" to "tariff-note")
    }
    val privateBalance =
        input.str("action") == "balance-tap" ||
            (input.str("action") == "at-ear" && input.bool("atEarVerified"))
    if (privateBalance) {
        for ((slot, phrase) in
            listOf("balance" to "balance-private", "availableBalance" to "available-private")) {
            val value = fields.stringOrNull(slot)
            if (value != null && hasStep(phrase) && optional(phrase))
                events += obj("phrase" to phrase, "slot" to slot, "value" to value)
        }
    }
    return array(events)
}
