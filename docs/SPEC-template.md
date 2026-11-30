# Marra canonical templates, version A

Status, 29 Nov 2026: Revision 6.1 specification with implemented engines and clients. Device results and remaining gates are recorded in the [README](../README.md#measured-results). Earlier revision notes below describe the contract at their recorded dates.

## Revision 6.1 (22 Nov)

- Account tags add the private immutable per-member usage tagSalt defined in SPEC-firestore section 2. Generate 32 CSPRNG bytes once, encode uppercase hex and read the same salt from usage on every device. Reading and behavioural tag domains become `MARRA-READING-B` and `MARRA-BEHAVIOUR-B`; same-subject UIDs retain the same member, salt, budget and one-shot restrictions.
- Digest check: regenerate the two affected tag vectors with the retained script; all skeleton, typing, reading and sender vectors remain unchanged.

## Revision 6 (22 Nov)

- Identity: contributor membership, one-shot slots, budgets and account tags use the Google-subject member recipe in SPEC-firestore section 2; a new Firebase UID for the same Google account is the same member (C1/C6/C24, N2).
- Sender selection: locally hash the observed sender, use public senderHash/readingDigest pairs only at two-member support with no rival at two, and retain explicit compatible local pairing (C2/C7/C14/C20).
- Reader eligibility: only a sender-bound or locally paired frame participates in production match selection; report incompatible overlaps and refuse their ordinary reading instead of silently suppressing it (C22). S06's legitimate two-empty-edge frame remains supported.
- Typing lock: require strict majority `typeSupport[digest] * 2 > teacherCount` on every first-lock path; later read readiness remains two supporters of the immutable lock (C4/C8/C23).
- Storage: get-only registries, zero-offset cursor lists, member-owned practice sessions, independently addressable fallback typings, exact-digest bans and freeze/cleanup/change/verify/unfreeze manifest rotation follow SPEC-firestore Revision 6. Engine/adapters are requested separately in [RULES-REV6-ENGINE-REQUESTS.md](RULES-REV6-ENGINE-REQUESTS.md).
- Digest check: only DIGEST-PROPOSER-P-A and DIGEST-BEHAVIOUR-P-A change among the 13 constructed vectors; the retained generator and independent check are recorded below.

## Revision 5 (21 Nov)

- Rules mechanism: align section 5 with SPEC-firestore's equivalent whole-join grammar, one alternation-helper call per document, 4,096-UTF-16-unit pattern cap and calibrated per-evaluation expression counts; all client grammar and wire semantics remain unchanged.
- Digest check: all 13 constructed preimage byte lengths and hashes remain unchanged.

## Revision 4 (21 Nov)

- Should-fix 1: close kind/fee-slot/feeMode/fee-charged semantics under SPEC-firestore section 6 and R62; align balance arithmetic and P04/P18/P19 without changing DIGEST-READING-P.
- Should-fix 2: wrong locked typing uses the prescribed Admin SDK whole-hash purge and snapshot removal, then fresh teaching; client immutability and ordinary operation budgets still apply.
- Nits 1–3: R37 rejects an extra lang or unknown sender-plan field; step slot none is exempt from slot existence; withdrawal uses 2 accesses per write and at most 4 total.
- Nit 4: R80 requires separate numeric expression counts for maximal fallback creation and a maximal six-step reveal with a tariff, each including companion usage.
- Digest check: Python hashlib rechecks all 13 exact constructed preimages, lengths and hashes in both specifications; all bytes and digests are unchanged.

## Revision 3 (21 Nov)

- S1–S2: language-free readings under one hash namespace, confirmed/{digest} records, readingDigest-bound sender plans/local pairings and documented Admin SDK takedown in SPEC-firestore.
- S3: companion usage checks read only after-state action/target/request.time; proposal/blind predicates use 7 accesses and reveal 8 without a tariff or 9 with one. Fallback/practice creation now uses 4/3.
- S4: official Rules limits are cited below and in SPEC-firestore; one alternation helper is called per anchor, with an R80 expression-count report and exact NFC source-byte checks in R74/R77.
- S5: verified contributors discover value-free proposalTags under a known hash, independently regenerate, commit a blind digest, then attempt a matching reveal without reading another proposal.
- N1–N4 and ambiguities: a withdrawn proposer's proposal remains revealable; differing honest blind outputs require a third matching teacher; the closed vocabulary has 146 source words; a known-hash confirmed query uses 1 parent check; absent documents and shared batch request.time are explicit.
- Digest check: Python hashlib recomputes DIGEST-READING-P and DIGEST-PROPOSER-P-A without language and rechecks all 13 constructed preimages. Earlier revision notes are historical; this revision supersedes their reading paths and digest details.

## Revision 2 (21 Nov)

- Items 1–2: per-proposer private reading proposals, one charged immutable blind digest per confirmer, then a matching second-account reveal; operation budgets and Rules references agree with SPEC-firestore.
- Items 3–5: letter/mark-only verified sender names, explicit lowercase/Title-case/UPPER public-word spellings for fallback/practice, and no creator UID in practice documents.
- Items 6–7: S05 rejects at the second-occurrence ambiguity check; markerless money captures yield their non-NONE profile's ISO currency, including S10.
- Digest check: all 13 constructed preimages rechecked with Python hashlib; byte lengths and digests unchanged. The six Unicode-file rows are retained without a new download.

## Revision 1 (21 Nov)

- Items 1, 6, 7, 10, 11, 13 and 14: whole-token copied-value veto, all-number blanking, pinned blank edges, public ISO currency exception, completed five-language safety lexicon and scanner clarifications.
- Items 2 and 15: originating-address SMS identity, messaging/dialer exclusion and sender, arithmetic, balance and Android-version OTP vectors.
- Items 3–5, 8, 9 and 12: align with SPEC-firestore's separator decision, reading commit–reveal, known-hash-only unrevealed access, restricted fallback/practice literals and exact recomputed digest vectors.

## Authority and evidence

This specification defines the template contract, including minimum-anchor and non-alert hardening, copied-value vetoes and pending-reading behavior. The earlier requirements and review evidence are held privately by the owner. Storage and authorization are defined in [SPEC-firestore.md](SPEC-firestore.md); its current identity and contribution rules govern database writes.

P0 (evidence held privately by the owner: `RESULTS.md`) measured three draws at 100% on its existing extraction task, with 25/25 on-device results in each draw. It also reproduced cloud fallback when `LanguageModel` was absent. This is evidence for the web guard, not validation of this expanded specification. F2/T1 (evidence held privately by the owner: `results-run1.md`) reports malformed model-written regular expressions in run 1 and 34/35 held-out slots in run 2 when code built the template. Neither result proves canonical convergence, the full 15-slot schema, or the delete-the-model gate. No P0b held-out samples or model outputs are inputs to these documents; Revision 6 uses only the supplied Rules security-review findings.

Normative words MUST, MUST NOT and MAY describe implementation obligations. Limits and version-A choices below are design decisions, not measured results.

## 1. Objects and limits

A **frame** is a fixed sequence of literal anchors with one nonempty blank between each consecutive pair. A **typing plan** assigns a role to each blank. A **reading** assigns a kind and a language-free closed phrase plan, with confirmed alternatives keyed by their digest within one skeleton-hash namespace. Only phrasebooks and audio vary by presentation language. A **sender binding** associates a frame and exact readingDigest with an observed source. Only the frame's canonical string is the skeleton hash preimage; types, readings, senders, samples, model outputs and account identities are excluded.

| Object | Version-A limit |
|---|---|
| Raw message | 16,384 UTF-8 bytes; 4,096 Unicode scalar values |
| Normalized message | Nonempty; 16,384 bytes; 4,096 scalars; 256 tokens |
| Public teaching frame | 4–16 distinct normalized samples after partitioning |
| Private first-alert template | One or more samples; local only; no hash, commit or publication |
| Public frame | 1–15 blanks and 2–16 anchors |
| Individual anchor | At most 512 UTF-8 bytes |
| Canonical skeleton | At most 4,096 UTF-8 bytes, including its header and separators |
| Captured blank | 1–512 scalars and at most 2,048 UTF-8 bytes |
| Teaching values, audit results and offsets | Local only |

Rejection means retain the original locally, make no commit, and offer more samples or the private/unknown-alert path. Never truncate, silently drop a sample or weaken a guard to meet a limit.

## 2. Unicode and tokenization

### 2.1 Pinned character model

Use Unicode **15.1.0** data for general categories, decimal values, default full case folding and NFC. Bundle the same versioned data or a conforming equivalent on both platforms; an unverified host `\s`, `\d`, `\p{N}`, `\p{Nd}`, `trim`, locale comparator, `Character` table or normalization version is insufficient. A scalar is a code point excluding U+D800–U+DFFF. All algorithmic offsets are half-open scalar offsets in normalized text, never UTF-16 code units or grapheme indices; offsets remain local.

The normative upstream files are in the [Unicode Consortium's versioned data directory](https://github.com/unicode-org/unicodetools/tree/main/unicodetools/data/ucd/15.1.0). Their fetched file-byte SHA-256 values are:

| File | Uppercase SHA-256 |
|---|---|
| UnicodeData.txt | `2FC713E6A31A87C4850A37FE2CAFFA4218180FADB5DE86B43A143DDB4581FB86` |
| PropList.txt | `05672956317B6296BC2EC3D6CEF1F6452B57FF4F2EFC6DC55B0A19277D5FCFD1` |
| CaseFolding.txt | `4E55ACFDC32825A22E87670E9056A3BF94AD7C5400065778E9E10F8314372BCF` |
| NormalizationTest.txt | `871238E37E3BE0696EC2BD0891119A041B052DA1A84485EDA05A5438724B223E` |
| CompositionExclusions.txt | `59D2D9E3DFDF0A999CF9DAE11D594F053631222679A2F5710315EA07F7FE82AF` |
| DerivedNormalizationProps.txt | `8875DCCEE2BC1A7C1FE568A3B502A9E78C9E0495AFD96B6568B4294D0ED1F7E1` |

NFC means canonical decomposition, canonical ordering and canonical composition as specified by [UAX #15](https://www.unicode.org/reports/tr15/); it does not mean compatibility normalization. Both implementations must pass the complete pinned NormalizationTest corpus, including its NFC invariants, before shared-vector acceptance. A table implementation uses the same 15.1 CompositionExclusions and DerivedNormalizationProps files as well as UnicodeData; a host normalizer is accepted only after that conformance check. Case folding is only a separate comparison view: use CaseFolding statuses C and F, exclude S and T, then NFC that comparison view. Never replace stored anchors with folded text. Preserve case, punctuation, accents, variation selectors, emoji modifiers and U+200D ZWJ in the canonical text.

### 2.2 Normalization, in order

1. Decode UTF-8 strictly if the input is bytes. Reject overlong encodings, invalid sequences and encoded surrogates. For native strings, reject an unpaired UTF-16 surrogate instead of inserting U+FFFD.
2. Check the raw size limits. Reject U+FEFF anywhere, including an initial BOM. Reject unassigned characters (`Cn` in the pinned data), noncharacters U+FDD0–U+FDEF and every scalar ending FFFE or FFFF. Reject U+001E and U+001F; they are reserved wire separators.
3. Reject `Cc` characters except the White_Space characters listed below. Reject bidi controls U+061C, U+200E, U+200F, U+202A–U+202E and U+2066–U+2069. Do not delete invisible characters and concatenate the surrounding words. U+200B is retained and is not whitespace; an unfamiliar literal containing it still faces the vocabulary/audit rule.
4. Apply pinned NFC.
5. Replace each of the following **25** White_Space scalars with U+0020: U+0009–U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000. Collapse consecutive U+0020 to one and remove U+0020 at the two ends.
6. Check normalized limits and reject an empty result.

CRLF therefore becomes one space, as do CR, LF, NBSP and narrow NBSP. An NFD `e` followed by U+0301 becomes `é`. A mathematical digit remains a mathematical digit: do not apply NFKC. Keep the original message separately on the device for display; the normalized text is not an upload payload.

### 2.3 Tokens and comparisons

Split normalized text only at U+0020. Each maximal non-space substring is one token; record its scalar start and end. Do not use regex, grapheme segmentation, locale word boundaries or punctuation splitting. `NGN12,500.00`, `XX**12`, `{Ada}`, `👩‍💻` and `Ref:AB12` are each single tokens. Braces have no placeholder meaning.

Token equality for structure is exact NFC scalar equality. Sample ordering and all algorithmic tie breaks use unsigned UTF-8 byte lexicographic order, shorter prefix first. This is deliberately different from a locale sort and from JavaScript's default UTF-16 ordering.

`N` means the union of General_Category `Nd` (Decimal_Number), `Nl` (Letter_Number) and `No` (Other_Number). Every token containing at least one `N` scalar is wholly blanked, even if constant in every sample. This covers single digits, supplementary-plane digits, `²`, `①`, `Ⅻ` and `½`; B01/B02 exercise these cases. `\d`, `\p{Nd}` alone and a three-digit threshold are forbidden substitutes for this structural rule. Money, date, time and phone parsers still accept only the explicitly specified `Nd` decimal digits; blanking a number token does not make its capture a valid money value.

## 3. Versioned public words and frame partitioning

`LEXICON-A` identifies the following fixed discriminator tables, finalized before any version-A production hash is minted. First extract maximal runs of Unicode L or M scalars from each original NFC structural token, then apply the section 2.1 folding operation to each run; never fold a token first and use the folded output to decide its L/M boundaries. Match whole folded runs, never substrings. This secondary view is used only for discriminator recognition and does not split structural tokens. A multiword entry matches adjacent L/M-only structural tokens separated by U+0020; every token occurrence in the matching phrase is protected. Thus `mot de passe` is a three-token OTP discriminator. U10 and B18/B19 test these distinctions.

| Role | Comparison words |
|---|---|
| debit | `debit`, `debited`, `dr`, `sent`, `paid`, `débit`, `débité`, `débitée`, `envoyé`, `umetuma`, `umelipa`, `aika`, `biya`, `भेजा`, `निकासी` |
| credit | `credit`, `credited`, `cr`, `received`, `crédit`, `crédité`, `créditée`, `reçu`, `reçue`, `umepokea`, `karɓa`, `जमा`, `प्राप्त` |
| fee | `fee`, `fees`, `frais`, `शुल्क` |
| loan due | `repayment`, `overdue`, `échéance` |
| token | `voucher`, `electricity`, `jeton` |
| Negative/status modifier | `not`, `never`, `pending`, `pas`, `non`, `नहीं` |

The three safety-critical roles have explicit entries for all five initial languages; shared words are intentionally repeated by language:

| Language | Failed | Reversal | OTP / secret-code safety branch |
|---|---|---|---|
| `en` | `failed`, `declined`, `unsuccessful` | `reversal`, `reversed`, `reverted`, `refund`, `refunded` | `otp`, `passcode`, `verification`, `code`, `pin`, `password` |
| `fr` | `échoué`, `échouée`, `échec`, `refusé`, `refusée`, `rejeté`, `rejetée` | `annulation`, `annulé`, `annulée`, `remboursement`, `remboursé`, `remboursée` | `otp`, `code`, `pin`, `mot de passe`, `code de vérification`, `code à usage unique` |
| `ha` | `gaza`, `gazawa`, `kasa`, `an ƙi`, `an ki` | `an mayar`, `an maido`, `an soke`, `maidowa` | `otp`, `pin`, `lambar sirri`, `kalmar sirri`, `lambar tabbatarwa` |
| `sw` | `imeshindwa`, `haikufaulu`, `imekataliwa` | `imerejeshwa`, `imerudishwa`, `imebatilishwa` | `otp`, `pin`, `msimbo`, `misimbo`, `nenosiri` |
| `hi` | `असफल`, `विफल`, `अस्वीकृत`, `नाकाम` | `वापसी`, `वापस`, `रद्द`, `उलट` | `otp`, `एकबारगी`, `कोड`, `पिन`, `पासवर्ड`, `कूटशब्द`, `सत्यापन` |

This table defines recognition, not a claim of complete linguistic coverage. Regional/native-speaker and held-out gates still apply. A sequence may include both a fee word and a debit word; preserve its full ordered discriminator signature rather than selecting a majority role.

Partition samples first by locally observed sender identity and then by their ordered **exact structural token strings containing discriminators**. Preserve spelling and order. Thus `DR` and `CR`, `sent` and `received`, and `failed` versus no `failed` form separate groups. A debit-only teacher and the debit subset of a mixed teacher must use the same debit group. There are no optional branches or alternations of observed values.

If a discriminator occurs inside an `N` token, reject that frame for public use: the number rule would erase its meaning. For example, `NGN100(Dr)` and `NGN200(Cr)` must never become one usable directionless template. At read time, a discriminator inside a captured blank also rejects the match. This includes `Dr` or `paid` inside a counterparty: do not guess from position that it is harmless. B18 tests these conservative rejections and the nonmatching longer words `Drake`/`Unpaid`. Incompatible or uncertain kind/direction evidence always blocks a trusted reading; it is never resolved by a majority that would erase a failed/credit/debit distinction.

The base public vocabulary for unknown-alert shaping is the union of single-word folded discriminator entries, the individual words of the explicitly listed discriminator phrases, and these exact comparison words: `alert`, `bank`, `acct`, `account`, `amt`, `amount`, `bal`, `balance`, `available`, `date`, `time`, `ref`, `reference`, `from`, `to`, `on`, `at`, `end`, `desc`, `transaction`, `your`, `of`, `ngn`, `kes`, `tzs`, `inr`, `usd`, `eur`, `gbp`, `zmw`, `xof`. A phrase constituent being public does not make that word a standalone discriminator. The punctuation-only tokens `|`, `:`, `;`, `,`, `.`, `(`, `)`, `[`, `]`, `{`, `}` are also public. A separate sender-name allowlist is confined to verified public institution names, each made only of Unicode L/M runs separated by single U+0020 spaces, with no leading/trailing space or punctuation. SPEC-firestore section 2 defines its bounds and section 9 its Rules-safe literal use (R74/R80). A raw phone number, notification title or user's contact label cannot enter it.

New vocabulary/discriminator entries require two distinct Google accounts agreeing on identical normalized entries and roles, followed by an immutable new lexicon version. Never mutate `LEXICON-A` or reinterpret an existing hash. Models cannot add words directly. Production continues using a compiled, reviewed version until that new version is installed on both platforms; unsupported versions are rejected.

## 4. Deterministic structural construction

For each partition:

1. Normalize, deduplicate exact normalized messages, sort by UTF-8 bytes and enforce 4–16 distinct samples. A group's sample count is evaluated after splitting debit/credit/status variants. One alert can create an immediately useful **private** template on a Nano device; it cannot enter this public algorithm or produce a public hash.
2. From each token sequence, project only tokens containing no `N`, retaining original token indices. Choose the first sorted sample as the base. Compute the common token subsequence by successively taking the longest common subsequence with each remaining sorted projection.
3. A longest-subsequence tie is resolved by the lexicographically smallest list of matched index pairs `(currentCommonIndex, nextProjectionIndex)`. Compare the first differing pair, first its left index and then its right index. A dynamic-programming length table followed by the earliest feasible pair implements this rule. Keep every surviving token's occurrence mapping in every prior sample when pruning the common sequence. Pairwise reduction order is the sorted order from step 1, never arrival order.
4. Verify that every discriminator token occurrence, including every constituent occurrence of a matched phrase, survives in every sample's mapping. Otherwise reject. All tokens outside the resulting occurrence mappings are varying tokens or number-containing tokens and become blanks. A token without numbers found in every sample but outside the selected common alignment is still blank; occurrence alignment, not set membership, defines constancy.
5. For each gap before, between and after mapped tokens, inspect the original token indices in every sample. If the gap contains tokens in every sample, it is a blank. If empty in every sample, it is literal adjacency. If empty in some samples and nonempty in others, reject the mixed group: optional values need their own frame and enough samples. Do not discard the minority.
6. Reconstruct each sample as literal tokens and maximal blank runs, preserving one U+0020 between original tokens. Spaces bordering a blank belong to its adjacent literal anchors; spaces inside a blank belong to the captured value. Merge consecutive blanked tokens into one blank. Consecutive retained tokens become one anchor. Leading/trailing blanks have an empty first/last anchor. Every sample must now yield exactly the same anchor array or the group is rejected.
7. Run the personal-constant audit in section 5 and repeat reconstruction with flagged tokens removed. Then apply all admission checks in section 6. Model-proposed ordinary value spans and proposed role labels never decide token boundaries, common alignment, blank order or serialization.

The procedure is deterministic **for the same samples, lexicon and audit flags**. It cannot promise the same frame from arbitrary different sample sets. P2 measures disjoint-half convergence; a failure is evidence against the construction, not permission to change tie breaks after seeing held-out material.

## 5. Nano typing, audit and fail-closed veto

The production Teach surface is Nano-only under plan v2. A model-free canonicalizer may be used in P2 and can calculate structure; it cannot bypass the public-word/personal-constant restrictions. In particular, without Nano, any literal outside the public vocabulary and verified public sender name blocks a commit.

On web, before constructing a teach model or accepting pasted alerts, require the top-level window to expose `LanguageModel` and check availability with the same **text-only** input/output options the model will use. `available` enables Teach; `downloadable` offers a user-initiated download with progress and enables Teach only after availability succeeds. Other states expose no Teach/paste input and send nothing. Keep the teach model out of the reader bundle. Pin the Firebase SDK used by the gate; P0 tested `firebase 13.4.0`, `@firebase/ai 3.1.0` and exposed its fallback bug. Do not infer safety from the inference-mode setting alone.

Every teach/typing/audit response must report the SDK's on-device inference source. Compare to the SDK enum for `ON_DEVICE`, not a guessed display string; the P0 report's lowercase labels are report formatting. Discard every other response and log only failure reason, source and byte counts. Android `ONLY_ON_DEVICE` must throw and send nothing on unsupported devices; P4 tests that, rather than assuming it. Use schema-constrained output. P1 requests temperature 0, top-K 1 and a fixed seed where the pinned on-device SDK supports them; web sampling availability is separately gated.

The local protocol has three distinct results:

1. **Typing:** Nano reads each original alert locally and returns the 15 semantic fields and a role for every code-defined blank. It may report `unsupportedComposite` when a merged blank contains several independently needed values. In version A such a frame is rejected for public use, rather than silently claiming those fields were extracted as `other`. A currency attached to one money amount is the supported compound described below.
2. **Literal-only audit:** send a separate on-device request containing only numbered retained literal tokens and their normalized scalar spans, plus the public lexicon/sender-name context. It returns a complete list of token IDs containing personal constants, including greeting names and branch towns, and an explicit completed/safe result. It receives neither blank values nor the full alerts in this second request. Every flagged **whole token** becomes blank in all mapped samples; merge adjacent blanks. An out-of-range ID, incomplete result, uncertain result, unsupported source, error, timeout or discriminator flagged as personal rejects publication. Unknown literal words must pass this audit; mere constancy across one person's samples is never clearance.
3. **Local veto:** normalize each nonempty copied value returned by the extraction pass, using its copied surface before semantic conversion, and split it and each final anchor into the section 2.3 structural tokens (ignore an anchor's empty edge segments). Veto a contiguous **whole-token sequence** match within any single anchor, first with exact scalar token equality and then with equality of separately folded token comparison views. Never use raw substring matching, strip punctuation or match part of a token. A one-letter personal value `a` does not match `Bank`; a literal token `a` or folded literal token `A` does match and vetoes. The classified `direction` enum is semantic metadata, not a copied value. Every personal slot remains subject to both comparisons even when its value is a public word. Also veto a surviving flagged token and any surviving `N`. B12/B17 exercise exact, folded and one-letter cases. No values, token IDs, audit text or samples leave the device.

The sole public-value exception is the `currency` slot when its compared copied surface equals the selected money profile's uppercase ISO code and its folded comparison form is in the public vocabulary. Such a currency value may remain in a literal standalone token, so profile `NGN_DOT` permits literal `NGN`. This exception never applies to `holderName`, `counterparty`, `branch` or any other personal slot holding the same string; B13 covers both outcomes and wrong-profile/nonpublic values. A copied currency symbol alone has no exception merely because semantic conversion would yield an ISO code. Attached `NGN100` is already wholly blanked by code. There is no model-span override.

If two Nano audits flag different constants, their anchor arrays/hash may differ and the primary protocol reveals nothing before quorum; an unrevealed parent is accessible only by known hash, never by listing. Use the restricted behavioural fallback in SPEC-firestore section 9 only when every fallback literal is in its explicitly listed lowercase, Title-case or UPPER public-word spellings, its listed punctuation, or that sender's exact verified public name (R74). Unknown audited-safe words remain ineligible for this fallback. Never reconcile by publishing both unconfirmed strings. Practice likewise uses only that closed spelling set and the three invented bank names defined there, with the full bank name plus U+0020 starting anchor 0; its template document stores no creator UID; the separate immutable session parent stores its owner member (R77/R78). Fallback candidate creation has at most **4** document accesses, practice template creation **4**, with **6** total when also creating its immutable owner record, fallback get **1** and practice get/list **0**. Each create uses only usage after-state; the usage rule enforces +1 from its own resource with zero dependency lookups. Settings/name validation adds no lookup beyond contracts (SPEC-firestore sections 7/9; R80/R81).

The closed exception vocabulary has exactly **146 source words / 397 distinct spellings**, stored as exact NFC UTF-8 bytes in the Rules source; R74/R77 compare emitted spelling bytes to SPEC-firestore's normative table, not merely rendered glyphs. Call `closedLiteralAlternation(names)` once per document and use its ALT once in SPEC-firestore section 9's whole-join grammar over `J = anchors.join(US)`: typed list membership, `(J + ' ').matches(' ?((ALT|US) )* ?')`, no single-space anchor, aligned hex-byte-run caps and minimum-evidence predicates validate all 16 positions with the same accepted content as the per-anchor grammar. Apply section 5's canonical-derived string-membership guard before joining anchors, so map elements deny by false without unsupported conversion. The displayed ALT/US pattern is schematic; Rules substitute the returned alternation and settings-backed US. Typing slots use whole-list `hasOnly` membership. Firebase's official [Security Rules limits](https://firebase.google.com/docs/firestore/quotas#security_rules) include **256 KB source, 250 KB compiled, call depth 20 and 7 arguments**; emulator 1.22.0 additionally enforces **4,096 UTF-16 code units per runtime regex pattern and 1,000 expression units per rule evaluation**. SPEC-firestore section 7 requires calibrated padding-to-failure counts and margins for maximal fallback/practice creates and the section-4.2 second-commit reveal, each at most 800 units per evaluation, plus every maximal reading reveal at the same 800-unit gate. Report each companion usage evaluation separately, preserve isolated coverage/trace and compile/access evidence, and require false-only negative denials and error-free positive coverage. The reading reveal uses primary, party, additional-fee, tariff, posted-balance and available-balance steps in that order and has 10 accesses including banned-target and usage-before checks; its compulsory reading-confirm usage evaluation adds 3 eligibility lookups, for 13 uncached accesses total. The R80 report (evidence held privately by the owner: `RESULTS.md`) supplies measured outcomes.

Before typing, auditing, external inference or a commit, reject sensitive sender categories: loans/collections, betting and health. The guarded on-device category classification itself is permitted to establish that decision. Combine its label with the Remote Config blocklist. An unavailable classification for an unfamiliar category fails closed. A public loan-due kind can exist in the kind enum without authorizing sharing from a blocked sender.

## 6. Admission and rejection

A public candidate must satisfy all of these conditions:

- One to fifteen nonempty blanks; no interior empty or whitespace-only anchor. Two free-text blanks without a literal between them are forbidden; merging them does not make an unsupported composite safe.
- Every nonempty non-final anchor ends with U+0020; every nonempty non-first anchor starts with U+0020. Only an empty first/last anchor is exempt. All captured blanks are nonempty and have no leading or trailing U+0020. Check these same conditions at admission, installation, matching and the Rules boundary; C10/S11 cover malformed edges and captures.
- At least one anchor contains **8 non-space scalars**, and the total across all anchors is at least **12 non-space scalars**. This is the minimum literal-anchor requirement; short field labels may coexist with the qualifying anchor. Count scalars, not UTF-16 units, bytes or graphemes.
- Exact canonical size, normalization, separator and all-number rules hold. Each supported type parses every teaching capture. There are no optional captures or generated regular expressions.
- The scanner reproduces the frame on every sample. A short delimiter occurring inside a value must not cause a wrong extraction to pass; type failures do not trigger another search.
- Run the **structural scanner without type-based exemptions** against every message in the pinned public synthetic non-alert corpus and every locally known non-alert from that sender. Any full match rejects the skeleton. The initial mandatory negative corpus is `Kite Bank offers a loan today`, `Kite Bank advert: save more now`, `Your account statement is ready`, `Maintenance tonight; services resume tomorrow`, `Happy birthday Ada`, `Kite Bank debit offer to everyone balance your life end`. Add locally known promotions, greetings, balance enquiries and maintenance notices without uploading them. Missing/corrupt negative-corpus data blocks publication and library activation.
- No sample is an OTP; no protected discriminator has been erased; all source/audit/privacy checks passed. Later readers repeat the public negative-corpus test when installing a new template or corpus version.

These are conservative safety gates, not a statistical claim of fraud detection. A skeleton matching a known non-alert is rejected even if its money parser would currently reject that negative message.

## 7. Canonical wire form and hash

Let `US` be the single scalar U+001F (UTF-8 byte `1F`) and `RS` be U+001E (byte `1E`). An anchor may contain neither. With `A[0..k]` in order, the exact string is:

`MARRA-A` + US + `UNICODE-FIFTEEN-ONE` + US + `LEXICON-A` + RS + `A[0]` + US + `A[1]` + … + US + `A[k]`.

Here the ellipsis explains repetition; it is not wire text. Blank `i` is the gap between `A[i]` and `A[i+1]`. There are no blank numbers, JSON keys, placeholder braces, role names, sender IDs or model outputs in this preimage. The number-free header makes a whole-canonical-string `N` rejection possible in rules. The first two US bytes belong to the fixed header, so parse the exact header through RS before splitting the anchor suffix on US. Preserve empty first/last anchors. SPEC-firestore section 5 records the unsuccessful emulator attempt and the chosen settings-backed separator representation; that representation must yield these exact bytes. Revision 6 uses emulator-checked one-byte Rules literals for exact separator equality, RS in document-free member/sender-pair hashing and reading account tags, and US/RS in reading canonical reconstruction; the historical failed probe is not that evidence. Skeleton/fallback reconstruction retains validated contracts fields; reading reveal's mandatory actual same-batch usage increment validates the same contract constants.

Encode that exact string with strict UTF-8, no BOM and **no terminal LF/CRLF**. Compute SHA-256 over those bytes. The public ID is the full 64-character **uppercase** hexadecimal digest, with no `0x`. Do not hash a JSON rendering, base64, UTF-16, normalized hash text or the escaped examples below. Rules independently reconstruct the string from anchors and compare its hash to the ID.

The example anchor array `['Kite Bank debit ', ' to ', ' balance ', ' end']` produces 74 bytes and:

`EB4A00043B6AAA4FC10444A5614E23A233A264B2765FD94C8694962DCD040454`

Its complete UTF-8 bytes in hexadecimal are:

`4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B206465626974201F20746F201F2062616C616E6365201F20656E64`

Unconfirmed hashes are observable and guessable text can be brute-forced. Two accounts reduce accidental leakage and casual abuse; they do not prove two people or devices, prevent collusion, or erase a previous disclosure.

## 8. The 15 slots and their votes

Use exactly this order and these identifiers. A missing field is `null`, never an invented empty-string value; classified direction is always its explicit enum, with `none` when there is no movement. Copied text is the normalized capture; retain the raw original only locally. Money results are signed/unsigned minor-unit decimal strings as specified below, not binary floating point. Currency output is the profile's uppercase ISO code, and time output is ASCII `HH:mm`/`HH:mm:ss` after Nd mapping. Other text fields preserve their normalized spelling. `other` is null when absent or an ordered list of capture strings, including a one-element list when present once.

| Slot | Meaning and type validation |
|---|---|
| `amount` | Transaction money; money parser; magnitude, with direction separate |
| `currency` | One code/symbol from the selected public money profile; resolve ambiguous symbols only using that confirmed profile |
| `direction` | Classified `debit`, `credit` or `none`; must agree with preserved discriminators and kind |
| `counterparty` | Other party or transaction description; free text, 1–256 scalars |
| `balance` | Posted/account balance after this event; signed money parser |
| `date` | Copied date, 1–64 scalars; contains `Nd`; only L/M/Nd and ASCII space, slash, hyphen, dot, comma, colon |
| `reference` | Copied identifier, 1–128 scalars; no controls or reserved separators |
| `account` | Copied account/masked account, 1–128 scalars; same identifier restrictions; never auto-spoken |
| `holderName` | Holder/greeting name, free text, 1–256 scalars |
| `time` | Exactly `HH:mm` or `HH:mm:ss`, Nd mapped to decimal digits; hour 00–23, minute/second 00–59 |
| `fee` | Fee charged by this event; nonnegative money parser, not a guessed tariff fee |
| `availableBalance` | Available/spendable balance; signed money parser; never substitute for posted balance |
| `phone` | Optional initial `+`, then Nd with ASCII spaces, `-`, `(`, `)`; 3–15 decimal digits in total; local only |
| `branch` | Branch/place personal constant, free text, 1–256 scalars |
| `other` | Each uninterpreted single semantic value, 1–256 scalars, returned in an ordered list; never automatically spoken or used in arithmetic |

All captures reject leading/trailing U+0020, reserved separators and forbidden characters. Two blanks assigned the same slot must yield equal semantic outputs or the match fails: compare money minor-unit strings, profile ISO currency, ASCII time or exact normalized copied text as appropriate. `other` may repeat and retains each entry in blank order without deduplication. Every successfully parsed money capture under a non-NONE profile supplies that profile's ISO currency, including a markerless amount (S10). Currency remains null only when no money/currency capture or validated retained ISO literal supplies it. Multiple currencies must resolve to the same profile currency. A typed free-text capture containing a protected discriminator fails; no adjacent free-text blanks are accepted.

The typing plan contains `version = TYPING-A`, one `direction`, one `moneyProfile`, and a `slots` list in blank order, with exactly one capturable slot ID per blank. Direction is one of the fifteen output fields but is semantic metadata, never a blank role: its recognized words must remain literal. A `direction` entry in slots is rejected. Amount-plus-attached-currency is the single supported compound: the money parser returns both the selected money slot and `currency`. Other multi-value blanks reject publication. Direction and currency may also be supplied as validated semantic constants from retained public words; the section 5 copied-value veto, including only its public ISO `currency` exception, applies before committing.

| Money profile | Currency, decimal/group separators, grouping, minor digits; permitted symbols |
|---|---|
| `NGN_DOT` | NGN, dot/comma, western, 2; `₦` |
| `KES_DOT` | KES, dot/comma, western, 2; no symbol alias |
| `TZS_DOT` | TZS, dot/comma, western, 2; no symbol alias |
| `INR_DOT` | INR, dot/comma, Indian, 2; `₹` |
| `USD_DOT` | USD, dot/comma, western, 2; `$` |
| `EUR_DOT` | EUR, dot/comma, western, 2; `€` |
| `EUR_COMMA` | EUR, comma/space, western, 2; `€` |
| `GBP_DOT` | GBP, dot/comma, western, 2; `£` |
| `ZMW_DOT` | ZMW, dot/comma, western, 2; no symbol alias |
| `XOF_COMMA` | XOF, comma/space, western, 0; no symbol alias |
| `NONE` | No monetary capture; no money arithmetic permitted |

These are explicit version-A parsing profiles, not currency identification from a symbol alone. A money capture permits no marker, or exactly one profile code/symbol at the beginning or end, with zero or one separating ASCII space. In either case a successful parse under a non-NONE profile returns that profile's ISO currency: markerless `10` under NGN_DOT yields amount `1000` and currency `NGN` (S10). NONE cannot parse a money capture. Marker matching is exact and case-sensitive. After removing it, an optional ASCII `-` is allowed only for balance fields; `+`, exponent notation and parentheses are rejected. Map every Nd using its Unicode decimal value and reject mixed decimal-digit blocks within a number. An ungrouped integer has one or more digits. Western grouping has a 1–3 digit first group and exactly three digits thereafter; Indian grouping has a 1–2 digit first group, two digits in intermediate groups and three in the last group. A one-group integer is ungrouped. A decimal point may occur once, with 1–minorDigits fractional digits; no point is permitted for a zero-minor-digit profile. Pad fractional digits on the right, remove grouping, concatenate integer and padded fraction, strip leading zeros leaving `0`, and apply a minus sign only to a nonzero signed balance. Never round. Example: NGN `12,500.5` becomes `1250050` minor units; EUR `1 234,50` becomes `123450`; INR `1,23,456.00` becomes `12345600`.

The typing digest is SHA-256 uppercase hex over strict UTF-8 of `TYPING-A` + US + direction + US + moneyProfile + RS + slots joined with US. It is **not** the skeleton ID. A first typing lock requires at least two distinct Google members and a strict majority of active teachers: `typeSupport[digest] * 2 > teacherCount`, on both same-ballot and standalone lock paths. A two-of-four tie cannot lock. After locking, usability requires two current supporters of that immutable digest, not a continuing majority. Disagreement goes to further member ballots or a value-free cloud referee; a referee suggestion grants no vote. Members who join without voting can delay the majority; this liveness limit does not authorize weakening it. No majority can relabel the same frame with incompatible transaction directions. Clients never overwrite a locked typing plan. Version-A recovery for a wrong locked typing is an Admin SDK purge of `templates/{hash}`, its teachers, and `readings/{hash}`, plus removal from snapshots; the hash may then be re-taught from scratch. SPEC-firestore sections 4.4/6 define the complete descendant purge and R36/R53 enforce the client boundary. Admin recovery has no client Rules document-access budget. Ordinary type ballots, including a permitted lock, use 5 accesses per write and at most 10 total; a standalone lock uses at most 4. Fresh teaching retains section 7's normal budgets in SPEC-firestore.

`DIGEST-TYPING-P` uses direction `debit`, profile `NGN_DOT` and slots `['amount','counterparty','balance']`: its exact escaped preimage is `TYPING-A\u001Fdebit\u001FNGN_DOT\u001Eamount\u001Fcounterparty\u001Fbalance`. Every escape here denotes the single separator byte, with no quotes, BOM or newline in the hashed bytes. SPEC-firestore section 6 defines `DIGEST-TYPING-P`, the language-free `DIGEST-READING-P` and `DIGEST-PROPOSER-P-A`, with exact preimage hexadecimal and expected uppercase SHA-256, using admitted P/S10 and synthetic Google subject `synthetic-teacher-a`, whose member is `48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70`. Reading payload/canonical and the salted hash/member-derived account tag contain no lang. The account tag also includes the member's immutable private usage tagSalt; knowing the Google subject alone cannot derive it. SPEC-firestore section 2 defines the token-based member recipe; Firebase UID is never an account-distinctness input. Presentation resolves the same closed steps through a selected phrasebook/audio language.

Reading agreement uses immutable digest-only proposals at `readings/{hash}/proposals/{proposerTag}`; only the active proposer can get its own proposal. A conforming proposer atomically creates its value-free `readings/{hash}/proposalTags/{tag}` index plus usage. The tag equals proposerTag and stores only createdAt; only verified Google contributors may get/list tags under a known hash, ordered by document ID with limit 50. No global/collection-group hash discovery or proposal digest/payload read is granted (R54/R57/R64/R68/R84).

An active teacher discovers a foreign tag, independently regenerates the language-free reading, and writes its one charged immutable blind digest at `readings/{hash}/confirmations/{member}` in a separate action. It then supplies its full regenerated payload in a charged create at `readings/{hash}/confirmed/{digest}`, requiring reconstructed hash = stored blind digest = matched proposal digest = path digest and a different salted member-derived tag (R54–R70/R81/R84). Rules use current get for the pre-existing proposal/blind, so blind+reveal in one batch fails; only parent/actor readiness uses getAfter. Proposal/blind absence checks use `exists` on that exact confirmed digest, not get on an absent document; another confirmed digest cannot block them. A wrong first confirmation never occupies the whole hash, and a sender ballot/local pairing selects its exact readingDigest. Version-A recovery for wrong output is the documented Admin SDK takedown in SPEC-firestore section 6; ordinary clients cannot edit/delete or silently substitute a different digest.

A withdrawn proposer's immutable proposal remains revealable by a different active teacher while current parent/type quorum holds; the proposer is historical evidence, not another readiness lookup (R55/R66/R70). If two honest teachers generate different outputs and both spend their one blind slot without matching the other's proposal, both slots stay spent and the reading waits for a third matching teacher (R67/R68). No alternate language or proposal grants a new blind guess. Admin takedown deletes the wrong confirmed record and applies the existing withdrawal deltas to its confirming teacher and active wrong-digest sender supporters, preserving counts/plans without relying on their cooperation. Admin takedown also writes a persistent exact-digest ban checked by both commitment and reveal, removes matching proposals/tags/blinds and leaves unrelated pairs usable. A banned preimage cannot be recommitted or revealed while the marker remains, including with pre-ban commitments. Other payload digests remain independently admissible. SPEC-firestore section 6 defines the privileged rotation exception that frees administratively stranded one-shot slots without refunding usage; tariffs are append-only (R68/R69/R82, critic N1).

The uncached proposal/blind predicates each use **8 document accesses**, including exact banned-target absence. A tag companion uses **3**, so conforming proposal+tag+usage creation totals **11**; an unindexed private proposal+usage totals **8** and cannot block another proposer. Blind+usage totals **8**. Reveal evaluations use **9 without a tariff / 10 with one**; their compulsory usage evaluation adds **3** security/contract/model lookups, so reveal+usage totals **12/13**. The R61 slot-none exception and R62 fee table add no document lookups. Usage create sets used=1 and update checks its own resource.used+1. Other actions add **0** dependency lookups and their companions read only usage after-state; reading-confirm is the explicit budget-preserving exception. Its usage write checks security/contracts/model eligibility (3 current-state lookups), and reveal reads usage current/after, proves exact +1 and binds action/target/request.time, so unchanged usage cannot be reused even if timestamps coincide. All writes in the same batch have identical request.time, which R80 must confirm; stale usage cannot authorize a fresh action. Proposal-owner get uses **3**, blind-owner get **0**, confirmed get or known-hash confirmed query **1**, and tag get/known-hash list **0**. Withdrawal reads only its companion's current/after state: **2 per write, at most 4 total**, with no usage write. SPEC-firestore section 7 restates all affected commit, ballot, lock, enrolment and behavioural budgets too; these remain emulator gates (R50–R52/R80/R81/R84). Section 12 and both Digest check sections are cross-implementation acceptance gates.

## 9. Linear literal-anchor scanner

Install only a parsed, hash-verified, admitted frame with a currently supported typing plan. Repeat the section 6 anchor-edge checks on installation, including C10. Normalize incoming text with section 2 and reject the public non-alert corpus before speaking. Matching uses scalar arrays, exact equality and precomputed KMP failure tables for literals. No model, regex engine, generated pattern or backtracking is involved.

1. If `A[0]` is nonempty, it must match at offset zero. Set the cursor just after it. An empty `A[0]` starts the cursor at zero. `A[0]` is pinned rather than searched, so it receives no second-occurrence ambiguity check; S12 tests that distinction.
2. For blank `i`, search forward from the cursor for the **leftmost** occurrence of nonempty `A[i+1]` using KMP. Capture the text before that occurrence. If the final anchor is empty, capture the entire remainder instead. An interior empty anchor is invalid.
3. Check that the capture is nonempty, has no leading/trailing U+0020, and meets the capture limits, token-boundary restrictions, discriminator safety and its confirmed type (S11). On any failure, return no match immediately. **Never retry another occurrence after a failed capture.** After a successful capture, continue that searched literal's KMP search over the remaining suffix only to detect a second occurrence, retaining its failure-table suffix state so overlapping occurrences at later scalar starts count. A second occurrence rejects the match as an ambiguous delimiter before step 4 (S05/S08/S09); it is never used as an alternative. This conservative rule applies to every searched nonempty anchor `A[1..k]`, including the final anchor, and excludes pinned `A[0]`. Otherwise advance the cursor through the matched anchor.
4. After the last anchor the cursor must equal the normalized message length. An early occurrence of the final anchor followed by trailing text fails; do not retry a later suffix. Prefixes, suffixes and missing/empty values fail.
5. Return captures in blank order and the validated 15-slot result in the table's field order. Optional local JSON diagnostics use that order, `null` for absence and UTF-8; they are not the skeleton hash preimage.

The extraction cursor advances monotonically. KMP preprocessing is linear in total anchor length; the ambiguity lookahead scans at most fifteen message suffixes, so work is bounded by 15 times the message length plus total anchor length. There is no recursive search or backtracking. Multiple candidates are bounded by the installed library; evaluate each eligible candidate once.

For production selection, a frame is **eligible for this message** only when it is admitted/installed with usable typing and the observed sender has either the active public binding in section 10 for that frame or an explicit compatible local pairing to that frame. A merely installed, structurally trusted or text-matching frame for another sender cannot join the competing set. Apply sender eligibility before cross-frame ambiguity selection; retain the structural-only scanner for admission/negative-corpus checks. When two eligible frames match with different captures, typing or kinds, refuse their ordinary reading and **report the overlap locally**, identifying the conflicting frame hashes and sender-binding state without uploading the message or captures. No first-in-map choice or silent decline is permitted. Two colluding Google accounts can still bind overlapping frames to one sender; this availability limit needs visible reporting and SPEC-firestore's Admin recovery, not unsafe winner selection (C22).

## 10. Sender binding, kinds and speech

Sender identity is outside the hash and must come from listener/intake metadata, not inferred from alert text. `sms-id` and `sms-code` come **only from the originating address**, obtained from the SMS receiver or a specific listener field that P4 has proved carries that address on the actual device/app combination. A notification title, contact/display name, conversation label or body can never establish a sender, even when its spelling passes the public grammar. If the originating address is absent, redacted or unproven, treat the SMS as unknown; never substitute the messaging application's package. P14–P17 test these cases.

`app:` binding excludes the fixed messaging/dialer denylist `com.google.android.apps.messaging`, `com.android.mms`, `com.samsung.android.messaging`, `com.android.messaging`, `com.google.android.dialer`, `com.android.dialer`, `com.samsung.android.dialer`. Clients also exclude any OS-resolved default or known SMS/dialer package, including one absent from that fixed list. Rules enforce the fixed list; only the client/P4 gate can verify device package roles and actual originating-address provenance. A genuine bank application's observed non-denied package may use `app:`. Public binding grammars are in SPEC-firestore section 5. Only a listener/receiver-observed teaching source may start a production template or add a sender. Its exact plan is `{readingDigest, typingDigest, kind, effect, feeMode}`; the sender ballot `{key, plan}` binds that readingDigest, and the public maps key that plan by `senderHash + ':' + readingDigest`, with senderHash computed locally as SHA-256 of `MARRA-SENDER-A` + RS + the validated key. The raw key stays in the owner-only teacher ballot. Plans for competing digests coexist; require at least two supporting Google members and no rival pair for the same senderHash at support two or more before selecting a public plan. A reader selects `readings/{hash}/confirmed/{plan.readingDigest}` and checks winning typing/currency and kind/effect/fee compatibility before normal speech; another confirmed digest cannot silently substitute, including after takedown (R37/R40/R46/R69/R82). A matching skeleton alone cannot transfer one institution's currency, fee arithmetic or tariff to another. Paste/share can confirm an existing structure but cannot manufacture source attestation. Share-to-reader without authenticated sender metadata is an unknown sender. Practice fixtures are explicitly separate.

`DIGEST-SENDER-KITE` is both the public sender-map hash and sender-group hash for the synthetic source `app:com.kite.bank`: SHA-256 of strict UTF-8 `MARRA-SENDER-A` + RS + `app:com.kite.bank`, with no BOM/newline. SPEC-firestore sections 6 and 9 define it, and both Digest check appendices give its exact bytes and expected hex; it conveys no proof that an actual app or institution has been verified.

A plain phone number is paired to an institution **only on that phone**, with an explicit compatible readingDigest/typingDigest/currency/kind/effect/fee plan and optional helper-verified public tariff ID. It is never written to Firestore, analytics, a QR code or a cloud request. Pairing is not cryptographic proof of an institution; SMS IDs and app notifications can be spoofed. A tariff note is spoken only for the public sender keys listed in that PDF's catalog entry or that locally verified tariff pairing; otherwise suppress the note.

The closed kind set is `debit`, `credit`, `otp`, `failed`, `reversal`, `fee`, `loan_due`, `token`. The first five are mandatory test families; the additional three retain review M4's scope. `unknown` is a local refusal outcome, not a publishable kind. OTP detection is a pre-template safety branch using the public discriminators, OS redaction/metadata where present, and local classification where available. Any OTP or uncertain code-bearing result is quarantined from teaching. A model/cloud result of `otp` is discarded from publication. An OTP has no shared skeleton, cached value, reference-field workaround or per-code audio.

[Android 15 redacts detected OTP content from notifications exposed to untrusted notification listeners, with documented trusted-app exemptions](https://developer.android.com/about/versions/15/behavior-changes-all#otp-redaction). P20 tests that redacted path against a synthetic Android 14-or-older visible-code path; visible content never relaxes the OTP policy. Do not reconstruct a redacted code, fetch it through another intake lane or cache it. A known OTP signal permits only the fixed secret-code phrase; redacted content with no reliable OTP signal permits only the generic private-message phrase. P4 records actual redaction/provenance behavior rather than assuming all listeners or OEMs expose the same metadata.

Remote Config supplies the versioned per-kind speak policy and sensitive-sender blocklist. A compiled policy applies offline. Remote policy may tighten disclosure; it cannot permit OTP-code speech, remote name TTS or automatic balance speech.

| Kind | Arrival/replay policy |
|---|---|
| debit | Sender first; confirmed money-left phrase and amount; fee only if explicitly extracted |
| credit | Sender first; confirmed money-in phrase and amount; never claim the money is authentic |
| failed | Sender first; failure phrase; never claim that funds moved or update expected balance |
| reversal | Sender first; reversal phrase and amount; update arithmetic only with an independently confirmed debit/credit effect |
| otp | Sender when known, then fixed `Secret code. Tell no one.`; **never speak the code**, including on replay, at-ear mode or accessibility/TTS handoff |
| fee | Sender first; extracted fee phrase/amount; keep a tariff-derived explanation distinct from a charged fee |
| loan_due | Generic private-message notification; sensitive-sender exclusion applies; no shared personal loan details |
| token | Sender first and generic token notice; identifier/digits only on deliberate private display, never automatic speech |

A source is the **usual sender** for a frame only when its public senderHash/readingDigest pair has at least two distinct supporting members, no rival pair for that senderHash at support two or more, and compatible confirmed semantics, or when this phone has an explicit compatible local pairing. Support one never clears the warning. A text match from an unmatched source first says it did not come from the usual sender; avoid a normal money-received assertion and leave it unverified. It is not an eligible competing production frame. A redacted/absent sender is unknown. Rival public quorums or overlapping eligible frames are reported locally and do not select an arbitrary reading. Warnings take precedence over ordinary phrases. The original stays visible locally beneath the reading.

Balances are spoken only on deliberate balance tap or verified at-ear playback, never by a general replay button. Accounts, phones, references and `other` are not arrival speech. Names are large on screen and spoken only by a confirmed offline platform voice: Android reports no network requirement; web reports `localService = true`. Otherwise use a fixed phrase such as `the other party`. Log the voice category, never the name. Gemini TTS receives only public phrase/number-word material, with unary WAV headers handled before storing PCM; clips are made once per language, not per alert. Yoruba has no assumed Gemini voice. Per-language number grammar and P3's 200-number/native-speaker checks gate audio activation.

### Balance-following check

Maintain local state per paired sender, currency, account slot and balance kind; never compare different accounts or posted versus available balances. A missing account identity cannot borrow another account's baseline. Use exact signed minor-unit integer arithmetic, no floating point. The first qualifying event establishes a baseline without a consistency claim. Ignore duplicate normalized sender+message events within 24 hours (at most 1,024 local dedup entries; oldest receive-time, then byte-order key is evicted). Out-of-order events, gaps in listener coverage or currency/profile changes reset the baseline and suppress arithmetic claims.

For a confirmed debit, expected new posted balance starts at previous posted balance minus amount; for credit it starts at previous plus amount. SPEC-firestore section 6's fee table is mandatory for both clients and Rules (R62). Debit/credit/reversal with no `fee` slot require feeMode `none` and no `fee-charged` step. With a `fee` slot they require `additional`, `included` or `unknown`: `additional` subtracts the explicitly extracted fee once and requires exactly one optional `fee-charged/fee` step; `included` never subtracts it again and forbids that step; `unknown` forbids that step and disables comparison. An explicit fee-only kind requires feeMode `none`, uses `fee-charged/fee` only as its primary step and subtracts the extracted fee once. Failed/loan_due/token require feeMode `none` and forbid `fee-charged`; they, pending events and OTPs never change a monetary baseline. Reversal requires a confirmed debit/credit effect to select the amount's sign before applying the same fee rules; effect none makes no arithmetic claim. Version A's exact reading/sender-plan schema has no no-holds available-balance permission: display available balance privately without an arithmetic comparison. DIGEST-READING-P has no fee slot, feeMode `none` and no fee-charged step; P04/P18 cover debit/credit additional-fee arithmetic, and P19 covers no-fee posted versus available balances on one alert.

If a comparable reported balance differs, say `The balance does not follow from the previous alert.` Never say `fake` or infer fraud. Set the next baseline to that reported balance, labelled discontinuity, so a single missing event does not create an endless chain of warnings. Missing balance/amount or unmatched sender produces no arithmetic claim and does not advance a paired sender's baseline. An `unknown` fee treatment also produces no arithmetic claim, but when it is the only reason no claim was made, its reported balance becomes the next baseline without a comparison, so the following alert is compared with what was printed; failed, pending, OTP and unknown-source alerts still never move a baseline. Measure and publish false-alarm counts before shipping this warning.

## 11. Unknown-alert shape and inference jobs

An unknown alert never sends a partially masked original. On the device, apply normalization/tokenization. A token with any `N` becomes `{NUM}` even if it looks like a familiar reference or non-decimal number (B02/P07). Otherwise a necessary condition for retaining it is that its whole folded comparison token is in the fixed public vocabulary or its exact token occurs in an activated released skeleton's literal text. No substring/letter-prefix approval. Whitelist membership alone is insufficient: a person can be named a public word. Retain a permitted token only at an occurrence independently established as a public literal by a locally validated complete frame match. An unknown format with no such structural proof therefore sends categories only, including for familiar words; a no-model phone never guesses which occurrence is a name. This is a stricter application of B2's keep-only condition, not a claim that whitelisting performs name recognition.

For each unretained token use `{CAPS}` when it has at least one Lu/Ll/Lt scalar and every such scalar is Lu; use `{WORD}` otherwise. Keep one blank per unknown token and one space between output tokens; do not include blank lengths, source offsets, values, contacts or a personal sender. A literal token equal to `{NUM}`, `{CAPS}` or `{WORD}` is itself blanked to `{WORD}` to avoid marker ambiguity. Store the replacement table only locally. Test planted names drawn from the public vocabulary as well as unfamiliar names. The original B2 gate still requires zero leaked name tokens over the 25 alerts/property canaries and at least 20/25 correct shape kinds. If the conservative shape fails that utility threshold, the unknown cloud lane remains disabled; never loosen the privacy condition to make the count pass. Measured 29 Nov 2026: the 25 cases collapse into 10 distinct requests, 4 carrying both labels, so the best possible is 21/25, one above the 20/25 gate, and a constant answer is 17/25; the live capture scored 0/25.

Show the exact outgoing UTF-8 shape and request voice consent before the one `PREFER_ON_DEVICE` call. Both SDK branches receive identical bytes and a schema limited to kind, one type per blank and closed phrase IDs. Fill values locally. Category-only shapes cannot distinguish all OTPs from money alerts: a guessed debit/credit result never authorizes speaking a numeric blank. Unknown-result numeric speech additionally requires independent local non-OTP evidence from a validated compatible frame; absent that, use generic explanation/private display only. Cancellation makes zero calls. No outgoing shape or reading from this component is ever trusted by itself; a future public candidate must restart the teach/audit/quorum protocol. Canary tests plant unique names, numbers and phone strings and assert none occur in any request/write; the ledger records actual outgoing byte counts at the SDK and Firestore boundaries.

| Job | SDK mode / behavior |
|---|---|
| Taught alert read | No model; scanner and cached phrases |
| Teach, audit, private read | `ONLY_ON_DEVICE`, guarded and source checked |
| Unknown value-free shape | `PREFER_ON_DEVICE`, same payload for fallback |
| Explain a released skeleton | `PREFER_IN_CLOUD`; local fallback is an unconfirmed English reading; test 429 behavior |
| Public tariff PDF and Gemini voice | `ONLY_IN_CLOUD`; never private message values |

> Status, dated 29 Nov 2026: the table above is the 21 Nov plan. As shipped, "Explain a released skeleton" runs `ONLY_ON_DEVICE` on Android (see `web/src/jobs.ts`, `ReadingService.kt:83` and `FirebaseNanoSdk.kt:89`), not `PREFER_IN_CLOUD`. The unknown value-free shape lane measured a best possible 21/25 and a constant answer 17/25 (gate 20/25); its live capture scored 0/25, so it stays disabled. Shipped modes are listed in the README ledger.

Label inference from the SDK result, not a requested mode. Count explain, voice, PDF and confirmation/regeneration calls separately; record the charged blind-digest write and final reading reveal as separate contribution actions under SPEC-firestore section 7 (R81). There is zero inference per already-taught alert. Billing on the judged project, spend/rate limits and a separate free development project follow plan v2; billing does not weaken the value-free promise.

## 12. Shared conformance vectors to create before implementation

The shared artifact will be `tests/shared/template-vectors.json`; this specification does not create code or fixtures yet. Each case must contain raw input as scalar escapes where needed, normalized text, token strings/spans, samples and audit flags where applicable, expected anchors, exact preimage bytes/hash for accepted frames, typing/captures or rejection stage, and expected speech events. Run the identical artifact in TypeScript and a Kotlin/JVM test. Hash-only cases may use supplied audit flags; separate live model gates measure audit agreement.

Below, `D` means anchors `['Kite Bank debit ', ' to ', ' balance ', ' end']`; `D-text` is `Kite Bank debit 10 to Ada balance 100 end`. `Teach-D` is four such messages with `(amount, party, balance)` equal to `(10,Ada,100)`, `(20,Bo,110)`, `(30,Cy,120)`, `(40,Eko,130)`. Its expected blanks are amount, counterparty, balance; direction debit and profile NGN_DOT. **D is a serialization/scanner unit fixture, not an admitted library entry**: the mandatory negative corpus deliberately rejects it. `P` is the end-to-end positive, replacing its first anchor with `Kite Bank posted debit ` and making the same replacement in Teach-D (`Teach-P`); no mandatory negative matches P. Supply audit-safe flags, supported types and the separate sender/reading votes for that positive. All people, institutions, source/account identifiers, codes and money in these vectors are invented fixtures. `D-hash` is the 74-byte hash in section 7. `US`/`RS` below denote actual separators, not their two-letter names. All limits include exact-at-limit and one-over-limit members. New B17–B19, C10, S11/S12 and P14–P20 are referenced by their governing prose above; DIGEST-* vectors are the exact cross-contract cases in sections 8/10 and SPEC-firestore sections 6/9.

| ID | Input / operation | Expected output |
|---|---|---|
| U01 | `  Kite\u00A0Bank\tdebit 10\u202Fto Ada\r\nbalance 100 end  ` | Normalizes to D-text; tokens `Kite,Bank,debit,10,to,Ada,balance,100,end`; D capture `10,Ada,100` |
| U02 | Replace every boundary in D-text with each of the 25 White_Space scalars, separately and in runs | Every normalized result equals D-text; identical anchors/hash |
| U03 | `Cafe\u0301 Bank debit 10 to Ada balance 100 end` versus precomposed `Café` | Both normalize to `Café…`; Café anchor frame is 75 bytes, hash `3296E39D39DDE061019DE4EA9A2EC8C4D8E4606BA8DBED83139CD1D07EF2C3FA` |
| U04 | `Kite Bank 👩‍💻 debit 10 to Ada balance 100 end` | Emoji token has 3 scalars; preserved UTF-8; corresponding frame is 86 bytes, hash `CE4C0DDA1FC445696069716ED38C2631618E653B2ABB7EFEF30B3C5ADA500F13` |
| U05 | `🇳🇬`, skin-tone emoji and VS16 emoji as literal tokens; same without VS16 | Preserve all scalars; different VS sequences produce different literal bytes/hashes |
| U06 | Unpaired high/low surrogate; invalid/overlong UTF-8; encoded surrogate | Reject at decode, no replacement character and no commit |
| U07 | Initial/interior U+FEFF; U+001E; U+001F; U+0000 | Reject before normalization/hash |
| U08 | U+200B inside a word | Preserved as one token; no whitespace equivalence; unfamiliar literal needs audit |
| U09 | U+202E or U+2066 in a message; U+0378; U+FDD0 | Reject bidi control, unassigned scalar or noncharacter respectively |
| U10 | `Straße` vs `STRASSE`; `İ` | Folded comparison `strasse` / `i\u0307`; original case-sensitive anchors remain distinct |
| U11 | Same ordinary text plus trailing CRLF versus LF versus no terminator | Normalized text and derived frame identical; wire form still adds no newline |
| B01 | `XX**12`, `A7`, constant `12`, Arabic `١٢`, Persian `۱۲`, Devanagari `१२`, fullwidth `１２`, mathematical `𝟙𝟚` | Each whole token is blank, even if unchanged in all samples |
| B02 | `²`, `①`, `Ⅻ`, `½` and `2`, each standalone or embedded in an otherwise constant token | Every whole token is obligatorily blank because `N` includes No, Nl and Nd; a resulting non-decimal capture cannot pass a money parser |
| B03 | Four samples with changing parties of one and three words | One maximal party blank, not several adjacent free-text blanks |
| B04 | Teach-D in all 24 orders, plus repeated identical samples | Same D/hash after sort/dedup; duplicates never increase distinct count |
| B05 | Three distinct public samples, or only one sample | No public hash/commit; one-alert Nano private template may be used locally |
| B06 | Common projections `A X A` and `A A X` in a direct LCS unit vector | Choose pair list `[(0,0),(1,2)]`, yielding `A X`; never choose by platform iteration order |
| B07 | A token gap empty in one sample and populated in another | Reject mixed optional layout; do not add `?` or drop minority samples |
| B08 | Debit-only samples versus the debit partition of a mixed DR/CR teacher | Same debit frame/hash; credit is a separate frame, with no alternation |
| B09 | `NGN100(Dr)` versus `NGN200(Cr)` in otherwise identical messages | Public-frame rejection: discriminator would be blanked; reader also rejects such captured discriminators |
| B10 | Constant `Dear Ada,` and constant branch `Lagos`, audit flags their token IDs | Entire flagged tokens become blanks; neither string appears in anchors/preimage |
| B11 | Audit error, incomplete list, uncertainty, invalid token ID, non-device source | No commit or reveal; failure metadata only |
| B12 | Copied personal value `Kite Bank` or `kite bank` against D; `De` against D | First exact or folded whole-token sequence vetoes; `De` does not match part of `debit`; no raw substring veto |
| B13 | Standalone literal/copy currency surface `NGN` under NGN_DOT; same literal copied as a holderName/counterparty/branch; literal/copy `USD` under NGN_DOT or literal/copy symbol `₦` | Currency-only ISO/public-vocabulary case is exempt; every personal-slot or symbol match vetoes; wrong-profile currency is invalid and receives no exception; attached `NGN100` is already blanked |
| B14 | Unfamiliar literal with no Nano audit; sensitive sender label | Block commit; blocked sender categories never enter public teaching |
| B15 | Same structural inputs, different proposed ordinary value spans/type votes | Same canonical skeleton/hash; different typing digest or rejection, never altered structure |
| B16 | Gap `NGN100 Alice 12:30` contains amount, party and time | Unsupported composite; reject public candidate rather than claim complete extraction |
| B17 | Copied one-letter personal `a` against D; then anchors containing standalone literal `a` and `A` | No match against D's longer tokens; exact `a` and folded `A` each veto. Identical rule for any one-letter value; no minimum-value-length exception |
| B18 | D/P counterparty captures `Dr`, `paid`, `Dr Ada`, `Paid Shop`; controls `Drake`, `Unpaid` | Protected full L/M run inside each first capture rejects; controls do not contain a discriminator run and pass this check. Teaching cannot erase any protected occurrence to form a party blank |
| B19 | Each OTP entry/phrase in all five section-3 rows, followed by synthetic `123456`; each failed/reversal entry in a detector/partition unit case | OTP/secret-code entries quarantine before teaching and never speak digits; failed/reversal entries yield their specified role and protect every matched token occurrence. French `mot de passe` and Hausa phrase constituents remain intact; phrase constituents alone are not automatically OTP discriminators |
| C01 | D canonical serialization | Exact 74 bytes/hex/hash from section 7 |
| C02 | Replace D's `debit` anchor word with `credit` | 75 bytes; hash `20423FFAC5366F8672B27E4D66F5FB3A23D61F5D1D37F147E65E1000C98546A4` |
| C03 | Anchors `['Kite Bank debit { ', ' } balance ', ' end']` | Braces literal; 73 bytes; hash `727FF17A886769BFBDA18D9BE01304404D6DF5D5594EFD7E157DAD653FA1A961` |
| C04 | Same frame, new sender, account UID, kind metadata or typing vote | Skeleton bytes/hash unchanged; each excluded item obeys its separate checks |
| C05 | Change lexicon/header version; lowercase digest; add wire LF/BOM | Different bytes/hash or unsupported version; lowercase ID rejected |
| C06 | Two empty adjacent/interior anchors; whitespace-only interior anchor; 0 or 16 blanks | Reject grammar; edge-empty anchors alone are permitted |
| C07 | Longest anchor has 7 versus 8 non-space scalars; total 11 versus 12 | Reject below either threshold; accept threshold member if all other checks pass |
| C08 | Candidate structurally matches any mandatory negative, including the `debit offer…` negative | Reject regardless of type-parser failure on that negative |
| C09 | Raw/normalized/anchor/canonical/capture/token/sample limits at boundary and one over; multibyte emoji payload | At-limit accepted if otherwise valid; one-over rejected by correct byte/scalar unit |
| C10 | D with anchor 0 changed to `Kite Bank debit`, anchor 1 to `to ` or ` to`, or final anchor to `end`; controls D and permitted empty edges | Reject each missing U+0020 next to a blank at admission, install and Rules validation; controls satisfy the edge grammar |
| S01 | D-text using D | Captures `['10','Ada','100']`; amount `1000`, balance `10000` minor units, direction debit |
| S02 | D-text prefixed with `X`, suffixed with `!`, or missing `end` | Full-match rejection |
| S03 | Empty party: `…10 to  balance…` | Normalization leaves no valid nonempty party capture; reject |
| S04 | `Kite Bank debit bad to 10 to Ada balance 100 end` | First ` to ` selected; amount `bad` fails; never retry at the second ` to ` |
| S05 | Earlier final ` end` followed by additional text and a second ` end` | Reject at scanner step 3 as an ambiguous delimiter: the second occurrence is detected before step 4's trailing-text check; no suffix retry |
| S06 | Valid frame with empty first/last anchor and nonempty edge captures | Capture prefix/remainder exactly; no artificial space or sentinel in values |
| S07 | Two admitted frames: first only one is sender-bound/locally paired; then both are eligible and match but disagree on kind/captures | Unrelated frame cannot suppress the first; with both eligible, report overlap and refuse ordinary reading, independent of library order |
| S08 | Anchors `['Bank payment to ', ' for ', ' posted successfully']`; input `Bank payment to Alice for lunch for Bob posted successfully` | Reject duplicate-delimiter ambiguity after the first valid text capture |
| S09 | KMP primitive-only literal `aba` in remaining text `ababa`; separate frame with repeated valid suffix anchor | Count occurrences at overlapping scalar starts; reject frame ambiguity rather than retry or choose the later suffix. Bare `aba` is not an installable anchor-edge fixture |
| S10 | Teach-P → audit → admission → sender/type/reading confirmation → `Kite Bank posted debit 10 to Ada balance 100 end` | Accepted frame, 81 canonical bytes, hash `953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2`; bind/select DIGEST-READING-P's confirmed digest via the sender plan; captures `10,Ada,100`; markerless amount `10` under NGN_DOT supplies amount `1000` and currency `NGN`; sender-first debit speech with no balance on arrival |
| S11 | Direct capture-validator inputs `''`, `' Ada'`, `'Ada '`, `'Ada'`; malformed adjacent-space capture from a scanner unit | Reject empty/edge-space cases before typing; accept `Ada` if all remaining checks pass; never trim a capture to make it valid |
| S12 | Scanner unit anchors `['Public bank notice ', ' end']`, counterparty slot; input `Public bank notice Public bank notice Ada end` | Captures `Public bank notice Ada`; repeated pinned A[0] does not trigger ambiguity; only searched A[1] receives the second-occurrence check |
| T01 | NGN `12,500.5`; EUR `1\u202F234,50`; INR `1,23,456.00` | `1250050`, `123450`, `12345600` minor units respectively |
| T02 | `1,23.45` under NGN; `1.234,56` under NGN; `1e3`; excess fractional digits | Reject, no locale guessing/rounding |
| T03 | Arabic, Devanagari and supplementary Nd money; mixed digit blocks in one number | Same decimal values for uniform blocks; mixed-block number rejected |
| T04 | `23:59:59`, `24:00`, `12:60`; duplicate slot values equal/unequal | Accept first time, reject other times; duplicate semantic values must agree |
| T05 | Money `-1` for amount versus balance; `-0` balance | Reject signed amount; balance `-100`; normalize negative zero to `0` |
| P01 | Matching text + public sender pair at support 1, support 2 without rival quorum, support 2 with a rival at 2, and explicit compatible local pairing; unknown/redacted/pasted sender | Support1 and rival quorum do not authorize usual-sender speech; unique support2 pair or local pairing permits compatible sender-first reading; unknown gets source warning and no verified money claim |
| P02 | A 7+ digit/personal phone sender | Local pairing only; absent from all public payloads, QR and ledger text |
| P03 | OTP code in a would-be reference; replay, at-ear and accessibility TTS routes | No template/commit; fixed secret-code phrase only; code never reaches audio |
| P04 | Baseline 10000, debit 1000, extracted `fee` slot 100, confirmed feeMode `additional` with exactly one optional `fee-charged/fee` step, new 8900 versus 8800, all in minor units | First follows; second emits balance-following warning without saying fake; fee is subtracted exactly once (R62) |
| P05 | First event, different account/currency, gap, duplicate, out-of-order, failed or uncertain reversal/fee | No unsupported arithmetic; duplicate does not replay/update; baseline handling follows section 10 |
| P06 | Balance replay versus balance tap/at-ear; online-only name voice | General replay omits balance; explicit private balance action permits it; name uses fixed phrase if no offline voice |
| P07 | Unknown token containing any `N`, including B02's No/Nl examples; uppercase name `ADA`; mixed-case `Ada`; literal `{NUM}` | Shape tokens `{NUM}`, `{CAPS}`, `{WORD}`, `{WORD}` respectively; no original values |
| P08 | Unknown-shape consent cancelled; same shape on device/cloud branches | Zero calls on cancel; identical outgoing bytes in either branch; output remains untrusted |
| P09 | Delete `window.LanguageModel` before Teach; unavailable Android model | No teach/paste operation or AI Logic request; Android only-device throws without a request |
| P10 | Free-text canaries planted in every slot/audit/failure path | Zero canary occurrences in SDK/Firestore/audio payloads; ledger totals measured |
| P11 | Counterparty/holder equals an allowed public word, with no validated literal occurrence | Emit a category; never preserve merely because that word is whitelisted |
| P12 | Same category-only shape for an OTP and money alert, guessed credit result, no independent non-OTP evidence | No numeric blank speech; generic explanation/private display only |
| P13 | Same hash on two sources with different currency/fee semantics or another institution's tariff; another confirmed digest with the same basic semantics but different steps/tariff | Reject incompatible binding/reading; select only plan.readingDigest, never the first query result or a substitute after takedown; suppress inapplicable tariff note; no cross-source arithmetic |
| P14 | Each of section 10's seven fixed messaging/dialer packages as an `app:` key; synthetic unlisted package resolved by the OS as the default SMS/dialer app | No app sender binding; fixed-list cases also denied by Rules. An unknown-number message never inherits a trusted messaging-package source |
| P15 | Notification/contact title `ADA`, missing originating address, package `com.google.android.apps.messaging` | Unknown sender; title is never promoted to `sms-id:ADA`, and app binding is denied |
| P16 | Originating address `KITE` or `12345` from SMS receiver/P4-proved listener field, separately from the notification title and package; compatible known bank app `com.kite.bank` | Eligible grammar forms `sms-id:KITE`, `sms-code:12345` or `app:com.kite.bank` respectively, subject to source/typing/reading checks; never derive the SMS identity from its title or package |
| P17 | Listener field displaying `KITE` without P4 proof that it contains the originating address; personal/full-number originating address or missing/redacted origin | No public sender identity from the unproven field; a proven personal number stays local-only, and missing/redacted origin stays unknown |
| P18 | Known compatible source/account/profile: previous posted balance 10000; `Kite Bank credit 10 fee 1 balance 109 end`, typed amount/fee/balance, confirmed credit with feeMode `additional` and exactly one optional `fee-charged/fee` step (R62) | Captures `['10','1','109']`; minor-unit outputs amount 1000, fee 100, balance 10900; 10000 + 1000 − 100 = 10900 follows. Reported 11000 instead warns; arrival speaks credit amount and explicit fee, omits balance |
| P19 | Known source/account: posted baseline 10000 and prior available value 8000; `Kite Bank debit 10 balance 90 available 70 end`, typed amount/balance/availableBalance with no fee slot, feeMode `none` and no fee-charged step (R62) | Amount 1000, posted 9000, available 7000 minor units. Posted follows 10000 − 1000; do not compare 7000 to posted 9000 or claim that the available value follows. Version A privately displays available 7000 without an arithmetic claim because its schema has no no-holds permission. Neither balance speaks on arrival |
| P20 | Same synthetic OTP `Your code is 123456`: Android 15 untrusted-listener fixture with detected OTP content redacted; Android 14-or-older fixture with visible body; redacted fixture with no reliable OTP signal | Known OTP in either version uses only `Secret code. Tell no one.` with no code, teach/hash/cache/cloud/audio value. Unknown redacted content uses generic private-message speech. No attempt to recover hidden digits; actual device behavior is a P4 gate |

S10's complete ordered semantic result is `amount: '1000', currency: 'NGN', direction: 'debit', counterparty: 'Ada', balance: '10000', date: null, reference: null, account: null, holderName: null, time: null, fee: null, availableBalance: null, phone: null, branch: null, other: null`. A separate `other` vector returns `['first value','second value']` for two such blanks, not a scalar string.

## 13. Required device and release gates

| Gate | Required evidence before activation |
|---|---|
| P0 | Three draws; at least 90% on both the original seven-slot and expanded fifteen-slot extraction tasks; 25/25 ON_DEVICE per draw; text-only options; zero AI Logic requests with LanguageModel removed; raw results saved privately without claiming the expanded result already exists |
| P4 | Actual API level/low-RAM flag; release-signed APK; restricted-settings steps; real SMS offline reaches listener/receiver; prove the exact originating-address field independently from contact/title for each device/app path and exercise P14–P17; measure Android 15 redacted versus older visible OTP behavior (P20); model status returns without crash; value-free PREFER_ON_DEVICE goes IN_CLOUD; ONLY_ON_DEVICE throws without a request; production App Check AI Logic call/Firestore read; library survives reboot offline; offline voices inventoried |
| P0b | Before product code, owner receives the registered delete-the-model verdict; Nano must beat the best of the two specified baselines by 20 points on the hard subset; fail means Marra falls under v2; these specifications neither inspect its held-out material nor infer its outcome |
| P1 | Pixel STABLE then PREVIEW; log selected model/source; KSP and @Generable; temperature 0, topK 1, fixed seed 42 where supported; French reported separately; model-status/download UI and real/simulated listener observations |
| P2 | At least 8 alerts per sender and at least 8 per tested direction/status frame so both disjoint halves retain 4 distinct samples; mixed-direction tests may need more than 8 per sender; debit-only versus mixed; at least 4/5 code hashes agree; Chrome/Chrome and Chrome/Pixel blank-type agreement at least 90%; identical planted-name audit flags; third vote/value-free referee for disputed types; canonical failure fixed/retested before fallback |
| P3 | Live free-project SDK TTS call; actual AI Studio limits; 20 quick calls measure 429 onset; 200 numbers round-trip; native speaker approves 20 joined amounts per selected language; pre-generate demo clips; no unsupported Yoruba voice claim |
| P5 | Stub on 22 November and full path by 24 November: clean no-Nano Chrome and release APK each pass production providers, one value-free cloud call and Firestore read; full reader/unknown-lane flow after integration |

If notification access cannot bind, provide share-to-reader and the sideloaded SMS-receiver lane; unknown intake metadata remains unknown sender. Below API 26 use a reader-only flavor without the on-device dependency. Firestore App Check failure uses SPEC-firestore's project-wide enforcement-off/static-library fallback. AI Logic inference, raw alerts, real-SMS offline shots and ledger counts are never simulated as live evidence. Billing/rate/spend controls and the separate development project follow v2. Product implementation remains gated on the owner's post-P0b go/no-go; this document request authorizes specification work only.


## Digest check

Revision 6.1 check, 22 November 2026: the retained generator `node firebase/test/digest-vectors.mjs` reconstructs **all 13 exact preimages**; independent Python `hashlib.sha256` verifies every byte length, hex preimage and uppercase digest below. Only **DIGEST-PROPOSER-P-A** (145 to 210 bytes; `5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5`) and **DIGEST-BEHAVIOUR-P-A** (212 to 277 bytes; `36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB`) change from Revision 6: both use their B domain and append RS plus the synthetic tagSalt `000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F` (bytes 00 through 1F, intentionally public only for these fixtures). Real clients generate a private CSPRNG salt per member. All other 11 constructed rows are unchanged, including the 288-byte DIGEST-READING-P. The six Unicode-file rows retain their earlier file-byte values and were not downloaded again. Existing TypeScript/Kotlin engine vectors intentionally remain unchanged in this rules-only revision; [RULES-REV6-ENGINE-REQUESTS.md](RULES-REV6-ENGINE-REQUESTS.md) requests their two replacements and member/salt conformance cases. Rules/emulator tests use the Revision 6.1 recipe; future engine acceptance must use these bytes.

The first six rows hash the original UTF-8 source-file bytes from the [Unicode 15.1 directory](https://github.com/unicode-org/unicodetools/tree/main/unicodetools/data/ucd/15.1.0), including their original line endings, with no decoding normalization or re-encoding change. The six frame rows instantiate SPEC-template C01/D, U03/Café, U04/emoji, C02/credit, C03/braces and S10/P respectively. All remaining rows follow SPEC-firestore section 6's exact synthetic fixtures; SEPARATOR-US and SEPARATOR-RS hash just byte `1F` and byte `1E` for its R83 contracts checks. No printable escape spelling, JSON quotes, BOM or terminal newline is added to any constructed preimage.

| Vector name | Preimage length (bytes) | Uppercase SHA-256 hex |
|---|---:|---|
| `UnicodeData.txt` | 1914200 | `2FC713E6A31A87C4850A37FE2CAFFA4218180FADB5DE86B43A143DDB4581FB86` |
| `PropList.txt` | 136397 | `05672956317B6296BC2EC3D6CEF1F6452B57FF4F2EFC6DC55B0A19277D5FCFD1` |
| `CaseFolding.txt` | 84870 | `4E55ACFDC32825A22E87670E9056A3BF94AD7C5400065778E9E10F8314372BCF` |
| `NormalizationTest.txt` | 2625136 | `871238E37E3BE0696EC2BD0891119A041B052DA1A84485EDA05A5438724B223E` |
| `CompositionExclusions.txt` | 8888 | `59D2D9E3DFDF0A999CF9DAE11D594F053631222679A2F5710315EA07F7FE82AF` |
| `DerivedNormalizationProps.txt` | 1355530 | `8875DCCEE2BC1A7C1FE568A3B502A9E78C9E0495AFD96B6568B4294D0ED1F7E1` |
| `C01-D` | 74 | `EB4A00043B6AAA4FC10444A5614E23A233A264B2765FD94C8694962DCD040454` |
| `U03-CAFE` | 75 | `3296E39D39DDE061019DE4EA9A2EC8C4D8E4606BA8DBED83139CD1D07EF2C3FA` |
| `U04-EMOJI` | 86 | `CE4C0DDA1FC445696069716ED38C2631618E653B2ABB7EFEF30B3C5ADA500F13` |
| `C02-CREDIT` | 75 | `20423FFAC5366F8672B27E4D66F5FB3A23D61F5D1D37F147E65E1000C98546A4` |
| `C03-BRACES` | 73 | `727FF17A886769BFBDA18D9BE01304404D6DF5D5594EFD7E157DAD653FA1A961` |
| `S10-P` | 81 | `953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2` |
| `DIGEST-TYPING-P` | 50 | `8F79B40DF35C42757728BD76450A2A0E35E0494F8577CBEB68DB71D16E5E22F3` |
| `DIGEST-READING-P` | 288 | `D117F7946E39D642DA5B2095511C0792FF3D6ABF68E7AB9A195CCA5DD3633AC2` |
| `DIGEST-PROPOSER-P-A` | 210 | `5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5` |
| `DIGEST-SENDER-KITE` | 32 | `BF1BC49636CB2F4386CA5A11D149D5E3ABC8B8B2C24B58CF697CD7BB983A237D` |
| `DIGEST-BEHAVIOUR-P-A` | 277 | `36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB` |
| `SEPARATOR-US` | 1 | `FFE679BB831C95B67DC17819C63C5090D221AAC6F4C7BF530F594AB43D21FA1E` |
| `SEPARATOR-RS` | 1 | `9652595F37EDD08C51DFA26567E6CD76E6FA2709C3E578478CA398D316837A7A` |

Complete constructed preimages are given below as uppercase hexadecimal **bytes**, not text to hash. `bytes.fromhex` of each row is exactly the corresponding preimage above; the Unicode-file rows instead use their complete upstream files.

| Vector name | Exact preimage bytes in hex |
|---|---|
| `C01-D` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B206465626974201F20746F201F2062616C616E6365201F20656E64` |
| `U03-CAFE` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E436166C3A92042616E6B206465626974201F20746F201F2062616C616E6365201F20656E64` |
| `U04-EMOJI` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B20F09F91A9E2808DF09F92BB206465626974201F20746F201F2062616C616E6365201F20656E64` |
| `C02-CREDIT` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B20637265646974201F20746F201F2062616C616E6365201F20656E64` |
| `C03-BRACES` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B206465626974207B201F207D2062616C616E6365201F20656E64` |
| `S10-P` | `4D415252412D411F554E49434F44452D4649465445454E2D4F4E451F4C455849434F4E2D411E4B6974652042616E6B20706F73746564206465626974201F20746F201F2062616C616E6365201F20656E64` |
| `DIGEST-TYPING-P` | `545950494E472D411F64656269741F4E474E5F444F541E616D6F756E741F636F756E74657270617274791F62616C616E6365` |
| `DIGEST-READING-P` | `52454144494E472D411F393533414235373233344346334237323645464630383941413132313244393435433132443443373030364539443237443335374135383437363636433043321F384637394234304446333543343237353737323842443736343530413241304533354530343934463835373743424542363844423731443136453545323246331F6578706C61696E2D611F504852415345424F4F4B2D411F666978747572652D6D6F64656C1F666978747572652D762D6F6E651F5A45524F1F64656269741F64656269741F6E6F6E651F6E6F6E651F301E6D6F6E65792D6C6566743D616D6F756E741F70617274792D707269766174653D636F756E74657270617274791F62616C616E63652D707269766174653D62616C616E6365` |
| `DIGEST-PROPOSER-P-A` | `4D415252412D52454144494E472D421E393533414235373233344346334237323645464630383941413132313244393435433132443443373030364539443237443335374135383437363636433043321E343842364438383833413634303046453639413036383331413042433737323046383339353730353338453741343332454135333037353835423830364237301E30303031303230333034303530363037303830393041304230433044304530463130313131323133313431353136313731383139314131423143314431453146` |
| `DIGEST-SENDER-KITE` | `4D415252412D53454E4445522D411E6170703A636F6D2E6B6974652E62616E6B` |
| `DIGEST-BEHAVIOUR-P-A` | `4D415252412D4245484156494F55522D421E424631424334393633364342324634333836434135413131443134394435453341424338423842324332344235384346363937434437424239383341323337441E393533414235373233344346334237323645464630383941413132313244393435433132443443373030364539443237443335374135383437363636433043321E343842364438383833413634303046453639413036383331413042433737323046383339353730353338453741343332454135333037353835423830364237301E30303031303230333034303530363037303830393041304230433044304530463130313131323133313431353136313731383139314131423143314431453146` |
| `SEPARATOR-US` | `1F` |
| `SEPARATOR-RS` | `1E` |
