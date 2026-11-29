package xyz.marra.ai

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import marra.array
import marra.exactKeys
import marra.obj
import marra.reject
import marra.stringOrNull

enum class ReadingSchema(val choices: List<String>) {
    FEE(listOf("fee:none")),
    DEBIT(listOf("debit:none", "reversal:none")),
    DEBIT_FEE(listOf("debit:unknown", "reversal:unknown", "fee:none")),
    CREDIT(listOf("credit:none", "reversal:none")),
    CREDIT_FEE(listOf("credit:unknown", "reversal:unknown")),
    NEUTRAL(listOf("failed:none", "loan_due:none", "token:none")),
    NEUTRAL_AMOUNT(listOf("failed:none", "reversal:none", "loan_due:none", "token:none")),
    NEUTRAL_AMOUNT_FEE(listOf("failed:none", "reversal:unknown", "loan_due:none", "token:none"));

    val decisions: JsonArray = array(choices.map {
        obj("kind" to it.substringBefore(':'), "feeMode" to it.substringAfter(':'))
    })
    val decidedBy: String get() = if (decisions.size == 1) "code" else "model"

    fun decode(raw: JsonObject): JsonObject {
        val index = choices.indexOf(raw.stringOrNull("decision"))
        if (!exactKeys(raw, listOf("decision")) || index < 0) reject("reading", "reading:allowed-decision")
        return decisions[index] as JsonObject
    }

    companion object {
        const val FORMAT = "reading-pair-a"

        fun forDecisions(allowed: JsonArray): ReadingSchema =
            entries.singleOrNull { it.decisions == allowed }
                ?: reject("reading", "reading:undeclared-allowed-set")
    }
}
