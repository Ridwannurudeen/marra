# Engine implementation report

## Practice and paste fix 1, 22 November 2026

Both engines isolate the three practice institution phrases using the pinned
Unicode 15.1 C/F fold and original letter (L*) or decimal digit (Nd) runs.
Punctuation and text edges form boundaries; Unicode letter/digit adjacency,
Bankers and SuperKite remain distinct. Intake checks precede teaching audits
and library scanning, including broad frames that can capture a whole practice
name as a holder. Shared vectors cover punctuation, lower/mixed case, Kelvin
folding, mixed scripts and the U+0345/İ folding boundary cases.

`pastedSpeechEvents` requires `source: { kind: "paste" }` and rejects other or
missing sources at `source` before OTP shortcuts or text handling. Valid paste
quarantine behavior and ordinary unknown-listener warnings are preserved.
TypeScript practice now runs the same admission, typing, semantic and kind
checks as Kotlin; both pass `reading.steps` to practice speech. Kotlin's two
practice input overloads share one normalized processing body without repeating
the intake OTP check. The two ER3 derived cases have an explicit provenance list.

Regression-first runs reproduced both reported security gaps. Independent
read-only review found no remaining issues.

| Check | Result |
|---|---|
| TypeScript `npm --prefix engine/ts test` | **996 passed**, zero failures/skips. |
| Standalone `tsc --noEmit` and TypeScript build | Passed. |
| Kotlin `clean test --dependency-verification strict`, Temurin 21.0.13.1+2 | **946 passed**, zero failures/errors/skips across 13 suites. |
| Shared families | **ER3: 126 cases; ER4: 45 cases.** Added 44 boundary/isolation cases and 12 source cases. |
| Shared inventory | **865 concrete cases in 104 vectors across 13 families.** |
| Derived hashes | **10/10 passed**; both ER3 case IDs explicitly pinned. |
| Differential cross-check | **154,000 paired calls across 77 APIs**, zero common-domain divergences; **2,028 compact-JSON comparisons** pass. |
| Rejection coverage | Every declared reachable stage hit, including paste `source`; complete successful outputs also compared. |
| Existing exceptions | Two Q5 metadata differences and one TS-only undefined-payload rejection remain separately asserted. |

Changes remain within `engine/`, with no commit or Firebase commands. This
engine report preserves the earlier validation records below.

## Practice and paste, ER3 and ER4, 22 November 2026

Both engines now expose `preparePractice`, `readPractice` and
`pastedSpeechEvents`; exact TypeScript and Kotlin signatures are in
[README.md](README.md#synthetic-practice-and-pasted-message-speech).
The closed debit/credit fixtures contain only R77 literals, exact NGN_DOT
typing and existing synthetic phrase steps. One-alert practice values remain
local. Pasted speech supplies the requested caveat followed by private-message,
with OTP/uncertain-code and redaction taking precedence and no sender/numeric
capability. Ordinary unknown-listener/private speech remains unchanged.

Independent review reproduced a production-isolation bypass: a broad frame with
an empty first anchor could capture part of a practice bank name as holderName.
New regression tests failed before the fix. Both engines now reserve the three
exact R77 full-name phrases at production sample intake, structure, installation
and library matching. Tests cover audit-blanked names, prefixed literal names,
ordinary generic matches, Bankers substring controls and quarantine precedence.
The final independent read-only review found no remaining runtime/parity issues.

| Check | Result |
|---|---|
| TypeScript `npm --prefix engine/ts test` | **937 passed**, zero failures/skips. |
| Standalone `tsc --noEmit` and TypeScript build | Passed. |
| Kotlin `test --dependency-verification strict`, Temurin 21.0.13.1+2 | **888 passed**, zero failures/errors/skips. |
| New shared families | **ER3: 82 cases; ER4: 33 cases; 115 total.** All 11 existing families and their expectations match HEAD after checkout CRLF normalization. |
| Shared inventory | **809 concrete cases in 104 vectors across 13 families.** |
| Derived hashes | **10/10 passed**, including two independently constructed ER3 canonical preimages. |
| Differential cross-check | **154,000 paired calls across 77 APIs**, 2,000 per API, zero common-domain divergences; **2,028 compact-JSON comparisons** pass. |
| Rejection coverage | Every declared reachable stage hit, including practice, input, OTP, normalization/scanner failures and production practice-isolation. Complete successful outputs also compared. |
| Existing exceptions | Two Q5 metadata differences and one TS-only undefined-payload rejection remain separately asserted. |

See [CROSS-CHECK.md](kotlin/CROSS-CHECK.md) and
[cross-check-results.json](kotlin/cross-check-results.json) for per-API counts.
Q10 records the closed practice API and reserved-name policy.
**ER4's reviewed five-language translations and public PCM clips are not
supplied or verified.** Q11 records that outstanding acceptance gate and the
required phrasebook and Firestore contract coordination. The engine event is not
evidence of multilingual audio readiness; no silent English fallback or private
cloud TTS is authorized.

Only `engine/` was edited. No commit, Firebase command, deployment or submission
was performed. Existing work outside the engine was preserved. This report is the
durable engine record; the earlier records retain historical counts.

## Balance checkpoint fix 1, 22 November 2026

Both engines reject unexportable rows at ingest without clamping timestamps or
changing live state on rejection. Checkpoint byte sizing reserves the largest
valid clock spelling at ingest and restore. Teaching and confirmation share one
category-context helper per engine. Q9 documents adapter attestation, trusted
stored baselines, false warnings after unreported gaps and pending ratification
of duplicate discontinuities and 1,024-row eviction.

| Check | Result |
|---|---|
| TypeScript tests | **811 passed**, zero failures/skips. |
| `tsc --noEmit` | Passed. |
| Kotlin clean offline build, strict dependency verification, Temurin 21.0.13.1+2 | **768 tests passed**, zero failures/errors/skips. |
| Accepted-ingest property | 64 seeded sequences of 32 events per engine; accepted prefixes round-trip, rejected ingests preserve state. Separate row/byte cap and clock-digit boundary regressions pass. |
| Differential cross-check | **148,000 paired cases across 74 callables**, zero common-domain divergences; **2,028 compact-JSON comparisons** pass. |
| Existing exceptions | Two Q5 metadata differences and one TS-only undefined-payload rejection verified separately. |
| Derived hashes | **8/8** pass. |
| Unicode reproducibility | Both generators match all six verified sources. |

The [per-stage table](kotlin/CROSS-CHECK.md) and
[machine-readable results](kotlin/cross-check-results.json) contain the final
cross-check counts. Only `engine/` was changed; no commit or Firebase command.
The earlier TypeScript and Kotlin records below retain their historical counts.

The following implementation record was completed locally on 21 November 2026.
No Firebase command, submission, push or deployment was performed, and private
evidence held by the owner was not opened.

## Kotlin fix 1

The Kotlin review fixes and matching TS boundary changes are complete within
`engine/`: finite balance timestamps, fail-closed safety flags, malformed
teaching input rejection, required catalog fields and the 2,000-page bound.
Plugin classpath locks and 102 artifact SHA-256 entries are enforced by a clean
strict offline build. Fixture tests no longer read working-copy specs.

Kotlin fix validation: **748 TS tests, 706 Kotlin tests, eight derived hashes and
both Unicode regeneration checks pass**. The differential runner compares
**140,000 paired calls across 70 callables (2,000 each)** plus **2,028 compact-JSON
inputs**, with zero common-domain divergences. Two existing Q5 metadata
differences are explicitly asserted separately and were ratified by the owner
on 22 Nov 2026; one additional TS-only undefined-payload case reaches `payload`.

The full [fix report](kotlin/REPORT.md) records every TS change and spec decision.
The [per-stage hit table](kotlin/CROSS-CHECK.md) covers every API's reachable
rejection stages, with [machine-readable results](kotlin/cross-check-results.json)
and explanations for the defensive unreachable `structure` guard and the
non-JSON `payload` boundary. No commit or Firebase command was performed.

## Validation

| Check | Result |
|---|---|
| TypeScript `npm --prefix engine/ts test` | **748 passed, 0 failed, 0 skipped**; includes strict TypeScript checking. Original TypeScript implementation: 742; six review regression tests added by the Kotlin parity fixes. |
| Shared JSON runner | **645 concrete cases + 1 source-inventory test + 1 B14 adapter regression**; all 77 named section-12 IDs, all 13 constructed digest rows, all six Unicode source rows. |
| Additional tests | 20 builder/privacy, 22 core/property, 9 teaching-to-reading integration, 2 policy-boundary, 12 Unicode, 22 original fix-1 boundary, 5 scanner/decoder, 3 derived-hash and 6 Kotlin parity regression tests. |
| Requested properties | Adversarial KMP comparison/visit bounds through 131,072-scalar primitive inputs; maximal 15 searched anchors; 256 Unicode/empty-edge serialization round trips; every pinned Unicode N scalar is blanked and rejected as a literal. |
| Complete NFC corpus | 19,074 rows, 95,370 NFC invariants, 270,317 additional assigned-scalar identity checks. |
| Unicode tables | All 1,530 selected C/F fold mappings; category and decimal values checked at every one of 1,114,112 code points. |
| Initial browser validation | **196/196 shared cases passed** in headless Chrome 157.0.8103.79 before fix 1; not rerun for this review. Host `String.prototype.normalize` and runtime `fetch` were replaced with throwing functions during that run. |
| Build | `npm --prefix engine/ts run build` passed. Browser/Node ES modules and declarations emitted. |
| Unicode reproducibility | `npm --prefix engine/ts run unicode:check` passed; all source hashes/lengths and generated table bytes match. |
| Derived hashes | `python engine/scripts/check-derived.py`: **8 checked, all OK**; recomputed with `hashlib` from each marked vector's own hex and byte length. Python lint and format checks also passed. |
| Original TypeScript working tree | `git diff --check` passed. No tracked pre-existing files changed during that implementation; the later Kotlin parity fixes above update existing engine files. |

Node v24.22.3 and npm 11.19.1 were used. The engine has zero runtime dependencies.
SHA-256 uses asynchronous WebCrypto `crypto.subtle.digest` in Node and browsers.
The browser smoke used the locally installed Playwright 1.60.0 only as a test
driver; it is not an engine dependency. Real device, SDK, Firestore Rules and
audio-release gates remain separate from these deterministic engine tests.

Review regressions cover coercible enum fields, stale currency baselines,
mandatory-audit omission, contradictory retained ISO currency, discriminator
phrases incorrectly joined across blanks, redacted empty bodies, and
contradictory literal direction/kind claims. Each reproduced failure was fixed
and its regression now passes.

## Original TypeScript fix 1 diff summary

- Require positive kind/direction discriminator evidence; allow only the approved
  fee/debit exception with a fee slot and no amount slot.
- Thread OTP/uncertain-code/redaction metadata through public intake and make
  known OTP or redacted unknown requests dispatch zero calls.
- Reject any exact or folded flagged-token text surviving the audit filter.
- Precompute immutable KMP tables on installation, reuse them during matching,
  restrict the duplicate validation block to empty final anchors, and share the
  strict UTF-8 decoder between normalization and canonical parsing.
- Forward B14 classification/blocklist fields, mark eight U/C hashes as derived,
  and add the Python checker plus 31 regression tests. Fee-only arithmetic with
  both amount and fee present expects 9900, not 8900.

## Review answers

[QUESTIONS.md](QUESTIONS.md) records each as **Answered 21 Nov**:

1. Missing account: keep no baseline for version A.
2. Single alert: direct `ONLY_ON_DEVICE` private extraction; no template, hash or
   frame storage. Fewer than four distinct public samples still reject.
3. Conflicting kinds: approve only the specified fee/debit exception; all other
   conflicting mixes remain rejected.

It also explains C09's independent primitive limit checks for later-stage byte
boundaries that cannot be reached without exceeding an earlier limit. No
normative digest was changed.

## Unicode source-byte check

All six files were fetched from the exact Unicode repository/version cited by
the specification. Both their byte lengths and SHA-256 values match the spec.
The compact generated runtime table is 126,124 bytes.

| File | Bytes | Verified uppercase SHA-256 |
|---|---:|---|
| UnicodeData.txt | 1,914,200 | `2FC713E6A31A87C4850A37FE2CAFFA4218180FADB5DE86B43A143DDB4581FB86` |
| PropList.txt | 136,397 | `05672956317B6296BC2EC3D6CEF1F6452B57FF4F2EFC6DC55B0A19277D5FCFD1` |
| CaseFolding.txt | 84,870 | `4E55ACFDC32825A22E87670E9056A3BF94AD7C5400065778E9E10F8314372BCF` |
| NormalizationTest.txt | 2,625,136 | `871238E37E3BE0696EC2BD0891119A041B052DA1A84485EDA05A5438724B223E` |
| CompositionExclusions.txt | 8,888 | `59D2D9E3DFDF0A999CF9DAE11D594F053631222679A2F5710315EA07F7FE82AF` |
| DerivedNormalizationProps.txt | 1,355,530 | `8875DCCEE2BC1A7C1FE568A3B502A9E78C9E0495AFD96B6568B4294D0ED1F7E1` |

## Original TypeScript added file list

Build output and installed development dependencies are ignored by the existing
repository rules. The original TypeScript implementation files were:

```text
package.json
engine/README.md
engine/QUESTIONS.md
engine/REPORT.md
engine/scripts/generate-unicode.mjs
engine/scripts/check-derived.py
engine/vectors/README.md
engine/vectors/B.json
engine/vectors/C.json
engine/vectors/DIGEST.json
engine/vectors/P.json
engine/vectors/S.json
engine/vectors/SENDER.json
engine/vectors/T.json
engine/vectors/U.json
engine/vectors/UNICODE.json
engine/unicode/README.md
engine/unicode/LICENSE.txt
engine/unicode/15.1.0/manifest.json
engine/unicode/15.1.0/UnicodeData.txt
engine/unicode/15.1.0/PropList.txt
engine/unicode/15.1.0/CaseFolding.txt
engine/unicode/15.1.0/NormalizationTest.txt
engine/unicode/15.1.0/CompositionExclusions.txt
engine/unicode/15.1.0/DerivedNormalizationProps.txt
engine/ts/package.json
engine/ts/package-lock.json
engine/ts/tsconfig.json
engine/ts/tsconfig.build.json
engine/ts/src/index.ts
engine/ts/src/errors.ts
engine/ts/src/unicode.ts
engine/ts/src/unicode-data.ts
engine/ts/src/lexicon.ts
engine/ts/src/builder.ts
engine/ts/src/privacy.ts
engine/ts/src/typing.ts
engine/ts/src/canonical.ts
engine/ts/src/scanner.ts
engine/ts/src/digests.ts
engine/ts/src/sender.ts
engine/ts/src/reading.ts
engine/ts/src/speech.ts
engine/ts/src/balance.ts
engine/ts/src/policy.ts
engine/ts/src/engine.ts
engine/ts/test/vectors.test.ts
engine/ts/test/unicode.test.ts
engine/ts/test/builder.test.ts
engine/ts/test/core.test.ts
engine/ts/test/engine.test.ts
engine/ts/test/policy-boundary.test.ts
engine/ts/test/review-fix1.test.ts
engine/ts/test/scanner-boundary.test.ts
engine/ts/test/derived.test.ts
```

## Follow-up (22 Nov; low stakes, not blocking)
- The practice-isolation guard requires exactly one plain space between "kite/marra/cedar", "practice" and "bank". Hyphen, double-space and NBSP variants are not caught. Practice names are invented, so this is low risk; tighten it to "any run of non-letter, non-digit separators" in a later pass.
