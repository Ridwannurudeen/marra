# Version-A review answers

The review answers below govern version A and change no normative digest.

1. **Q1: Missing account identity — Answered 21 Nov.** Keep no baseline for
   version A (SPEC-template section 10 / P05). An absent account makes no
   arithmetic claim and stores no baseline. It cannot borrow another account's
   baseline; a known account's existing baseline remains intact. Its reported
   balance is still available in local extraction.

2. **Q2: Single-alert private structure — Answered 21 Nov.** Version A builds no
   template from one alert. The alert goes through the section 11
   `ONLY_ON_DEVICE` private-read job as direct on-device extraction, with the
   required availability guard and verified inference source. It is never
   hashed or stored as a frame. The builder and `prepareTeaching` continue to
   reject fewer than four distinct normalized samples, including repeated
   copies of a single alert. No separate private-template builder is added.

3. **Q3: Conflicting lexical kind evidence — Answered 21 Nov.** Approve exactly
   this exception: when the anchors' discriminator roles contain only `fee` and
   `debit`, both are present, and the typing has a `fee` slot and no `amount`
   slot, kind `fee` is allowed. Every other conflicting mix remains rejected;
   this does not establish a general kind precedence. Explicit failed/reversal
   evidence cannot become an ordinary movement reading, and missing evidence
   cannot authorize a kind or direction. Multiword evidence never crosses a
   blank.

4. **Q4: Kotlin JSON boundary spelling — Reference behavior adopted 21 Nov.**
   The specification defines canonical wire bytes but does not separately define
   the spelling of numbers in the synthetic compact-JSON outbound audit. Follow
   the TypeScript reference's `JSON.stringify`: equivalent numeric inputs such
   as `1.0` and `1e0` serialize as `1`, and negative zero serializes as `0`.
   Preserve its well-formed string escaping and integer-property ordering too,
   so measured bytes, canary checks and ambiguous-match typing comparisons agree.
   This concerns JSON metadata only; money stays in exact decimal strings and
   balance arithmetic uses arbitrary-precision integers. Integral numeric audit
   IDs and catalog page counts are compared by value, not their JSON spelling.

5. **Q5: Fractional/underflowed JSON metadata — Ratified by the owner, 22 Nov.**
   Do not round a nonintegral audit token ID into an integer, or a nonzero
   requested reading temperature into zero. Kotlin validates these metadata
   values with exact decimal comparisons. For example, raw JSON audit ID
   `1.0000000000000001` rejects at `audit`, and raw reading temperature `1e-400`
   rejects at `reading`. JavaScript's native JSON parser first rounds these to
   `1` and `0`, so the reference can accept those spellings. This is a deliberate
   fail-closed difference for inputs outside the integer-ID/zero-temperature
   contract, following the specification-first rule. It does not alter
   valid shared inputs, canonical preimages or digests; Q4's compact-JSON audit
   formatting still follows the reference.

6. **Q6: Tariff catalog metadata — Fail-closed spec alignment 21 Nov.**
   Kotlin rejected a missing `pageCount` or a non-boolean `enabled`, while
   TypeScript accepted them. Neither field is optional: SPEC-firestore section 2
   (`tariffs/{tariffId}`) requires exactly `pageCount`
   (integer 1–2,000) and `enabled` (boolean), among the catalog fields.
   SPEC-template section 10 requires public catalog sender/pairing binding and
   does not make these fields optional. Both engines now require
   `enabled` to be literal `true` and `pageCount` to be an integer in 1–2,000
   before accepting a tariff-bearing reading. Missing, mistyped, fractional,
   zero or oversized page counts reject at `reading`. The page-count limit
   also makes the `1e+21` digest-number spelling divergence unreachable.

7. **Q7: Pasted structural confirmation capability — Pending owner ratification
   (fail-closed applied meanwhile), 22 Nov.** ER1 adds only
   `prepareConfirmation` for `source.kind = paste`, bound to an `existingHash`.
   It runs the same audited preparation body as listener teaching and returns
   explicit `source: paste`, `observedSource: false`, without a sender key.
   The pure engine verifies the exact preimage/hash, not remote commitment
   existence; the existing atomic second-account transition enforces existence
   and quorum. First teaching and sender ballots retain their listener rules.
   No share-to-sender or paste-to-listener conversion is introduced. The original
   five-field preparation result and all commitment/reveal bytes are unchanged.

8. **Q8: Balance checkpoint format, limits and expiry — Pending owner ratification
   (fail-closed applied meanwhile), 22 Nov.** ER2 uses canonical compact JSON
   `BALANCE-A`, with exact fields and byte ordering documented in README. Each
   baseline/duplicate array is capped at 1,024 rows; the entire string is capped
   at 262,144 UTF-8 bytes. The schema has at most three nesting levels. Reject
   malformed/noncanonical state, unsupported versions and oversized state; never
   truncate an export. Validate even expired rows before discarding them.
   Baselines and duplicates expire at receipt age 24 hours in ingest, export and
   restore. Receipt timestamps are never renewed by export or duplicate replay.
   Checkpoints require nonnegative safe-integer milliseconds and reject future
   or backwards clocks. Ingest rejects finite negative/fractional/unsafe
   timestamps and `eventTime > receivedAt` at `balance-state-time`, without
   clamping. Nonfinite ingest timestamps retain stage `balance`. Nonportable
   senders and stored account/value/profile/currency rows reject at
   `balance-state`; empty or whitespace-only messages retain normalization's
   `normalized-limit`. Candidate state exceeding the byte cap rejects at
   `balance-state-size`, with room reserved for a 16-digit `savedAt` so later
   clock growth cannot wedge export; restore requires the same byte headroom.
   Validation, arithmetic, expiry and eviction
   complete on staged state before ingest changes rows or clocks. Accepted
   sequences always export and restore at a valid clock at or after the latest
   receive/checkpoint floor. After checkpointing, receives before
   that checkpoint's clock reject. Successful exports update their clock and
   expiry atomically; rejected exports leave state intact. Both caps evict by
   oldest receipt then byte-order key during ingest. Restore validates normalized
   bounded identities, canonical exact minor-unit strings and profile/currency
   agreement, rejects duplicate/unordered identities, and returns a fresh tracker.
   This state contains personal local data and MUST NEVER enter QR, Firestore,
   analytics or public caches.

9. **Q9: Listener continuity and duplicate discontinuities — Ratified by the
   owner, 22 Nov.** A restart timestamp
   cannot establish uninterrupted listener coverage. Restore therefore drops all
   monetary baselines by default while retaining unexpired duplicate history.
   Preserve baselines only with explicit `coverageContinuous = true`: the
   adapter attests continuity, and the engine trusts the stored baselines.
   Schema validation supplies no integrity or authenticity check. A stale
   baseline after an unreported gap yields a false warning, not a hidden
   mismatch. Forging a baseline requires device-storage write access.
   Subsequent event-time rollback,
   currency/profile changes and coverage gaps reset the applicable account as
   before. An explicit gap/out-of-order marker on a duplicate must also clear
   that known source/account's baseline; it cannot replay or rebaseline from the
   duplicate. Other accounts are preserved. An absent account still establishes
   no baseline and borrows none (Q1); available balances remain display-only.
   The stricter ingest behavior (duplicate plus gap/out-of-order clears the
   baseline; 1,024-row eviction by oldest receipt then byte-order key) is
   **Pending owner ratification (applied meanwhile)**.

10. **Q10: Closed practice API and production isolation — Pending owner
    ratification (fail-closed applied meanwhile), 22 Nov.** ER3 exposes only
    fixed debit and credit fixtures for `Kite Practice Bank`, with NGN_DOT and
    amount/counterparty/balance slots. Credit replaces debit/to with credit/from;
    every literal is already permitted by R77. The compiled synthetic phrase
    plan uses existing closed steps and claims neither model generation nor a
    production reading confirmation. The API accepts no caller-authored bank,
    anchors, typing, phrase plan or trust flags. One practice read is local only;
    random demonstration values never enter its value-free template descriptor.
    No source/account quorum or balance tracker is created. Because the pure
    production installer has no namespace argument, production installation and
    audited teaching/confirmation reserve all three exact R77 bank-name phrases
    at `practice-isolation`. Whole-phrase token boundaries distinguish Bank from
    Bankers. Normalized teaching samples are checked before audit/structure can
    blank a name, and production library matching checks the normalized message
    before a broad frame can capture that name as a value. Lower fixture
    primitives remain available. R77/R78 document shape is unchanged: only
    canonical/anchors/practice/createdAt may be
    shared in the practice namespace, under the existing authorization rules.

11. **Q11: Paste phrase, quarantine and missing release artifacts — Pending
    owner ratification and reviewed assets (fail-closed applied meanwhile),
    22 Nov.** ER4 adds the local event ID `pasted-message` with exactly `This
    message was pasted. Its sender cannot be checked.` followed by
    private-message. It is deliberately separate from ordinary speech: a pasted
    library match cannot manufacture an observed source or numeric capability
    by passing verified/fields/sender metadata. Reliable OTP/uncertain-code
    signals run before body validation and emit secret-code only, without a
    sender. Redacted content with no reliable OTP signal retains section 10's
    private-message-only rule. Otherwise normalization and five-language OTP
    detection precede the paste caveat. Generic unknown listener speech is
    unchanged. No baseline, first commitment or sender ballot is authorized.
    The permitted source files supply no reviewed translations or public audio;
    this engine report cannot claim either exists. SPEC-firestore section 2 currently
    lists a closed PHRASEBOOK-A manifest without this ID. Coordinate its reviewed
    registry/version decision with the Firestore contract and supply reviewed en/ha/sw/hi/fr
    translations and validated public PCM-A clips before activating cached
    multilingual speech. No invented review, missing-clip success, silent English
    substitution or cloud generation from private alert values is permitted.

C09 coverage clarification: some independent byte-limit one-over members also
exceed an earlier scalar/raw limit. The full pipeline rejects at its first guard;
the shared `limits` cases use the same production primitive to exercise each
named byte/scalar/token bound separately. These are not claims that every later
stage can be reached through a valid earlier stage.
