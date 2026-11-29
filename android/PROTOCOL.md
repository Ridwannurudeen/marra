# Android protocol boundary

`protocol` is a Kotlin JVM library (JDK/JVM 21) using the included
`marra:marra-engine:0.1.0` build. It uses the engine's public JSON APIs and does not
copy engine algorithms. JUnit is pinned to 4.13.2; JSON comes from the engine's
`kotlinx-serialization-json:1.8.1` API dependency.

The reference inspected with `git show web-desk:<path>` was
`web/src/data/protocol.ts`, `index.ts`, `settings.ts`, `practice.ts`, `proof.ts`,
`library.ts`, `closed-spellings.ts`, `web/src/setup.ts`, and `web/src/reader/index.ts`.
The authoritative constraints are `docs/SPEC-firestore.md`, `docs/SPEC-template.md`
and `firebase/firestore.rules`. No web checkout or production Firebase action is
required.

The current Revision 6.2 Rules supersede the web reference's older wire schema. Inspected
Rules SHA-256: `FA8728D2FD5ECF51D77D7F85C7639AA239DC11EA361F9F7004442232D5753962`.
Android keeps the web's transaction steps but uses the current member identity,
sender pairs, candidate typing paths and practice ownership contract.

## Atomic transitions

All public composers return `List<Operation>`, each containing `path: String`,
`data: JsonObject`, optional typed `fieldUpdates`, and a document `delete` flag. Existing template and teacher
mutations update only changed leaf fields through `FieldPath`; new documents use
`set`. This preserves untouched support entries and their stored numeric types
under Revision 6/C19. A null update value means delete; `JsonNull` means store null.
Public data and exact update paths/values appear in the reviewed transaction;
the owner-private usage salt is omitted from its display.
`ProtocolState.uid` supplies the derived Google member hash,
not the Firebase UID; it also supplies request-time sentinel,
current used count, parent, own private teacher and private `tagSalt`. All hashes are uppercase.

| Composer | Atomic writes |
| --- | --- |
| `composeCommit` | parent + private teacher + usage; first only hash, second reveals exact local preimage; a coherent 1→2 re-trust also deletes the client marker |
| `composeRetrustCommit` | sparse parent update + private teacher + usage + client-marker deletion when the retained untrusted parent cannot be read |
| `composeTypeVote` | parent support/automatic winning lock + private ballot + usage |
| `composeLock` | parent winning typing + usage |
| `composeSenderVote` | parent support/immutable exact reading plan + private ballot + usage |
| `composeWithdrawal` | parent support revocation + private withdrawal; a 6.2 trust drop also creates the retirement marker and own private request; no usage, works under freeze |
| `composeProposal` | private digest + discoverable proposal tag/time + usage |
| `composeBlind` | private independent digest + usage |
| `composeReveal` | confirmed full reading and independent confirmation + usage |
| `composeEnrol` | private sender enrolment + usage |
| `composeWithdrawSender` | private enrolment withdrawal; no usage |
| `composeCandidate` | restricted closed-vocabulary candidate + usage |
| `composeBehaviour` | independent local four-to-sixteen sample confirmation + usage |
| `composePractice` | new owner + practice-only closed-vocabulary skeleton + usage; existing owner omits the owner write |

Restricted candidates never receive production trust. Practice uses only the
three exact invented bank names. The 397 fixed NFC spelling bytes were extracted
from the web's normative table, then compared against its raw Git bytes; no host
case conversion is used.

## Firebase adapter

`FirebaseProtocolClient` reads preview documents from `Source.SERVER`, presents
measured application JSON to its suspend approval callback, then reads the same
paths inside `runTransaction`, recomposes, and rejects changed raw operations or account
UID before any write. Approval runs outside the retryable transaction callback.
The SDK alone handles contention retries; permission failures are propagated.
Only verified Google contributors may write. Authenticated readers may sync.

Contribution authorization refreshes the ID token and requires the current
Google provider, verified email and exactly one Google subject in the token's
`firebase.identities`. Private document IDs use uppercase SHA-256
of `MARRA-MEMBER-A`, ASCII record separator, and the exact subject. The actual
Firebase UID remains the outbound approval/account guard. Before writing, both
UID and the linked Google subject must still match. Two Firebase UIDs for one
Google subject therefore share a single member slot. No subject is published.

Every charged action reads `usage/{member}`. When absent, `ReviewedContribution`
generates 32 CSPRNG bytes once, encoded as 64 uppercase hex characters, outside
the retryable composer. Existing usage supplies its immutable salt on every
device. All usage writes include that same salt and an integer +1 count. Reading
tags use `MARRA-READING-B + RS + hash + RS + member + RS + tagSalt`; candidate
and behavioural tags use `MARRA-BEHAVIOUR-B + RS + senderHash + RS + candidateHash
+ RS + member + RS + tagSalt`, with no typing-digest suffix. The protocol adapter
pins both independent Rev 6.1 SPEC vectors; shared engine APIs remain requested
in [ENGINE-REQUESTS.md](ENGINE-REQUESTS.md).

If another device wins a first-create race, the transaction rereads its salt and
stops for a fresh review; it never automatically sends a replacement tag. Raw
operation equality, including private salt and leaf updates, protects against
changes hidden by display redaction. Existing saltless/malformed usage refuses
contribution with an administrative-migration status, preserving lifetime usage.
SPEC 6.1 requires freeze, seed salts and migrate related tags, verify, then
unfreeze; it specifies no client automatic migration. Withdrawals stay uncharged
and do not read or require a salt.

An initial typing lock requires support at least two and a strict majority of
the teacher count; an already locked library remains eligible with support at
least two. Public sender support keys are `senderHash:readingDigest`, and each
stored plan must match that exact digest. A binding requires pair support at
least two with no rival pair at least two. Raw sender identifiers stay private.
Candidate and behaviour paths include `typings/{typingDigest}`. A new practice
session creates its immutable `ownerMember` document atomically; adding to a known
session reads and checks that owner. New-session creation never probes a denied
missing-owner GET. Reading temperature is the exact integer zero.

Starting and joining remain separate API actions. Revision 6.2 permits an
authenticated server GET of a missing `templates/{hash}`. `startTemplate` still
uses own teacher, own usage, security and contracts as its four companion reads,
plus the independent retirement probe; it composes the first parent with no
preimage and lets Rules reject an existing-parent race. `commitTemplate` joins a
known existing parent. Permission denial is never converted to absence. The six
regressions in `tools/first-commit-regression.test.mjs` prove server-confirmed
missing parent and marker, companion-read permission, successful atomic start,
denied racing overwrite without a usage charge, shared-Google-subject quorum
resistance and acceptance of an indexed reading proposal batch.

Every join server-probes `retired/{hash}` before ordinary reads. An `admin: true`
marker stops the join with the localized Admin warning. A paid, salted join from
exactly one teacher and false trust to two teachers and true trust deletes a
client-shaped marker in the same transaction. A fresh contributor cannot read a
retained revealed, untrusted parent. Only a successful client-marker probe plus
that exact parent permission denial enables `composeRetrustCommit`: it updates
only `teacherCount: 2` and `trusted: true`, creates the own teacher and ordinary
usage charge, and deletes the marker. It does not read the denied parent inside
the transaction or fabricate its other fields. Rules enforce the actual 1→2,
false→true transition; a missing parent, existing membership, frozen writes,
missing salt or Admin marker cannot use this path.

Before a trust-dropping withdrawal, a server marker permission denial selects
the legacy 6.1 two-write batch; successful absence selects the exact 6.2 four
writes: parent update, own teacher tombstone, `retired/{hash}` exactly
`{retiredAt: serverTimestamp}`, and `retirementRequests/{member}` exactly
`{hash, updatedAt: serverTimestamp}`. A present marker stops the withdrawal with
"Retired; needs Admin or quorum re-trust." Other withdrawals keep their ordinary
writes. No withdrawal reads usage or needs a salt. Submit one withdrawal of ANY
kind per batch, including template and sender-enrolment withdrawals; never mix
withdrawals with joins. Successful marker probes become transaction read
dependencies; changed operations require another review. Unavailability never
selects the legacy branch. Marker requests are write-only to the client.

Together with `library-revalidation.test.mjs`, 11 actual Rules emulator tests
pass against the 6.2 source hash above. The lifecycle test verifies retirement,
independent marker evidence despite a denied parent, a paid sparse 1→2 re-trust
that deletes the marker, and fresh typing/sender quorum before reader readiness
returns. Admin-marker controls verify atomic denial. Kotlin tests exercise the
actual warning, quarantine and restore decisions. Usage creates and updates
independently require contributor authorization at the Rules match boundary.

Run from `android/tools` with JDK 21. This is a host-only Firestore emulator;
it does not use an Android device or Android emulator:

```powershell
npx --yes firebase-tools@15.37.0 emulators:exec --only firestore --project demo-marra-android --config firebase-regression.json "node --test --test-concurrency=1 first-commit-regression.test.mjs library-revalidation.test.mjs"
```

The isolated CLI config starts deny-all rules; the test then loads the actual
`firebase/firestore.rules` bytes. It uses the repository's pinned Firebase
13.4.0 and rules-unit-testing 6.0.0 packages and ports 8089/4409/4509/9159.

Read `OutboundReview` counts use `application-json-not-transport`; writes use
`application-json-not-transport-private-usage-redacted`. The write byte count
includes the full private application JSON, while its `serialized` display and
outbound event omit `tagSalt` from usage data and field updates. No salt is logged.
Firebase transport overhead, authentication and App Check tokens are not included.
Canary checks reject planted private substrings under anchors, canonical and
text fields. They are not a substitute for the on-device engine audit.

`FirebaseCodec` preserves Firestore timestamps as
`{"$timestamp":{"seconds":1800000000,"nanoseconds":0}}`, bytes as base64
`{"$bytes":"..."}`, and maps `{"$requestTime":true}` only to the server-time
transform. Timestamps from manifests and confirmation evidence must validate.

`syncLibrary` fetches fresh contracts, the enabled model, all requested parents
(or limit-50 document-ID pages), every exact sender-bound confirmed digest and
any public tariff. It validates support, released skeleton/type/reading hashes,
two independent accounts, model context and sender semantics before producing
`MARRA-READER-A`. Full-library queries continue through limit-50 pages. Entries
are validated individually within the protocol snapshot caps and aggregated for
installation; there is no 100-template aggregate-library limit. QR selections
remain bounded at 100. Individually valid readings with mixed tariffs remain an
unsupported client shape and skip only that entry. Immutable server parent or
reading proof failures quarantine cached trust immediately. Per-record proofs
check the requested digest, confirmation, canonical bytes, parent plan and kind
evidence before testing compatibility with the current registries. Their temporary
structural context is never installed: admission still requires the fetched model
and tariff manifests. A current model mismatch or tariff page conflict is an
incomplete refresh, not proof that the template is corrupt.
Three consecutive completed FULL-sync skips suspend the hash, regardless of the
skip reason; the encrypted `localSkipCounts` survive restart. Selected-hash syncs
do not increment these counts. A validated refresh clears the count and suspension.
The helper reports the skipped count. Reader bindings contain opaque sender hashes. Unresolved competing
pairs are retained as explicit binding conflicts and cannot install trusted
sender meaning. A write freeze does not disable library reads. A complete download
merges valid entries with unaffected cached entries before replacing the encrypted
offline library. An incomplete download applies only independently confirmed
quarantine evidence. Atomic encrypted writes retain
the previous file until replacement; the file is never deleted before writing.

An exact template/confirmed-reading missing response or any readiness failure
on a server-supplied parent, whether queried or read individually, produces
`LibraryRevalidationRequired`, carrying its hash and path. The sender-plan read
and active-plan validation share this readiness seam: absent `senderPlans` or
`senderSupport`, fractional/string/overflowing support, and empty/inactive plans
quarantine instead of skipping cached trust. Parent and retirement-marker reads
are independent. A server-confirmed missing parent OR an existing marker supplies
retirement evidence, even if the other read denies or is unavailable. There is no
`trustedAt` override. A bare permission denial, cached absence or unavailability
never supplies document evidence. Without independent evidence, Firestore or
network failures abort the sync with the previous cache, pairings and last-sync
time intact. An unrelated hash failure cannot discard confirmed quarantine,
regardless of hash order. Failed queries and registry reads still allow direct
known-hash parent/marker probes. `LibraryRefresh.failure` marks an incomplete
result: it cannot install or restore material, change cached metadata or advance
skip counts. Its quarantine history records the fresh check time while both the
persisted `generatedAt` and displayed last-sync retain the previous successful
time. With no previous cache, incomplete results cannot create an installation.
Cancellation and account/review failures always abort.
Firestore acquires its own App Check
token; Android does not require a separate token fetch before each read. See
[VERSIONS.md](VERSIONS.md) for the pinned SDK source: App Check rejection has no
special document-scoped exception code. Decoder and other per-template
compatibility failures skip only that entry without quarantining its cached copy.
Ready parents with empty sender plans or no ACTIVE sender plan supply document
evidence through the same retirement seam. ACTIVE requires support at least two
and no rival at least two for that sender. A ready parent's validated sender-plan
metadata also removes an inactive cached binding when another plan remains active,
even if reading or tariff validation subsequently skips the template.
An omitted cached hash is rechecked directly, so a taken-down parent cannot remain
trusted just because a public query excluded it. Full-library mode continues
after an evidenced per-document failure. A completed refresh normally removes
only evidenced hashes and their bindings, and records local quarantine markers.
All local pairing rows stay stored; unavailable pairings become dormant.
When new cached-hash removals exceed **max(2, 25% of cached templates)**, they are
saved as `localSuspended` instead: rows, bindings and pairings stay stored, while
trusted reading, arrival speech and replay are suspended. The reader displays
"Reading suspended"; installation also stops speech already playing. Suspended
sender metadata still admits app alerts so their status can be displayed.
A later validated refresh clears suspension; repeated per-document evidence
quarantines an already suspended hash even during another mass takedown, including
hashes suspended by repeated skips. Skipped entries and failed syncs do not clear
suspension. Uncached hashes suspended after three skips are also individually
rechecked if omitted by a later query. Suspension is deliberately checked before
sender selection: an overlapping suspended frame silences the matching alert even
when another sender could otherwise interpret it. This is the accepted fail-safe.
All evidence enters through `serverEvidenceThatHashIsRetired`. Restoration needs
a server-confirmed absent marker, a current trusted/read-ready parent and every
ordinary installation, typing, sender and exact-reading validation. Local
pairing approval requirements still apply. Server point-gets and queries reject
cached responses; an offline failure retains the last successful sync time.
The page cap is **100 queries**
(at most 5,000 examined parents); if another page is needed, stop ordinary
installation and retain the cache except independently confirmed quarantine.
Nonascending/repeated document IDs or cursors follow the same incomplete-refresh
policy. Both boundaries still probe known cached hashes for retirement evidence.
Another confirmed digest is never
substituted. AppGraph host tests reproduce the reader transitions; the
`tools/library-revalidation.test.mjs` tests separately verify real Rules responses.

The owner-level integral-double decision accepts stored support `2.0` as exact
integer 2 in readiness, quorum and contribution reads. Fractions, strings and
out-of-range values refuse; teacher counts, temperatures and usage remain strict
integers. Changed support writes are integers and untouched entries are omitted
from field-level writes, preserving C19 types. The exact independent member fixture is
`synthetic-teacher-a` ->
`48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70`.

`mergeLibraryRefresh` removes only evidenced unavailable templates, bindings and
binding conflicts. It records a local-only `localQuarantine` marker containing the public hash,
removed reading digests and check time. Successful refreshes use
`recordLibraryRefresh(previous, refreshed)` to retain this same history when a
query no longer returns material. History is capped at 256 hashes and 50 digests
per hash, in the existing encrypted cache; it is never sent to Firestore. Fresh
validated server evidence may authorize material again. `filterLocalPairings`
selects active pairings only when the hash is not suspended, its exact digest has
an ACTIVE sender plan, and its plan, currency and tariff still agree with the
refreshed confirmed record. A digest in `localQuarantine.readingDigests` also
requires explicit helper re-pairing. The encrypted `localPairingApprovals` bind
that approval to the local originating address, hash, digest and quarantine check;
approving one sender cannot reactivate another. Ordinary sync preserves approval;
renewed retirement of that digest invalidates it. Engine
validation failures are `EngineError`, an `IllegalArgumentException`, so a bad
pairing is excluded individually. Invalid pairings stay dormant across sync and
restart even after the template is quarantined. Suspended templates are counted
once in status, rather than also counting their pairings as dormant. Quarantine
status counts only hashes that were actually cached before that sync.

Pairings load independently of preferences, library and balance. A failed load
never permits writing an empty replacement. Only pairings validated against the
current library are installed; pairings for hashes absent from a partial snapshot
are retained privately across sync and restart, including after quarantine.
`libraryRestored` blocks sync after a failed library read or validation, preserving
the complete stored library and quarantine history. `preferencesRestored` blocks
preference writes from sync, helper edits and practice setup after a failed load,
preserving enabled packages. An absent file counts as a successful empty restore.
Malformed balance state cannot bypass package-cache refresh or listener rebind.
After a failed restore the helper screen offers an explicit erase confirmation.
Only confirmation resets the four encrypted records (library, preferences,
pairings and balance), their dedicated keystore alias, in-memory reader/balance
history and stale presentation/audio, then performs a full public-library sync.
An erase failure keeps recovery available and write guards closed; an offline
resync can be retried normally after successful erasure. Reset never runs automatically.
Cold-start shares queue behind restoration/current work, and activity history
launches cannot replay a consumed share.

## Setup QR

`SetupQr` matches `web/src/setup.ts`: `MARRA1-` plus unpadded base64url of gzip
UTF-8 JSON. A URL fragment is also accepted. Encoded data is at most 2,000 base64
characters; decompression stops above 131,072 bytes and rejects malformed UTF-8.
Gzip header/deflate bytes may differ between browser and JVM; decompressed JSON
and validators are the interoperability contract.

Production is exactly `version, namespace, language, languages, hashes`; it carries
selection only and cannot install inline trust. Practice is exactly `version,
namespace, language, sessionId, hash, anchors, canonical` and admits only the web's
fixed debit practice shape. Languages are `en, ha, sw, hi, fr` and production must
include English. Tests decode an actual Node 24 `CompressionStream('gzip')`
fixture generated with the web encoder's exact recipe.

SDK APIs were checked against Firebase's official
[transactions documentation](https://firebase.google.com/docs/firestore/manage-data/transactions)
and [Android authentication documentation](https://firebase.google.com/docs/auth/android/manage-users),
plus the pinned Android artifacts during compilation. Device checks still have
to prove production App Check and actual cross-account/server acceptance.
