package marra

import kotlinx.serialization.json.JsonObject

val DISCRIMINATORS: Map<String, List<String>> =
    linkedMapOf(
        "debit" to
            listOf(
                "debit",
                "debited",
                "dr",
                "sent",
                "paid",
                "débit",
                "débité",
                "débitée",
                "envoyé",
                "umetuma",
                "umelipa",
                "aika",
                "biya",
                "भेजा",
                "निकासी",
            ),
        "credit" to
            listOf(
                "credit",
                "credited",
                "cr",
                "received",
                "crédit",
                "crédité",
                "créditée",
                "reçu",
                "reçue",
                "umepokea",
                "karɓa",
                "जमा",
                "प्राप्त",
            ),
        "fee" to listOf("fee", "fees", "frais", "शुल्क"),
        "loan_due" to listOf("repayment", "overdue", "échéance"),
        "token" to listOf("voucher", "electricity", "jeton"),
        "negative" to listOf("not", "never", "pending", "pas", "non", "नहीं"),
        "failed" to
            listOf(
                "failed",
                "declined",
                "unsuccessful",
                "échoué",
                "échouée",
                "échec",
                "refusé",
                "refusée",
                "rejeté",
                "rejetée",
                "gaza",
                "gazawa",
                "kasa",
                "an ƙi",
                "an ki",
                "imeshindwa",
                "haikufaulu",
                "imekataliwa",
                "असफल",
                "विफल",
                "अस्वीकृत",
                "नाकाम",
            ),
        "reversal" to
            listOf(
                // Prescribed reversal words, from public vocabulary rather than held-out alerts.
                // Portuguese accounting reversal: https://michaelis.uol.com.br/palavra/Dkk8/estornado/
                "estornado", "estorno",
                // Indonesian refund: https://support.google.com/googleplay/answer/15576615?hl=id
                "pengembalian dana",
                // Arabic refund/reversal: https://support.microsoft.com/ar-sa/accounts-billing/cancel-an-order-or-pre-order-from-microsoft-store
                "استرداد", "عكس",
                "reversal",
                "reversed",
                "reverted",
                "refund",
                "refunded",
                "annulation",
                "annulé",
                "annulée",
                "remboursement",
                "remboursé",
                "remboursée",
                "an mayar",
                "an maido",
                "an soke",
                "maidowa",
                "imerejeshwa",
                "imerudishwa",
                "imebatilishwa",
                "वापसी",
                "वापस",
                "रद्द",
                "उलट",
            ),
        "otp" to
            listOf(
                "otp",
                "passcode",
                "verification",
                "code",
                "pin",
                "password",
                "mot de passe",
                "code de vérification",
                "code à usage unique",
                "lambar sirri",
                "kalmar sirri",
                "lambar tabbatarwa",
                "msimbo",
                "misimbo",
                "nenosiri",
                "एकबारगी",
                "कोड",
                "पिन",
                "पासवर्ड",
                "कूटशब्द",
                "सत्यापन",
                // General-language security vocabulary, never learned from held-out alerts.
                // Portuguese senha/código: https://support.google.com/accounts/answer/185834?hl=pt-BR
                "senha", "código",
                // Indonesian kode/verifikasi: https://support.google.com/accounts/answer/185834?hl=id
                "kode", "verifikasi",
                // Arabic رمز/كلمة المرور: https://support.google.com/accounts/answer/185834?hl=ar
                "رمز", "كلمة المرور",
                // Hindi OTP transliteration, explicitly defined as वन टाइम पासवर्ड by RBI:
                // https://www.rbi.org.in/hindi/scripts/MasterDirections.aspx?ID=6316
                "ओटीपी",
                // Hausa plural passwords: YandyTech's Hausa 2FA toolkit, p1:
                // https://yandytech.org/DDI/static/toolkit/hausa/Tabbatarwa%20Ta%20Hanyar%20Matakai%20Biyu(2FA).docx.pdf
                "kalmomin sirri",
                // Swahili passwords / verification number:
                // https://support.google.com/chrome/troubleshooter/2402620?hl=sw
                "manenosiri", "namba ya kuthibitisha",
                // Moved from the Android-only guard; preserve all four phrases and boundaries.
                // Hausa: https://www.helprange.com/ha (signer one-time authentication).
                "lambar amfani sau ɗaya",
                // Portuguese: https://support.microsoft.com/pt-pt/outlook/mail/open-encrypted-and-protected-messages
                "código de utilização única",
                // Indonesian: https://support.microsoft.com/id-id/outlook/mail/open-encrypted-and-protected-messages
                "kode sekali pakai",
                // Arabic: https://support.microsoft.com/ar-sa/windows/deployment/updates-lifecycle/inside-this-update
                "رمز لمرة واحدة",
            ),
    )

// Fixed EN/FR alert labels, accounting nouns, ordinary connective words and ISO
// currencies. Selected from the owner-reviewed bank/mobile-money vocabulary;
// greetings, ledger/available-balance labels and
// transfer terminology are generic language, never institution, holder or town
// names. Only single-word EN/FR discriminator/OTP entries are included below;
// multi-word entries are approved as complete contiguous runs by auditLiterals.
// Public label references: https://www.orange.sn/actualite/informations-legales-4
// (articles 10.12-10.13 and 12), https://737.gtbank.com/features (account/amount).
// fold uses the pinned Unicode case fold and NFC: accented and unaccented
// spellings below are explicit; no broader accent stripping is introduced.
val PUBLIC_WORDS: Set<String> =
    listOf(
                "debit", "debited", "dr", "sent", "paid", "débit", "débité", "débitée", "envoyé",
                "credit", "credited", "cr", "received", "crédit", "crédité", "créditée", "reçu", "reçue",
                "fee", "fees", "frais", "repayment", "overdue", "échéance", "voucher", "electricity", "jeton",
                "not", "never", "pending", "pas", "non", "failed", "declined", "unsuccessful", "échoué", "échouée",
                "échec", "refusé", "refusée", "rejeté", "rejetée", "reversal", "reversed", "reverted", "refund",
                "refunded", "annulation", "annulé", "annulée", "remboursement", "remboursé", "remboursée",
                "otp", "passcode", "verification", "code", "pin", "password",
                "acct", "a/c", "account", "amt", "amount", "bal", "balance", "avail", "available",
                "date", "time", "ref", "reference", "desc", "description", "narration", "txn", "transaction",
                "alert", "bank", "your", "has", "been", "with", "on", "to", "from", "of", "the", "at", "by", "for",
                "dear", "holder", "branch", "notice", "transfer", "trf", "total", "ledger", "posted", "public", "end",
                "compte", "cpte", "montant", "solde", "disponible", "débit", "crédit", "débité", "crédité",
                "réf", "ref", "référence", "reference", "libellé", "libelle", "opération", "operation",
                "votre", "a", "été", "ete", "le", "la", "de", "du", "au", "par", "sur",
                "banque", "bonjour", "agence", "virement", "émetteur", "emetteur", "comptable", "fin",
                "ngn", "kes", "tzs", "inr", "usd", "eur", "gbp", "zmw", "xof", "mad", "brl", "idr", "sar", "ghs",
    ).map(::fold).toSet()

private fun letterMark(cp: Int): Boolean =
    category(cp).let { it.startsWith("L") || it.startsWith("M") }

private fun letterMarkRuns(token: String): List<String> {
    val runs = mutableListOf<String>()
    val current = mutableListOf<Int>()
    for (cp in scalarValues(token)) {
        if (letterMark(cp)) current.add(cp)
        else if (current.isNotEmpty()) {
            runs.add(fold(fromScalars(current)))
            current.clear()
        }
    }
    if (current.isNotEmpty()) runs.add(fold(fromScalars(current)))
    return runs
}

fun detectDiscriminators(text: String): JsonObject {
    val tokens = tokenize(text)
    val runs = tokens.map { letterMarkRuns(it.text) }
    val folded = tokens.map { fold(it.text) }
    val only = tokens.map { scalarValues(it.text).all(::letterMark) }
    val roles = mutableListOf<String>()
    val protected = mutableSetOf<Int>()
    for (index in tokens.indices) for ((role, entries) in DISCRIMINATORS) for (entry in entries) {
        val words = entry.split(' ')
        val matches =
            if (words.size == 1) entry in runs[index]
            else
                words.withIndex().all { (offset, word) ->
                    val at = index + offset
                    // Preserve the former Android non-letter/mark phrase boundaries,
                    // including adjacent digits; interior words stay exact.
                    when {
                        at >= tokens.size -> false
                        entry !in listOf("lambar amfani sau ɗaya", "código de utilização única", "kode sekali pakai", "رمز لمرة واحدة") -> only[at] && runs[at].firstOrNull() == word
                        offset == 0 -> folded[at].endsWith(word) && runs[at].lastOrNull() == word
                        offset == words.lastIndex -> folded[at].startsWith(word) && runs[at].firstOrNull() == word
                        else -> only[at] && runs[at].firstOrNull() == word
                    }
                }
        if (!matches) continue
        if (role !in roles) roles.add(role)
        for (offset in words.indices) protected.add(index + offset)
    }
    val indices = protected.sorted()
    return obj(
        "roles" to roles,
        "tokenIndices" to indices,
        "signature" to indices.map { tokens[it].text },
    )
}

fun isOtp(text: String): Boolean = "otp" in detectDiscriminators(text).strings("roles")
