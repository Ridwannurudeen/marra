# Shared template vectors

These JSON files are the common input and expected-output source for the TypeScript
and Kotlin engines. Their authority is `docs/SPEC-template.md`, revision 4, and the
referenced digest and sender-grammar sections of `docs/SPEC-firestore.md`. Plan v2
wins conflicts. All names, account labels, messages, sources and codes are invented.

## Format

Each file has this structure:

```json
{
  "family": "U",
  "version": 1,
  "vectors": [
    {
      "id": "U01",
      "spec": "docs/SPEC-template.md#12",
      "description": "Whitespace normalization and scalar token spans",
      "cases": [
        {
          "name": "normalize",
          "operation": "normalize",
          "input": { "text": "a\u00a0b" },
          "expected": "a b"
        }
      ]
    }
  ]
}
```

`spec` uses a repository-relative path followed by a numbered section or
`digest-check`; it is a source locator, not an assumed rendered Markdown slug.
Every case is concrete. Array permutations, whitespace runs, language phrases and
limit members have already been expanded; consumers do not execute fixture code.

Strings use JSON Unicode escapes, including surrogate pairs for supplementary
scalars. The isolated `\ud800` and `\udc00` fixtures intentionally describe invalid
native strings and must reach the engine's strict native-string decoder. Do not
replace them with U+FFFD. `hex` is uppercase hexadecimal **bytes**, not text to
hash. Decode it before passing bytes to an engine. `canonical` contains actual
U+001E/U+001F after JSON decoding. Never hash JSON quotes, printable escape
spellings, an inserted BOM or a terminal newline.

Eight U/C cases and two new ER3 practice cases whose hashes are not printed in
the spec carry the case-level
marker `"derived": "sha256(hex)"`. Run `python engine/scripts/check-derived.py`
from the repository root to recompute all marked hashes with Python `hashlib`
from each case's own `input.hex` or `expected.hex`, including its byte length.

Offsets and lengths called scalar lengths count Unicode scalars, independently of
UTF-16 length, graphemes and UTF-8 bytes. Tokens have `{text,start,end}` with
half-open scalar offsets. All counts and decimal money results are exact; minor
units are decimal strings. `other` is an ordered list or null.

Successful guarded operations use `{ "ok": true, ... }`; rejected operations use
`{ "ok": false, "stage": "..." }`. A rejection stage identifies the first
governing guard for that input, not an implementation-specific error message.
Operations whose natural result is a string, boolean, array or digest description
use that result directly. Expected structured outputs are the specified observable
projection: adapter code may remove engine diagnostics, but must compute every
expected field from actual engine behavior and must execute every case.

`numbers.json` preserves every case; only its public spec citations have changed.
When added language support changes a
historical rejection, `numbers-more.json` declares a top-level `supersedes` array.
Each entry identifies the original vector `id`, exact `cases`, replacement vector
`by`, and a `reason`. Its `now` array contains concrete cases with the same names
and operations, explicit current inputs and successful `expected` outputs, plus
`originalExpected` for the unchanged historical input. All three runners validate
these references, run the original inputs against `originalExpected`, run every
`now` success case, and run the replacement rejections. They never rewrite loaded
fixture inputs or silently skip a superseded case.

The three `NUMBERS-REJECT` Yoruba language sentinels are superseded by
`NUMBERS-MORE-REJECT`, which uses `und`. The original `yo` spell and amount inputs
now succeed. The original parse input is English `one`, so it now rejects at
`number-words`; the explicit current parse case uses canonical Yoruba `ọ̀kan`
and succeeds with 1. The amount sentinel retains its original minor-unit value
`1` (0.01 naira), including in the positive case. The generator emits this
metadata and the replacement vector, so regeneration preserves the declaration.

## Operation contracts

| Operations | Meaning |
|---|---|
| `normalize`, `fold`, `tokenize`, `numberToken` | Pinned Unicode normalization, separate C/F comparison folding, scalar-offset tokenization and membership in the complete category N union. `normalize` accepts `text` or decoded `hex`. |
| `lcs`, `partition`, `structure` | Earliest-pair LCS, exact discriminator/sender partitioning, and deterministic public-word auditing before full admission. Optional `verifiedInstitutionNames` approve only complete runs adjacent in every sample. Proposed model spans never set structural boundaries. |
| `auditLiterals`, `veto`, `teachGate`, `typingPlan` | Fixed EN/FR single-word vocabulary, complete contiguous discriminator phrases, punctuation and verified-name decisions over literal tokens with sample occurrences; copied whole-token veto and the sole currency exception. `veto` also accepts `sample: {text, retainedTokenIndices}` to refuse any retained token overlapping a copied personal surface in that sample. Sensitive-category and unsupported-composite checks remain mandatory. No model audit result is accepted. |
| `publicWords` | The complete folded `PUBLIC_WORDS` set, sorted by UTF-8 bytes. The static shared array checks exact list parity, including unexpected additions. |
| `admit`, `anchorEdges`, `parseCanonical`, `serialize` | Admission with the mandatory negative corpus, edge grammar at each named boundary, strict wire parsing/hash-ID checks, and exact canonical output. `serialize` returns `{canonical,hex,byteLength,hash}`. Metadata in C04 is excluded from the skeleton preimage. |
| `limits` | A primitive named limit check on the supplied concrete text, returning `ok`, `actual`, `limit` and `stage` on rejection. This isolates the spec's byte/scalar/token boundary units. |
| `capture`, `scan`, `scanRaw`, `kmp`, `selectMatch`, `extract`, `money`, `time` | Capture/type validation, normalized literal scanning, a direct already-normalized scanner unit, scalar-start literal occurrences, ambiguous-match refusal, ordered semantic extraction, exact money and time parsing. `scanRaw` exists only to exercise the malformed adjacent-space S11 unit; the public scan operation normalizes its input. |
| `detect` | Ordered role recognition, protected structural-token occurrences and OTP quarantine. Language records preserve every explicitly listed row, including shared entries; a language label does not limit the safety detector to that language. |
| `sender`, `source` | Pure public-key grammar validation and source-provenance policy from synthetic intake evidence. A `public` result is grammar/provenance eligibility, not proof that a real institution or device was verified. |
| `shape`, `unknownSpeech`, `inference` | Value-free shape production, refusal of unsupported numeric speech, and a deterministic SDK request plan from consent/model-availability evidence. These cases perform no SDK or network calls. |
| `speech`, `otpPolicy` | Speech-policy projections and secret-code quarantine. `speech` checks only named required/forbidden events, balance access, name voice category and ordering. `otpPolicy.phraseId` is a closed event ID. Only `secret-code` has normative English text: `Secret code. Tell no one.`; generic private-message wording is deliberately not invented. |
| `balance` | A baseline event followed by an event, yielding comparison, exact expected value and resulting baseline. Suppressed arithmetic has a null expected value. A duplicate also suppresses replay; available balances have no arithmetic claim. |
| `prepareConfirmation`, `prepareTeaching` | Complete audited paste confirmation bound to `existingHash`, or listener-only first preparation. The ER1 family checks identical preimages, rejection guards and paste's absent sender capability. |
| `preparePractice`, `readPractice` | Fixed, value-free R77 debit/credit descriptors and one-alert synthetic offline reads. ER3 checks exact bytes/digests, local typed values and numeric practice events, OTP precedence, scanner failures and refusal to import practice into production. |
| `installFrame`, `matchLibrary` | Production installation and matching; ER3 checks that all three reserved R77 full-name phrases reject at `practice-isolation`, using Unicode 15.1 case folding and boundaries at text edges or original scalars outside categories L* and Nd, including punctuation, mixed-script text and broad frames that could otherwise capture the name as a holder. Ordinary generic matches, Bankers and SuperKite substring controls, and adjacent Unicode letters/digits remain accepted. |
| `pastedSpeechEvents` | ER4 requires `source: { kind: "paste" }` at stage `source` before flags or text, then complete ordered events: OTP/uncertain-code quarantine first, redacted private-only next, otherwise pasted-message then private-message. Caller verification/field metadata never grants sender or numeric speech. This is an event-policy test, not evidence of reviewed translations or installed audio. |
| `balanceExport`, `balanceRestore` | ER2 checkpoint export or restore followed by continuation events and re-export. Inputs supply synthetic events, checkpoint times, optional canonical serialized state and explicit coverage continuity. Checks include expiry, separation, ordering, discontinuities, malformed/oversized/versioned state and exact canonical bytes. State remains device-only. |
| `readingSelection` | Exact selected confirmed digest and compatible hash/typing/kind/effect/fee semantics. Another digest cannot substitute after takedown. Compact fixture entries inherit the full valid DIGEST-READING-P payload in the test adapter before their explicit mutations are applied. |
| `privacy` | An outbound canary audit over supplied synthetic SDK/Firestore/audio envelopes and their measured compact-JSON UTF-8 byte totals. Local-only values are never counted as outgoing bytes. The deliberate leak control must fail the audit. This is not evidence that a live integration has passed I06/P10. |
| `sha256`, `typingDigest`, `readingDigest`, `accountTag`, `senderDigest`, `behaviourDigest`, `unicodeFile` | Raw-byte hashing, exact constructed digest preimages, and raw source-file byte/hash checks. Constructor cases retain the source appendix's independent exact preimage and expected digest. Unicode paths resolve relative to this directory. |

## Fixture inventory

| File | Vector IDs | Concrete cases |
|---|---|---:|
| `U.json` | U01–U11 | 148 |
| `B.json` | B01–B19 | 191 |
| `C.json` | C01–C10 | 79 |
| `S.json` | S01–S12 | 28 |
| `T.json` | T01–T05 and the section-12 prose vector OTHER-LIST | 24 |
| `P.json` | P01–P20 | 113 |
| `SENDER.json` | SENDER-GRAMMAR, from the referenced Firestore grammar | 32 |
| `DIGEST.json` | All 13 constructed appendix rows | 24 |
| `UNICODE.json` | All six original Unicode 15.1.0 data-file rows | 6 |
| **Original families subtotal** | **77 named section-12 IDs, 2 supplemental vectors, 13 digest vectors, 6 file vectors; unchanged expectations** | **645** |
| `ER1.json` | ER1-CONFIRMATION | 15 |
| `ER2.json` | ER2-LOCAL-STATE | 34 |
| `ER3.json` | ER3-CLOSED-TEMPLATES, ER3-OFFLINE-READ, ER3-PRODUCTION-ISOLATION | 126 |
| `ER4.json` | ER4-PASTED-PROVENANCE | 45 |
| **Non-number subtotal** | **104 vectors across 13 families** | **865** |
| `numbers.json` | Frozen original number cases; six language vectors, six amount vectors and NUMBERS-REJECT | 2,721 |
| `numbers-more.json` | Fourteen language vectors, independent Chinese/Yoruba regressions and NUMBERS-MORE-REJECT | 6,007 |
| **Total** | **134 vectors across 15 families** | **9,593** |

The added family includes 67 independent Chinese regression cases, 57 Yoruba
contraction cases and three `und` rejections. The three positive `supersedes.now`
cases execute in addition to this concrete-vector inventory; the three original
superseded inputs still execute unchanged.

The TypeScript runner loads all files, dispatches each case to production engine
behavior and checks the section-12 inventory against the specification. Kotlin
should load these same files rather than copying expected outputs into source.

`TYPING-FIX2.json` adds 54 shared cases covering all 35 distinct typing refusal
sub-checks, constant redaction, retained-value vetoes and reader behavior. Its six
host cases use the P1 truth fields, with `holder_name` and `available_balance`
renamed to the engine field ids and the P1 `other` surface placed in an array.
Derived sample surfaces are projected through the original source field offsets
and unchanged literal delimiters. The file records both source hashes and the
source case ids; no blank-role output is used to construct extraction truth.

`TYPING-FIX3.json` adds 24 shared derivation/preparation cases, 12 defect replays
and five fallback contexts consumed by both engines. The fictional defects cover
missing, extra, money-format, wrong-span and swapped-field outputs. They are
synthetic device-style cases: earlier gate recordings contain no extracted
surfaces and cannot establish the original difference classes. Money comparisons
reuse `parseSlot`; invalid grouping and existing preparation refusals remain.
Consensus selects only a unique unoccupied role supported by every sample except
one, with at least four samples, and returns sample indices for re-extraction.
Fallback contexts check singleton availability, capture shapes and individual
`PUBLIC_WORDS` membership for both adjacent anchors.

D/Teach-D are structural, serialization and scanner units. D deliberately fails
admission because it structurally matches the mandatory `debit offer...` negative.
P/Teach-P are the admitted end-to-end positive. A structure result does not itself
authorize installation, a commitment or speech.

All six Unicode files are checked as original fetched bytes, before decoding or
line-ending conversion. Both engines additionally have to pass the complete
15.1.0 `NormalizationTest.txt` corpus; the six hash fixtures alone are insufficient.

Some byte-limit one-over inputs necessarily also exceed a tighter scalar bound,
and normalization cannot increase UTF-8 byte length beyond the already checked raw
cap in these fixtures. C09 therefore uses the production primitive named-limit
checker to exercise each unit independently, while full pipeline checks enforce
the earlier rejection. The missing-account baseline case fails closed by refusing
to establish a comparable baseline; see `engine/QUESTIONS.md` for its specification
clarification. Platform/SDK evidence in P is synthetic and leaves real P4/I01–I10
device and release gates outstanding.
