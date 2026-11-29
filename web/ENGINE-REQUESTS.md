# Engine requests

Current status, 29 Nov 2026: the later web retirement implementation and checks are recorded in [REV62-RESULTS.md](REV62-RESULTS.md), and the deployed reader is recorded in [the hosted report](../docs/HOSTED-JUDGE-REPORT.md). The requests and compatibility limits below describe the 22 November checkpoint.

The work recorded here changed only `web/`. Engine, Firebase and specification files were read-only.

## ER1: Audited pasted confirmation of an existing commitment

**Implemented in `engine/ts`; integrated in this web pass.** The desk selects an
existing commitment before the first Nano call, and uses
`prepareConfirmation({ ...auditedInput, source: {kind: "paste"}, existingHash })`.
The result must retain `source: "paste"` and `observedSource: false`, and match the
selected hash. Every current category, extraction, audit, typing and exact-preimage
check remains active. A paste cannot start a commitment or cast a sender ballot.
Atomic second-account reveal and separate type voting retain the existing bytes.
The browser test exercises this through the real Firebase SDK with a mocked
native model. The web emulator and browser suites now load the current
`firebase/firestore.rules`; administrative setup supplies synthetic registries
only. Client writes receive no privileged bypass.

## ER2: Versioned local balance and duplicate state

**Implemented in both engines.** The TypeScript API is
`BalanceTracker.exportState(now)` and
`BalanceTracker.restoreState(serialized, now, coverageContinuous = false)`.
The versioned `BALANCE-A` contract, bounded rows/bytes, 24-hour expiry and listener
continuity rules are documented in `engine/README.md` and Q8 through Q9. The applied
fail-closed choices still carry the owner's ratification status recorded there.

**M4 is Android-listener-only.** Browser paste has no authenticated sender and no
continuous listener coverage; it cannot establish a trusted baseline or produce
a real balance-mismatch warning. This web pass makes no such claim and does not
serialize private listener state. The reader renderer supports the caution slip
as a shared visual contract. Its balance-mismatch captures explicitly say
"Android preview" and are synthetic design previews, not web execution evidence.
Checkpoint material must never enter Firestore, QR data, public audio or analytics.

## ER3: Practice credit template

**Implemented upstream and integrated.** The existing practice selector adds
Kite Practice Bank credit using `preparePractice('credit')`. Its exact engine
anchors/canonical/hash enter the practice QR and the four-field template record;
`readPractice('credit', text)` supplies local fields and speech. The first batch
also creates the immutable owner record and charges one salted usage action.
Example values stay local. Existing debit choices remain available. Practice
still supplies no production sender or account quorum.

## ER4: Pasted message, sender cannot be checked

**Engine API implemented and integrated; reviewed audio remains open.** Browser
paste calls `pastedSpeechEvents({...input, source:{kind:'paste'}})`. The engine
supplies pasted-message then private-message, or the earlier OTP/redaction
quarantine. Local structural captures remain display-only; paste supplies no
numeric speech, source attestation, balance baseline, first commitment or sender
ballot. Unknown listener sources retain their existing warning.

English uses the engine's exact sentence. Hausa, Swahili, Hindi and French local
speech strings are marked `needs native check`; they are provisional translations,
not reviewed recordings. `engine/README.md` and Q11 explicitly leave reviewed
translations, a PHRASEBOOK-A registry decision and public PCM clips open. The web
does not add this ID to the current closed registry or fabricate cached audio.
Playback continues to require an explicitly local voice when approved cached
audio is absent. Native review and audio activation remain an upstream release
gate.

## ER6.1: Shared member and salted digest APIs

The current engine still exports the old UID-based `accountTag` and
`behaviourDigest`. Web follows SPEC-firestore Revision 6.1 with adapter helpers
built on the engine's strict `sha256`/`RS` boundary, matching Android `Member.kt`.
Member and both B-domain tag vectors pass. Move these pure helpers and the two
updated digest rows into both engines as requested by
`docs/RULES-REV6-ENGINE-REQUESTS.md`; authentication, server reads, entropy and
migration remain adapter responsibilities. No engine code was copied or edited.

## ER6.3: Local overlap diagnostics and explicit pairing

The web now filters frame competition by the observed sender's unique active
public quorum and retains rival-quorum metadata in `bindingConflicts`. An
unrelated unbound frame cannot suppress an eligible result. Incompatible eligible
frames still refuse in either order through `matchLibrary`.

The current engine exposes only an `EngineError.stage` for that refusal, with
no structured frame/binding diagnostics. A visible local overlap report needs
the ER6-3 API requested by the rules owner; raw messages/captures must stay local.
The web also has no explicit compatible local-pairing schema or helper workflow;
unproven local phone senders stay generic. These portions of C22 are not claimed
complete. The browser's actual intake remains paste-only.

## Rules/client recovery question

Current `templateGet` permits unrevealed commitments, trusted templates, and
otherwise an existing member. A revealed template with depleted support and
`trusted:false` therefore denies the fresh-parent read to a new member. Both
clients' ordinary join/review protocol needs that read. Decide whether such
recovery is supported, and specify an authorized protocol or Rules change before
adding it. This web pass does not relax Rules, guess current state or retry around
permission denial.

## Revision 6.2 retirement contract changed during validation

The shared Rules file changed after the Rev 6.1 real-rules suite passed. At
SHA-256 `CC72FBFE9BC6659EC016C5E7A2FAB474CEE1E9ADC24BA3F1EEC03C280AC0DC13`,
`retirementRequired` requires a new `retired/{hash}` record when withdrawal
changes structural trust from true to false. Android and this Rev 6.1 web
protocol still compose the same parent/teacher withdrawal without that new
companion. The new missing-parent get grant is reflected in the practice
isolation test: the production parent is absent, rather than permission-denied.

The new lifecycle is not yet implementable completely within `web/`:

- The Rules permit trust to recover through fresh membership, but a second
  retirement requires `!exists(retired/{hash})`. A previous marker cannot be
  updated or deleted by a client. Later quorum-dropping withdrawal is therefore
  denied even if it supplies another marker.
- The handoff says an existing marker can be superseded by newer trust, but the
  exact parent schema has no trust timestamp or specified ordering protocol.

Finalize repeat retirement and re-trust semantics in Rules/SPEC first. Then both
adapters need the atomic, uncharged retirement companion and server-only marker
reads; reader refresh must use affirmative marker/not-found evidence even when
the existing untrusted parent is unreadable, while a bare permission denial and
offline-cache absence must never revoke trust. Cover retirement, restoration,
second retirement, unchanged usage under freeze and reader quarantine. This
in-progress Revision 6.2 addition is not claimed as Rev 6.1 compatibility work.

## Other artifact and evidence gates

- Ready and repeat sentences are localized UI speech in this pass, synthesized
  only through an explicitly local voice. Engine phrase IDs and cached public
  audio for these two states remain a phrasebook/audio follow-up; no engine
  events were invented. ER4 cached audio remains separate.
- The offline snapshot carries neither teacher-account lineage nor a structural
  confirmation date. The proof seal states that absence, shows measured local
  read counts and zero reader model calls, and probes actual local model API
  availability. It does not turn a browser capability into inference evidence.
- Reading records are language-free. Library language chips remain pending and
  play a language sample; supported language slots are not per-language quorum.
- Number-audio grammar and native-speaker/P3 comprehension remain release gates.
  The spoken exact-minor-unit path is unchanged. `Intl.NumberFormat` is a display
  formatter only; it never rewrites an engine speech event.
