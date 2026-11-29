import { category, fold, tokenize } from "./unicode.js";

export type DiscriminatorRole =
  | "debit"
  | "credit"
  | "fee"
  | "loan_due"
  | "token"
  | "negative"
  | "failed"
  | "reversal"
  | "otp";

export const DISCRIMINATORS: Readonly<Record<DiscriminatorRole, readonly string[]>> = {
  debit: [
    "debit", "debited", "dr", "sent", "paid", "débit", "débité", "débitée",
    "envoyé", "umetuma", "umelipa", "aika", "biya", "भेजा", "निकासी",
  ],
  credit: [
    "credit", "credited", "cr", "received", "crédit", "crédité", "créditée",
    "reçu", "reçue", "umepokea", "karɓa", "जमा", "प्राप्त",
  ],
  fee: ["fee", "fees", "frais", "शुल्क"],
  loan_due: ["repayment", "overdue", "échéance"],
  token: ["voucher", "electricity", "jeton"],
  negative: ["not", "never", "pending", "pas", "non", "नहीं"],
  failed: [
    "failed", "declined", "unsuccessful", "échoué", "échouée", "échec",
    "refusé", "refusée", "rejeté", "rejetée", "gaza", "gazawa", "kasa",
    "an ƙi", "an ki", "imeshindwa", "haikufaulu", "imekataliwa",
    "असफल", "विफल", "अस्वीकृत", "नाकाम",
  ],
  reversal: [
    // Prescribed reversal words, from public vocabulary rather than held-out alerts.
    // Portuguese accounting reversal: https://michaelis.uol.com.br/palavra/Dkk8/estornado/
    "estornado", "estorno",
    // Indonesian refund: https://support.google.com/googleplay/answer/15576615?hl=id
    "pengembalian dana",
    // Arabic refund/reversal: https://support.microsoft.com/ar-sa/accounts-billing/cancel-an-order-or-pre-order-from-microsoft-store
    "استرداد", "عكس",
    "reversal", "reversed", "reverted", "refund", "refunded", "annulation",
    "annulé", "annulée", "remboursement", "remboursé", "remboursée",
    "an mayar", "an maido", "an soke", "maidowa", "imerejeshwa",
    "imerudishwa", "imebatilishwa", "वापसी", "वापस", "रद्द", "उलट",
  ],
  otp: [
    "otp", "passcode", "verification", "code", "pin", "password",
    "mot de passe", "code de vérification", "code à usage unique",
    "lambar sirri", "kalmar sirri", "lambar tabbatarwa", "msimbo",
    "misimbo", "nenosiri", "एकबारगी", "कोड", "पिन", "पासवर्ड", "कूटशब्द",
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
  ],
};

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
export const PUBLIC_WORDS: ReadonlySet<string> = new Set([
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
].map(fold));

export interface Discriminators {
  roles: DiscriminatorRole[];
  tokenIndices: number[];
  signature: string[];
}

function letterMarkRuns(token: string): string[] {
  const runs: string[] = [];
  let current = "";
  for (const scalar of token) {
    const kind = category(scalar.codePointAt(0)!);
    if (kind.startsWith("L") || kind.startsWith("M")) current += scalar;
    else if (current !== "") {
      runs.push(fold(current));
      current = "";
    }
  }
  if (current !== "") runs.push(fold(current));
  return runs;
}

export function detectDiscriminators(text: string): Discriminators {
  const tokens = tokenize(text);
  const runs = tokens.map((token) => letterMarkRuns(token.text));
  const folded = tokens.map((token) => fold(token.text));
  const letterMarkOnly = tokens.map((token) => [...token.text].every((scalar) => {
    const kind = category(scalar.codePointAt(0)!);
    return kind.startsWith("L") || kind.startsWith("M");
  }));
  const roles: DiscriminatorRole[] = [];
  const protectedIndices = new Set<number>();
  for (let index = 0; index < tokens.length; index++) {
    for (const role of Object.keys(DISCRIMINATORS) as DiscriminatorRole[]) {
      for (const entry of DISCRIMINATORS[role]) {
        const words = entry.split(" ");
        const matches = words.length === 1
          ? runs[index].includes(entry)
          : words.every((word, offset) => {
            const at = index + offset;
            if (at >= tokens.length) return false;
            if (!["lambar amfani sau ɗaya", "código de utilização única", "kode sekali pakai", "رمز لمرة واحدة"].includes(entry)) {
              return letterMarkOnly[at] && runs[at][0] === word;
            }
            // Phrase edges accept non-letter/mark boundaries, including digits,
            // as the former Android guard did; interior words stay exact.
            if (offset === 0) return folded[at].endsWith(word) && runs[at].at(-1) === word;
            if (offset === words.length - 1) return folded[at].startsWith(word) && runs[at][0] === word;
            return letterMarkOnly[at] && runs[at][0] === word;
          });
        if (!matches) continue;
        if (!roles.includes(role)) roles.push(role);
        for (let offset = 0; offset < words.length; offset++) protectedIndices.add(index + offset);
      }
    }
  }
  const tokenIndices = [...protectedIndices].sort((a, b) => a - b);
  return { roles, tokenIndices, signature: tokenIndices.map((index) => tokens[index].text) };
}

export function isOtp(text: string): boolean {
  return detectDiscriminators(text).roles.includes("otp");
}
