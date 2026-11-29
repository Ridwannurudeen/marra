# Marra engine, version A

The shared vectors and TypeScript implementation define the template, matching
and reading behavior described by [SPEC-template](../docs/SPEC-template.md).
The engine's `accountTag` and `behaviourDigest` still expose the earlier UID/A-domain
recipes; current contribution adapters implement the member/salt B-domain recipes
required by the [Revision 6.2 Firestore contract](../docs/SPEC-firestore.md).
The engine alone is not a complete current database client. The package has no
runtime dependencies and makes no network requests. All fixture data is synthetic.

From the repository root:

```sh
npm --prefix engine/ts ci --ignore-scripts
npm test
npm --prefix engine/ts run build
npm --prefix engine/ts run unicode:check
python engine/scripts/check-derived.py
```

The test runner is Node's `node --test`, loaded with pinned `tsx`. Strict
TypeScript checking is part of `test`. TypeScript, tsx and Node types have exact
versions in `ts/package.json` and `ts/package-lock.json`. Node 22 or newer is
required. The tested Node version is recorded in [REPORT.md](REPORT.md).

`ts/dist/index.js` is a browser-compatible ES module after `build`; it uses no
Node imports. Import that file directly in a browser or through the package's
ES-module export in Node. SHA-256 uses the asynchronous WebCrypto
`crypto.subtle.digest` API on both platforms. There is no synchronous hash path.
A browser needs WebCrypto in a secure context.

All Unicode categories, decimal values, default C/F folding and NFC come from
the generated Unicode 15.1 tables. Neither normalization nor matching uses host
Unicode tables, locale ordering or regular expressions. See
[unicode/README.md](unicode/README.md) for source hashes and regeneration.

## Engine entry points

| Module | Responsibilities |
|---|---|
| `unicode.ts` | Strict decoding, pinned NFC/folding/categories/decimal digits, whitespace normalization, scalar token spans, capture and size limits, UTF-8 ordering. |
| `lexicon.ts` | Original-token L/M-run discriminator recognition, complete five-language safety entries, public vocabulary and OTP detection. |
| `builder.ts` | Sender/signature partitioning, deterministic LCS occurrence mappings, structural blank merging, local audit token IDs and audit checks. |
| `privacy.ts` | Source/category attestations, copied-surface veto, currency exception and value-free unknown shapes. |
| `typing.ts` | Fifteen ordered fields, typing-plan validation, money/time/date/phone/text parsers and duplicate-slot agreement. |
| `canonical.ts`, `digests.ts` | Wire grammar, structural negative-corpus admission, parsing, uppercase SHA-256 and every specified digest construction. |
| `scanner.ts` | Scalar KMP searches, overlapping delimiter ambiguity, monotonic extraction and observable work counters. |
| `sender.ts` | Public sender/name grammars, fixed and OS-provided messaging exclusions and source-provenance eligibility. |
| `reading.ts` | Exact reading/step/fee/config grammar, bound digest selection and tariff applicability. |
| `speech.ts` | Closed speech events, source warnings, OTP quarantine, private balance actions and offline-name restrictions. |
| `numbers.ts` | Data-driven integer spelling, canonical inverse parsing and profile-bound currency words for twenty languages. |
| `practice.ts` | Fixed, value-free synthetic debit/credit templates and isolated one-alert practice reads. |
| `balance.ts` | Exact minor-unit arithmetic, posted-only baseline state, discontinuities, resets and bounded 24-hour deduplication. |
| `policy.ts` | Pure intake/inference plans, consent, unknown numeric-speech guard and synthetic outbound byte/canary audits. |
| `engine.ts` | Public teaching preparation, mandatory extraction/audit checks, verified installation and ambiguous-library refusal. |

`prepareTeaching` accepts one already partitioned group of observed-source
samples, a complete copied-surface extraction for each sample, a typing plan and
optional `verifiedInstitutionNames` from trusted sender metadata. It constructs
structure independently of model spans and always audits literals in code:
only fixed EN/FR public vocabulary, pure punctuation/separators and complete
verified institution runs survive. A verified run must be adjacent in every
sample; it cannot cross a capture. `buildStructure(samples, verifiedNames = [])`
applies the same audit, and `auditLiterals(tokens, verifiedNames = [])` exposes
the flagged ids without model input. Every copied-value, discriminator, OTP and
admission check still applies. Use `partitionSamples` before teaching mixed
source or discriminator groups. Duplicate samples never increase the distinct
count.

`prepareConfirmation(input: ConfirmationInput)` accepts that same audited input
with `source: {kind: "paste"}` and a required `existingHash`. It performs every
preparation check and compares the resulting uppercase skeleton hash to that
existing commitment. Its result contains the five `PreparedTeaching` fields plus
`source: "paste"` and `observedSource: false`; it contains no sender identity.
The caller supplies a hash from an existing commitment: this pure engine does
not query its existence or authorize a Firestore transition. Use the existing
atomic second-account reveal, with its unchanged canonical preimage bytes.
`prepareTeaching` still rejects paste, and a paste confirmation never authorizes
a first commitment or sender ballot. Keep the paste source on the teacher record
and any subsequent type ballot. Share intake needs a separately reviewed contract.

## Number words and P3

Both engines add synchronous number APIs:

```ts
spell(lang: string, n: number): string;
parse(lang: string, words: string): number;
spellAmount(lang: string, profile: NumberMoneyProfile, minorUnits: string): string;
```

```kotlin
fun spell(lang: String, n: Long): String
fun parse(lang: String, words: String): Long
fun spellAmount(lang: String, profile: String, minorUnits: String): String
```

The languages are `en`, `fr`, `sw`, `hi`, `ha`, `ny`, `pcm`, `ig`, `yo`, `zh`,
`ar`, `es`, `pt`, `bn`, `id`, `am`, `so`, `ak`, `ur` and `zu`; integers range
from zero through 999,999,999,999 inclusive. `parse` accepts the exact canonical spelling
produced by these rules, including punctuation, connectors and word order; it
does not interpret arbitrary natural-language variants. Hindi, Bangla and Urdu
use thousand/lakh/crore grouping, including recursive multiples of crore above
ten million. Mandarin uses simplified 万/亿 groups, explicit 零 gaps and 两 for
exact-two coefficients before 千/万/亿; units, tens and final digits retain 二. Yoruba
retains vigesimal/subtractive forms; its mixed modern financial register is
documented as provisional in the source notes.

`spellAmount` accepts a monetary profile and a canonical unsigned
minor-unit decimal string. Its major amount has the same integer bound. It
joins major and minor currency words for two-decimal profiles when minor units
are nonzero, and omits a zero minor component; `XOF_COMMA` has only a major
component. `NONE` rejects. New number-only profiles in
[numbers/profiles.json](numbers/profiles.json) provide CNY, EGP, MXN, BRL, BDT,
IDR, ETB, SOS, GHS, PKR and ZAR. `NumberMoneyProfile` includes these names and
the existing `MoneyProfile` names. IDR and SOS are whole-unit profiles. These
additions apply only to number speech: `MONEY_PROFILES`, alert parsing, teaching,
balances and the wire contract are unchanged. A language rejects a profile whose
currency has no rule data. The demo choices are Egyptian pound, Mexican peso,
Brazilian real and Mandarin 元/角/分. Chinese uses 两元, splits its minor remainder
into 角 and 分, omits 零元 below one yuan and zero minor slots, and inserts 零
after 元 when only 分 remains: 两元零五分, 十元五角, 五角 and 五分. An all-zero
amount remains 零元. Invalid
language, range/input, spelling and profile errors expose `number-language`,
`number-range`, `number-words` and `number-profile`, respectively.

Canonical rule data lives in [numbers/](numbers/en.json). Kotlin packages those same
JSON files as resources. TypeScript uses a generated, browser-compatible data
module so the existing build needs no runtime file reads or extra dependencies.
Regenerate it with `node engine/scripts/generate-numbers.mjs`; verify drift with
`node engine/scripts/generate-numbers.mjs --check`, from the repository root.
The original [number vectors](vectors/numbers.json) preserve every case; their public spec citations have been updated.
[Additional vectors](vectors/numbers-more.json) freeze the same 200 distinct
integers and twenty amount samples for each added language. The three historical
`NUMBERS-REJECT` cases used `yo` as an unsupported-language sentinel. The added
family's `supersedes` block records their current results and explicit Yoruba
success checks; all runners dispatch the original inputs unchanged. Frozen
`parse("yo", "one")` now rejects `number-words`, while canonical `ọ̀kan` succeeds.
`NUMBERS-MORE-REJECT` preserves the three language-rejection checks with `und`.
Independent Chinese and Yoruba regression vectors pin the corrected forms.
Generation and `--check` cover the compiled rules, additional vectors and
[native-review sheet](NUMBERS-REVIEW.md). The differential runner exercises all
three APIs against Kotlin. It gives each run a separate JVM build directory
under ignored `.gradle/` storage, so a concurrent Android compile cannot replace
its classes. The temporary directory is removed when the runner exits.

Shared interpreter additions are rule-controlled: exact group heads; conditional
remainder joins and order; initial-only omission of one; first-match suffix and
named concord-prefix substitutions; counted nouns with dual/plural/case forms;
and amount order/word overrides, exact major-unit words, minor-unit subdivisions,
zero-major omission and minor-slot bridges. Both parsers enumerate these same alternatives
and accept only the unique candidate whose complete canonical rendering equals
the input. A cached grammar-derived length bound rejects phrases that cannot be
produced anywhere in the supported range before inverse recursion.

[NUMBERS-REFERENCE.md](NUMBERS-REFERENCE.md) lists every added-language ICU4J
79.1 comparison, classified difference, written source, profile and review
status. ICU has Akan rules; its English fallback for pcm/ig/yo/so/zu is rejected.
Every added language needs native-speaker review. The companion
`numbers/<language>.notes.md` files map each rule to written evidence and mark
constructed joins or register choices explicitly. In particular, no comprehensive
Yoruba banking/radio amount style guide was verified; banknotes, financial writing
and linguistic descriptions support the documented draft, with remaining
questions on the review sheet. No cloud model or audio calls are involved.
The completed language summary, test counts and preservation checks are in
[NUMBERS-REPORT.md](NUMBERS-REPORT.md).

[The P3 harness](../voice/README.md) sends only its fixed synthetic texts when
explicitly run live. Existing speech events and reader behavior are unchanged.
The independent ICU4J comparison, every mismatch and native-speaker gaps are in
[ROUNDTRIP.md](../voice/ROUNDTRIP.md); grammar parity is not audio approval.
Run `npm --prefix voice test` for generated WAV fixtures and mocked SDK/harness
tests. Live calls, project quota measurement and native-speaker approval remain
separate P3 gate evidence.

## Synthetic practice and pasted-message speech

Both engines add these entry points (Kotlin digests are synchronous):

```ts
type PracticeKind = "debit" | "credit";
preparePractice(kind: PracticeKind): Promise<PracticeTemplate>;
readPractice(kind: PracticeKind, text: string | Uint8Array,
  intake?: IntakeSignals): Promise<{
    practice: true; observedSource: false; hash: string;
    captures: string[]; fields: Fields; events: SpeechEvent[];
  }>;
pastedSpeechEvents(input: IntakeSignals & {
  text: string; source: { kind: "paste" };
}): SpeechEvent[];
```

```kotlin
fun preparePractice(kind: String): JsonObject
fun readPractice(kind: String, input: String, intake: JsonObject = obj()): JsonObject
fun readPractice(kind: String, input: ByteArray, intake: JsonObject = obj()): JsonObject
fun pastedSpeechEvents(input: JsonObject): JsonArray
```

`preparePractice` accepts only debit or credit. Its fresh, value-free result has
exactly `practice`, `observedSource`, `bankName`, `kind`, `anchors`, `canonical`,
`hash`, `typing`, `typingDigest` and `steps`. It fixes the invented institution to
`Kite Practice Bank`, profile to `NGN_DOT`, and slots to amount, counterparty and
posted balance. Debit uses the R77 anchors; credit uses
`['Kite Practice Bank credit ', ' from ', ' balance ', ' end']`. Their closed
plans use money-left/money-in, party-private and balance-private, respectively.
Both engines self-check admission, typing, direction and kind evidence before
returning the descriptor, and restrict practice speech through `reading.steps`.
This compiled synthetic plan is not a production confirmed reading or model
result. It supplies no real-account quorum or sender evidence.

`readPractice` reads one alert against that fixed plan without a model or an
installed production frame. Captures and exact minor-unit fields stay local;
arrival events identify the synthetic bank, speak the amount and use the fixed
other-party phrase. They omit names and balances. OTP/uncertain-code/redaction
signals quarantine before body decoding; body OTP detection precedes scanning.
Arbitrary names, anchors, typing, phrases and trust flags are not API parameters.
Unknown kinds reject at `practice`; malformed input at `input`; ordinary
normalization and scanner stages remain observable.

Practice records never enter production installation, teaching or confirmation:
all three R77 institution names reject there at `practice-isolation` when
present as whole phrases in a literal or normalized production intake. Matching
uses pinned Unicode 15.1 folding; text edges and original scalars outside
letter categories L* or decimal-digit category Nd bound the phrase. Checks
run before teaching can blank a name and before a broad production frame can
match a synthetic alert. Unrelated names such as `Kite Practice Bankers` remain
distinct, as do `SuperKite Practice Bank` and adjacent Unicode letters or digits.
Lower wire/scanner primitives still support synthetic fixtures. A practice upload,
when separately authorized, must project only the existing R77 document fields
`canonical`, `anchors`, `practice: true`, `createdAt`; neither the descriptor nor
the local read result is a Firestore payload. Q10 records this narrow choice.

For paste, call `pastedSpeechEvents` with `source: { kind: "paste" }` instead of
setting `verified` on ordinary speech. Missing or other sources reject at
`source` before text handling or OTP shortcuts. It then applies OTP policy,
including all five languages. Known OTP or
uncertain code emits only secret-code; redacted content without a reliable OTP
signal emits only private-message. Otherwise it emits, in order,
`pasted-message` with the exact English text `This message was pasted. Its sender
cannot be checked.`, then private-message. It emits no sender, number, name,
balance or tariff event, even if extra caller metadata claims verification or a
library match. It grants no source attestation, baseline, first commitment or
sender ballot. Existing `speechEvents` unknown-sender/private events are unchanged.

**ER4 audio release is pending.** No reviewed translations or public clips for
this phrase were supplied in the authorized inputs. The new event is not an
assertion that the current closed PHRASEBOOK-A manifests contain it. A reviewed
registry/contract decision and validated public PCM clips for en, ha, sw, hi and
fr are required before multilingual cached-audio activation. Do not substitute
English or synthesize an alert through cloud TTS. Q11 records this dependency;
the engine performs no Firebase writes or audio generation.

## Device-local balance checkpoints

Both engines expose `tracker.exportState(now)` returning a string and
`BalanceTracker.restoreState(serialized, now, coverageContinuous = false)`
returning a new tracker. `now` is receive-clock time in milliseconds; TypeScript
uses `number`, Kotlin uses `Double`. Save the returned string verbatim in private
device storage. **Never put it in QR payloads, Firestore, analytics or public
caches.** It contains account identifiers, posted balances and normalized
original-message duplicate material. It is local state, not sender attestation.

The version is `BALANCE-A`. Its compact JSON root has exactly, in this order,
`version`, `savedAt`, `baselines`, `seen`. Baseline rows have exactly `sender`,
`account`, `currency`, `value`, `eventTime`, `profile`, `receivedAt`; duplicate rows
have exactly `sender`, `message`, `receivedAt`. Fields use the order shown.
Rows are strictly ordered by the existing encoded identity key using unsigned
UTF-8 byte comparison: baseline keys are sender length, sender, account length,
account and currency; duplicate keys are sender length, sender and normalized
message. Length prefixes use UTF-16 units on both platforms. Duplicate rows and
multiple currency baselines for the same sender/account reject. Sender strings
must be nonempty, normalized and at most 144 UTF-8 bytes; accounts must be
nonempty, normalized and at most 128 scalars. Baseline profiles must be supported,
monetary and agree with their currency. Values are canonical signed minor-unit
integer strings of at most 1,024 characters. Only posted balances are stored.

Each array holds at most 1,024 rows. Ingest evicts the oldest receipt, then the
smallest byte-order identity key, when its corresponding row cap is exceeded.
The serialized checkpoint is at most 262,144 UTF-8 bytes. Oversized exports
reject without truncating history or changing state. Ingest validates a staged
copy of the resulting rows and rejects it at `balance-state-size` if it would
exceed that limit, reserving all 16 digits for the largest valid `savedAt`.
Clock growth alone therefore cannot make accepted rows too large to export.
Restore requires the same clock headroom, including for externally supplied
checkpoints. It checks the size
before parsing and limits JSON nesting to the schema's three levels, ignoring
brackets inside quoted strings. It requires exact canonical JSON: altered key
order, whitespace, duplicate keys, alternate escapes or number spellings reject.
Unknown keys and malformed rows reject, including rows already old enough to
expire. Restore never merges into an existing tracker.

All checkpoint clocks and row timestamps must be nonnegative safe integers
(at most 9,007,199,254,740,991), with row timestamps at most `savedAt` and
`savedAt` at most `now`. Both monetary baselines and duplicate rows expire when
`now - receivedAt >= 86,400,000`; exports never renew that receipt time. Ingest
applies the same expiry. A successful export or restore sets a receive-clock
floor of `now`; earlier subsequent receives and backwards checkpoints reject.
An export also cannot precede the latest receive, including duplicate receives.
Ingest rejects finite negative, fractional or unsafe timestamps, and sender
timestamps later than `receivedAt`, at `balance-state-time`; it never clamps a
sender timestamp. Nonfinite ingest timestamps retain the `balance` rejection.
Nonportable senders and stored account/value/profile/currency rows reject at
`balance-state`. Empty or whitespace-only messages already reject during
normalization at `normalized-limit`. All checks, arithmetic, expiry and eviction
run on staged state before updating rows or clocks. Rejected ingests leave the
tracker intact; every accepted sequence can export and restore at a valid clock
at or after its latest receive and checkpoint floor.

Restore retains monetary baselines only when `coverageContinuous` is explicitly
`true`. This is the adapter's attestation of uninterrupted listener coverage:
the engine trusts the stored baselines and performs no integrity or authenticity
check. A stale baseline after an unreported gap yields a false warning, not a
hidden mismatch; forging a baseline requires device-storage write access.
With omitted/false continuity it drops baselines and retains unexpired duplicate
history. Time elapsed alone proves no listener continuity. Existing currency,
profile, event-order and coverage-gap resets still apply. Even a duplicate with
an explicit gap or out-of-order marker clears that known source/account's
baseline without replaying or establishing a new one. Missing-account alerts
still create no baseline (Q1), and available balances never become posted ones.
The stricter duplicate discontinuity behavior and 1,024-row ingest eviction are
**Pending owner ratification (applied meanwhile)**, as recorded in Q9.

| Rejection stage | Policy |
|---|---|
| `balance-state` | Nonportable ingest identity or stored baseline; malformed schema, noncanonical JSON, invalid identity/value/profile, excessive nesting, duplicate or unordered rows. |
| `balance-state-version` | Unsupported version; no migration or fallback. |
| `balance-state-size` | Candidate ingest exceeds the reserved checkpoint byte limit, or checkpoint byte/row limit exceeded; no export truncation. |
| `balance-state-time` | Invalid/future timestamp (including ingest `eventTime > receivedAt`), unsupported clock or receive-clock rollback. |

Expired valid rows are discarded rather than rejected. Valid continuous restores
preserve the live tracker's arithmetic, duplicate results and deterministic
eviction. All validation and serialization complete before a successful export
prunes rows or advances its clock; failed export leaves state intact. These
fail-closed version choices are recorded as Q7–Q9 in [QUESTIONS.md](QUESTIONS.md).

## Installation and reading

`installFrame` verifies the canonical hash, grammar, pinned Unicode, typing,
literal evidence and mandatory structural negatives, and precomputes immutable
KMP tables for subsequent matches. Its returned object is
immutable and registered locally; `matchLibrary` rejects fabricated installed
objects. Run `selectReading` using the exact observed source's sender plan and
current confirmed records. Supply the installed hash and typing digest in its
context, with the verified enabled model and optional tariff catalog. Use the
selected reading's kind when matching library entries and its steps when
building speech events. Normal speech requires current source/type/reading
confirmation; a text match alone is insufficient.

Pass intake metadata as the third argument to `matchLibrary(frames, text,
{otpSignal, uncertainCode, redacted})`. `prepareTeaching` accepts those same
fields. OTP, uncertain-code and redacted intake stops before frame matching or
teaching. `planUnknownRequest(text, consent, proof?, intake?)` also makes zero
calls for these signals or known OTP text, even with consent.

Platform adapters must derive `sourceVerified` from the actual SDK's
`ON_DEVICE` enum, and derive source/category/provenance booleans from verified
local metadata. A display string, notification title or requested inference
mode is not that evidence. Inference helpers return request **plans**; their
`calls` field counts permitted dispatches, not measured SDK calls. No SDK,
Firestore, audio or device integration is simulated as live evidence here.

`scan`, `serialize`, digest constructors and `buildStructure` are lower-level
primitives. They deliberately support isolated spec fixtures such as D; they do
not authorize publishing, installation or speech. D fails admission; P is the
admitted positive. `scanNormalized` is a direct scanner primitive for S11's
malformed capture unit; ordinary intake uses `scan`, which normalizes first.

Errors expose only `EngineError.stage`, never original values. Samples,
extractions, audit IDs, offsets, phone pairings, speech event values and balance
state remain local. Speech events are for local playback; they are not cloud
TTS payloads. Hashes, sender provenance and two-account votes do not prove an
institution's authenticity.

See [vectors/README.md](vectors/README.md) for the language-neutral JSON contract,
[QUESTIONS.md](QUESTIONS.md) for the adopted review answers and
[REPORT.md](REPORT.md) for the file inventory and validation results.
