package xyz.marra.ai

import com.google.firebase.ai.annotations.Generable
import com.google.firebase.ai.annotations.Guide
import kotlinx.serialization.Serializable

internal const val COUNTERPARTY_DESCRIPTION = "Exact contiguous other party or complete transaction description. Preserve internal channel prefixes, slashes, hyphens and narrative words belonging to that one description. Exclude field labels and stop before the next independent field. Never substitute the greeted holder, greeting, branch or alert's institution for the other party or transaction description. JSON null when absent."
internal const val REFERENCE_DESCRIPTION = "Exact explicitly printed transaction identifier. Exclude its field label; never substitute a heading, institution name, account, date or time. Preserve identifier punctuation. JSON null when absent; never invent a reference."
internal const val OTHER_DESCRIPTION = "Ordered exact single semantic values without another defined role, or JSON null. Never copy a labelled amount, fee, posted balance or available balance into other, even if its defined slot is null. For a separately printed total, copy its numeric surface without its label or a separated currency code/symbol; preserve an attached currency marker; never calculate a total or reuse another field occurrence as total. Separately printed totals may equal an amount or fee numerically. Exclude labels, greetings and whole clauses; never duplicate an assigned role. In public teaching, include unknown personal values and unverified institution fragments."
internal const val BALANCE_DESCRIPTION = "Exact printed posted, ledger or account balance after this event. A generic current balance field belongs here, not in availableBalance. JSON null when absent. Never substitute a previous or opening balance, or an available or spendable balance."
internal const val AVAILABLE_BALANCE_DESCRIPTION = "Exact printed available or spendable balance, only when explicitly identified as available or spendable. JSON null when absent; never copy a single generic or posted balance into both balance fields. Separately labelled posted and available balances may have equal values."
internal const val ACCOUNT_DESCRIPTION = "Copy the complete printed account number or mask exactly, preserving every leading and trailing X x * • - and every digit. Use only digits and X x * • -, with at least three digits. Never copy only a suffix or reconstruct missing characters. Exclude account labels, holder names, greetings, banks and references. JSON null when absent."
internal const val READING_DECISION_DESCRIPTION = "Return only the decision field: choose exactly one kind:feeMode token from the allowed list in the schema. Never return separate kind or feeMode fields, steps, prose, values, a tariff, or a changed typing plan. Code decides the fee treatment and composes the reading."

@Serializable
@Generable
data class CategoryDecision(
    @Guide(enumValues = ["bank_alert", "mobile_money_alert", "loan", "collection", "betting", "health", "promotion", "other"])
    val category: String,
) { companion object }

@Serializable
@Generable
data class CopiedAlertFields(
    @Guide(description = "Exact transaction amount, not fee or total. Required for debit, credit or reversal; JSON null when absent, never guessed.")
    val amount: String?,
    val currency: String?,
    @Guide(enumValues = ["debit", "credit", "none"])
    val direction: String,
    @Guide(description = COUNTERPARTY_DESCRIPTION)
    val counterparty: String?,
    @Guide(description = BALANCE_DESCRIPTION)
    val balance: String?,
    val date: String?,
    @Guide(description = REFERENCE_DESCRIPTION)
    val reference: String?,
    @Guide(description = ACCOUNT_DESCRIPTION)
    val account: String?,
    @Guide(description = "Name of the greeted customer or explicitly named account holder, without greeting/title/label. Never a bank, branch, counterparty or whole message.")
    val holderName: String?,
    val time: String?,
    val fee: String?,
    @Guide(description = AVAILABLE_BALANCE_DESCRIPTION)
    val availableBalance: String?,
    @Guide(description = "Explicit telephone/contact number copied exactly; never an account number or transaction reference.")
    val phone: String?,
    @Guide(description = "A place name attached to a branch cue, before or after it, without the cue or institution. JSON null if absent.")
    val branch: String?,
    @Guide(description = OTHER_DESCRIPTION)
    val other: List<String>?,
) { companion object }

@Serializable
@Generable
data class ExtractionDecision(
    val fields: CopiedAlertFields,
    val unsupportedComposite: Boolean,
    @Guide(enumValues = ["NGN_DOT", "KES_DOT", "TZS_DOT", "INR_DOT", "USD_DOT", "EUR_DOT", "EUR_COMMA", "GBP_DOT", "ZMW_DOT", "GHS_DOT", "XOF_COMMA", "MZN_COMMA", "IDR_COMMA", "SAR_ARABIC", "NONE"])
    val moneyProfile: String,
) { companion object }

@Serializable
@Generable
data class BlankRole(
    @Guide(enumValues = ["amount", "currency", "counterparty", "balance", "date", "reference", "account", "holderName", "time", "fee", "availableBalance", "phone", "branch", "other"])
    val role: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingFeeDecision(
    @Guide(enumValues = ["fee:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingDebitDecision(
    @Guide(enumValues = ["debit:none", "reversal:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingDebitFeeDecision(
    @Guide(enumValues = ["debit:unknown", "reversal:unknown", "fee:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingCreditDecision(
    @Guide(enumValues = ["credit:none", "reversal:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingCreditFeeDecision(
    @Guide(enumValues = ["credit:unknown", "reversal:unknown"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingNeutralDecision(
    @Guide(enumValues = ["failed:none", "loan_due:none", "token:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingNeutralAmountDecision(
    @Guide(enumValues = ["failed:none", "reversal:none", "loan_due:none", "token:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = READING_DECISION_DESCRIPTION)
data class ReadingNeutralAmountFeeDecision(
    @Guide(enumValues = ["failed:none", "reversal:unknown", "loan_due:none", "token:none"])
    val decision: String,
) { companion object }

@Serializable
@Generable(description = "Untrusted explanation of a value-free financial-alert shape. Input consists only of category blanks. Never invent values or claim a checked sender. Return one slot type per blank, using none when uncertain. A category-only shape cannot establish that this is not an OTP. Phrase IDs describe a possible meaning only.")
data class UnknownDecision(
    @Guide(enumValues = ["debit", "credit", "failed", "reversal", "fee", "loan_due", "token", "unknown"])
    val kind: String,
    @Guide(enumValues = ["NGN_DOT", "KES_DOT", "TZS_DOT", "INR_DOT", "USD_DOT", "EUR_DOT", "EUR_COMMA", "GBP_DOT", "ZMW_DOT", "GHS_DOT", "XOF_COMMA", "MZN_COMMA", "IDR_COMMA", "SAR_ARABIC", "NONE"])
    val moneyProfile: String,
    @Guide(enumValues = ["none", "amount", "currency", "counterparty", "balance", "date", "reference", "account", "holderName", "time", "fee", "availableBalance", "phone", "branch", "other"])
    val slots: List<String>,
    @Guide(enumValues = ["money-left", "money-in", "failed", "reversal", "fee-charged", "loan-private", "token-private", "private-message"])
    val phraseIds: List<String>,
) { companion object }
