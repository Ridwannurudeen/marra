# Web verification record

Current status, 29 Nov 2026: the reader and inert companion built from `71257d4` are hosted on the judged project. Three unallowlisted runs of the unchanged provided-URL walk failed at `desk`, 5/9 each, with an HTTP 403 Enterprise exchange. With a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build; the override was removed. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without it. The earlier `7336731` 9/9 remains historical. The controlled comparison strongly supports headless reCAPTCHA score rejection, but does not establish a real judge's browser score. The current build hashes, 37-pass/1-blocked static audit and proof limits are in [the hosted report](../docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026). The B2 cloud path remains disabled. The implementation records and test counts below are historical.

Screenshot cleanup, 29 Nov 2026: the public tree retains 45 PNGs referenced by surviving documentation, including all linked before/after pairs and the `web-fix1` captures. The 202 unreferenced review images were removed. The capture indexes retain the original metadata for retained images; the historical 117-image reader matrix is no longer in the public screenshot set, so `screenshots/reader-states.json` is an empty array.

# Historical web fix 3: full-sync sender-support retirement

22 November 2026. Changes are limited to `web/src/data/library.ts`,
`web/test/data/library.test.ts` and this report, preserving earlier web work.
No commit, deployment, emulator, browser or e2e run was made.

`loadLibrarySnapshot()` now calls
`serverEvidenceThatHashIsRetired(hash, 'no-public-binding')` for empty sender
support in both selected and full syncs. Full syncs therefore return an invalid
check for the existing Rules-backed quarantine path instead of silently retaining
the cached template's old bindings.

Two new full-sync cases supply `cachedHashes` and empty sender support: the
cached parent is either listed or omitted and fetched directly. Both require
`invalid` / `no-public-binding` and empty returned templates/bindings. Before the
fix, both failed because checks were empty (**45 passed, 2 failed**); after the
fix, all **47 library tests passed**.

## Deliberate cross-client parity difference

The web continues to classify a per-hash network or permission error as
unchecked/skipped, retaining that hash's cached knowledge. If the full sync
otherwise completes, that skip increments its consecutive-skip count; three
consecutive skips suspend the hash. Android's `LibraryDownload.kt` instead
rethrows `FirebaseFirestoreException` and `IOException`, aborting the whole sync
without counting that error as a per-hash skip. This difference is deliberate
and unchanged in this fix; the web's contracts/model/list failures still abort
the whole sync.

## Verification

| Check | Result |
|---|---|
| `npm --prefix web test -- test/data/library.test.ts` | **47 passed**, including the two new failing-before-fix cases |
| `npm --prefix web test` | **555 passed in 28 files**, zero failures/skips; **2 added cases** since web fix 2 |
| `npx tsc --noEmit` in `web/` | Passed, zero diagnostics |
| `VITE_FIREBASE_MODE=emulator npm --prefix web run build` | Passed, including service-worker asset generation; no emulator started |
| `git diff --check -- web` | Passed |

The existing large-chunk build advisory remains. This report records the verification
record inside the authorized `web/` boundary; prior results below are historical.

---

# Web fix 2: Review corrections

22 November 2026. Completed in `web/` only, preserving the existing web work.
Android commit `1aba58a` was inspected read-only: `SetupQr.kt`, `SetupQrTest.kt`,
`LibraryDownload.kt`, `DeviceReader.kt`, `AppGraph.kt` and `PROTOCOL.md`.
No commit, deployment, emulator, browser or e2e run was made. Counterfoil,
stylesheets, fonts, feedback and every motion remain unchanged.

## Each item, change and test

| Item | Change | Tests |
|---|---|---|
| 1. QR wire compatibility and recovery | Production and practice wire selections emit and accept `MARRA-SETUP-A`. Stored setup records retain B, including `MARRA-READER-B`. Desk builders still supply internal B records to `encodeSetup`, which produces A on the wire; practice preview converts A back to B only for storage. Existing A selections can recover a legacy reader after a fresh server sync while preserving the original cache archive. Bad URL fragments show the existing clear QR error, including when the camera-permission query also fails. | Setup **24**, main **33**. Android's exact marker from `SetupQrTest.decodesWebCompressionStreamFixture` is transcribed literally. Tests compare decompressed web JSON with the Android production field/version contract, decode the Android fixture, reject B wire data, restore a Rev 5 cache from a frozen A selector, preserve its archive and save A practice as B. Gzip header/deflate identity is not required by Android's protocol. |
| 2. Registry failures and consecutive skips | Missing, disabled or malformed tariff registries and a changed enabled model return unchecked, retaining cached templates, bindings and provenance. Only Rules-backed per-document evidence quarantines. Optional persisted `health.skipCounts` accepts existing records without that field. Completed full syncs increment current skipped hashes to at most 3; selected syncs preserve counts except checked/evidenced hashes. Three skips suspend even a never-cached hash. Success clears its count and suspension; omitted cached/suspended hashes are rechecked directly. Empty A selections mean full sync, matching Android; nonempty QR selections remain selected syncs. Existing web admission caps remain enforced. | Library **45**, sync **38**, storage **53**. Real-loader-to-sync/cache regressions cover missing tariff, disabled tariff and model rotation with **1 and 8** cached templates. Additional cases cover counts across reloads, selected-sync preservation, completed-full reset, three-skip suspension, uncached recheck/recovery, aborted full sync, atomic restrictions on save failure, mass-breaker count clearing and capacity pressure on old/new suspension markers. |
| 3. Whole-sync failure path | A sign-in, contracts or model failure marks requested/cached hashes unchecked while retaining knowledge, saved timestamp and provenance. It does not quarantine or increment full-sync skip counts. | **3** named sign-in/contracts/model regressions within sync **38**, plus the aborted-full regression. Each begins with checked cached knowledge and asserts persisted unchecked hashes; removing `markStoredUnchecked` makes these assertions fail. |
| 4. Revision 6.2 seam | The missing-parent branch is inside the per-hash `try`. Under 6.1 it still returns unchecked/missing-template; a later retirement-evidence throw there stays within the per-document boundary. No retirement reads or new 6.2 behavior were added. | Within library **45**: a missing parent followed by a valid sibling, and a TypeScript AST guard requiring the missing-parent branch inside that `try`. Moving it outside was tested and made the guard fail before restoration. Existing invalid-first/good-later cases still pass. |
| 5. Suspension and storage copy | Cached desk rows identify suspended readings. The reader keeps suspended frames installed for recognition, returns `suspended` / `template-suspended` before sender selection, and exposes no fields, balance or speech events. OTP/input gates remain first; an overlapping suspended frame also suspends an otherwise eligible reading, matching Android. Suspended attempts do not increment local read counts. Blocked storage has its own heading, notice and local recovery speech; that explanation does not depend on reading the unavailable audio cache. | Reader **42**, view **6**, desk **16**, main **33**, locales **22**, storage **53**. Tests cover app/paste/share suspension, overlaps in both orders, input/privacy gates, retained snapshots, cached desk labels, actual pasted intake through silent replay, blocked-storage routes/speech and all new locale keys/native-check markers. |

Focused counts overlap between items. The complete suite is **553 tests in 28
files**, including **48 added cases** since web fix 1. Regressions were observed
failing before their corresponding fixes. Independent final code review has
**zero remaining findings**.

## Final verification

| Check | Result |
|---|---|
| `npm --prefix web test` | **553 passed, 28 files**, zero failures/skips |
| `npx tsc --noEmit` in `web/` | Passed, zero diagnostics |
| `VITE_FIREBASE_MODE=emulator npm --prefix web run build` | Passed, including service-worker asset generation; no emulator started |
| `git diff --check -- web` | Passed |
| Design source check on changed main/desk/reader view | `[]` |
| Emulator / browser / e2e runs | **Not run** |

The existing Firebase chunk-size build advisory remains. Verification uses local
unit fixtures and mocks; it claims no new device, voice or production Firebase
evidence. All existing screenshot files are retained unchanged by this pass.

## Copy before and after

| Surface | Before | After |
|---|---|---|
| Invalid QR URL fragment | Fragment cleared back to `/qr` with no decode message. | `This is not a supported Marra setup QR. Ask the helper for a new one.` The existing localized `badQr` text is now shown for this path. |
| Bad fragment followed by rejected camera-permission query | `Open camera` could overwrite the decode error. | The bad-code message above remains; the camera fallback still appears on an otherwise empty scanner status. |
| Suspended cached-library row | Raw reading kind, e.g. `debit`. | `Reading suspended`; active rows keep their previous kind text. |
| Suspended reader frame | `Sender not verified` or `No matching template`, depending on the remaining eligible frames. | `Reading suspended`, with no money display or speech events. |
| Blocked-storage reader heading | `Scan setup`. | `Storage blocked`. |
| Blocked-storage notice and replay | `Scan the helper's setup code again. This saved setup cannot be used.` Replay could instead fail at the audio-cache read. | `Storage is blocked. Allow site storage, then try again.` Legacy/corrupt recovery keeps its existing rescan copy. |

Localized new suspension copy (all non-English additions require a native check):

| Language | Before | After |
|---|---|---|
| English | No dedicated suspended-reading label. | `Reading suspended` |
| Hausa | No dedicated suspended-reading label. | `An dakatar da karatu` |
| Swahili | No dedicated suspended-reading label. | `Usomaji umesitishwa` |
| Hindi | No dedicated suspended-reading label. | `पढ़ना रोका गया` |
| French | No dedicated suspended-reading label. | `Lecture suspendue` |

Localized blocked-storage heading and notice/replay:

| Language | Before: generic rescan heading; notice | After: blocked-storage heading; notice/replay |
|---|---|---|
| English | `Scan setup`; `Scan the helper's setup code again. This saved setup cannot be used.` | `Storage blocked`; `Storage is blocked. Allow site storage, then try again.` |
| Hausa | `Ɗauki lambar saitawa`; `Sake ɗaukar lambar saitawa ta mai taimako. Ba za a iya amfani da wannan saitin da aka adana ba.` | `An toshe adanawa`; `An toshe adanawa. Ba wa wannan shafin izinin adanawa, sannan ka sake gwadawa.` |
| Swahili | `Changanua usanidi`; `Changanua tena msimbo wa usanidi wa msaidizi. Usanidi huu uliohifadhiwa hauwezi kutumika.` | `Hifadhi imezuiwa`; `Hifadhi imezuiwa. Ruhusu tovuti kuhifadhi data, kisha ujaribu tena.` |
| Hindi | `सेटअप स्कैन करें`; `मददगार का सेटअप कोड फिर स्कैन करें। यह सहेजा गया सेटअप इस्तेमाल नहीं किया जा सकता।` | `स्टोरेज अवरुद्ध है`; `स्टोरेज अवरुद्ध है। साइट को डेटा सहेजने की अनुमति दें, फिर कोशिश करें।` |
| French | `Scanner la configuration`; `Scannez à nouveau le code de configuration de la personne qui vous aide. Cette configuration enregistrée ne peut pas être utilisée.` | `Stockage bloqué`; `Le stockage est bloqué. Autorisez le stockage pour ce site, puis réessayez.` |

The four existing non-English `badQr` translations are reused verbatim. No
existing engine phrase or translation was rewritten. No section, component,
image or animation was removed or redesigned.

## Verification record

This report records the session decisions and completion inside the authorized
`web/` boundary. The owner retains the final Rules/emulator/e2e and
Revision 6.2 retirement work. Prior runs and results below are historical.

---

# Earlier work: Web fix 1, Rev 6.1 review corrections

22 November 2026. Completed in `web/` only, preserving existing uncommitted web
work. No commit, deployment, emulator suite or e2e suite. The Rules test
emulator was left alone. Counterfoil, CSS, fonts and every motion are unchanged.

## Each item, change and test

| Item | Change | Tests |
|---|---|---|
| 1. Saved-reader upgrade | Setup/selection and reader versions are now `MARRA-SETUP-B` / `MARRA-READER-B`. `loadSetupState()` distinguishes usable, empty, legacy, corrupt and unavailable storage. Version A knowledge never activates. Loading/invalidation leave unusable bytes untouched; an explicit new save archives the original response under its raw-byte SHA-256 before replacement, including successive recoveries. Recovery status and a rescan link survive unavailable speech. | Storage **47**, setup **22**, main **23**. Main includes **15** actual-route cases: legacy Rev 5, broken JSON and corrupt current snapshot across `/qr`, `/reader`, `/reader/input`, `/privacy` and the boot error surface; **3** more retain recovery after unavailable voice. |
| 2. Independent trust checks | Every selected hash produces checked, invalid-with-reason or unchecked output. An invalid first hash no longer aborts later hashes. Template/reading/tariff transport failures remain unchecked, retaining that hash's cached state. Only Rules-backed invalid evidence can quarantine. `InvalidServerDocumentError` separates actual SDK document-validation failures from transport errors. Main reloads stored state in `finally` after either save outcome and never installs a stale returned setup. | Library **38**, read-gate **26**, sync **22**, and main save-success/save-failure cases. Covers bad-first/good-later, transport identity, actual SDK schema failures, missing documents and immediate quarantine use. |
| 3. Active desk bindings | `selectSenderPlans()` in `data/bindings.ts` is shared by the reader loader and library/proof/setup summaries. A unique support >=2 plan is active; a rival at >=2 conflicts. Names/kinds use active plans only. Pending/conflicted pairs show neutral `Pending`. | **15** desk route cases plus **5** selector cases = **20**. Includes pending, conflict, pending rivals, another independently active sender and missing verified names. |
| 4. Empty cache and breaker | Last-template invalidation retains setup, language, timestamp and an empty active set with status. New invalidations of cached, previously unsuspended hashes trip only above `max(2, cachedCount * 0.25)`. Their records remain saved but `installStoredReader()` excludes them from speech. A later definite invalid check quarantines; a valid check restores; an unavailable check preserves suspension. Restrictions persist before the refreshed save. | Storage **47**, sync **22**. Includes threshold, suspend/confirm/restore/unchecked, final-template removal and final-save failure. Full-cache additions respect all admission limits: **100 templates / 400 bindings / 400 conflicts**. Requested cached states take priority; unrequested old rows use only the remaining capacity. |
| 5. Conflict recognition | A verified conflict matches its installed frame and observed sender even without a downloaded reading body. It returns `conflict` / `sender-conflict`, no fields/balance, and private-message speech. Unattested metadata cannot grant conflict status. Engine normalization, OTP and practice-isolation gates stay in force. | Reader **38**, plus actual downloaded conflict-only snapshot reads in the library quorum cases. Includes absent bodies, unrelated frames/senders and private-input precedence. |
| 6. Copy evidence | Missing raw-key-to-pending and debit-practice rows are below, together with recovery/status copy. Debit practice `reading: { steps }` changes **no spoken output**; the old output remains. | Three actual intake-to-playback debit-bank cases in main. Locale suite **22**; every non-English addition is marked `needs native check`. |
| 7. Original transaction error | An offline first-create usage reread throws the original transaction Error object, attaching reread failure as `cause`. It introduces no retry/write. | Write-gate **31**, including **2** new failing-first identity/code/cause regressions checking one transaction and zero writes. |
| 8. Emulator evidence, no run | The missing-template assertion is marked **Rev 6.2 behavior**, not Rev 6.1 authorization proof. `scripts/emulator.mjs` hashes raw bytes at the same resolved rules path passed to Firebase CLI and prints `Firestore rules SHA-256 <hex>: <path>` before launch. | `node --check web/scripts/emulator.mjs` passed. Runner, emulator and e2e suites were **not executed**. The owner can cite the printed hash on the final Rules run. |

Focused-file counts overlap between items and must not be added together.
Regressions were observed failing before their corresponding fixes, including
the SDK boundary and cache-budget defects found during independent source review.

## Final verification

| Check | Result |
|---|---|
| `npm --prefix web test` | **505 passed, 28 files**, zero failures/skips |
| `npm --prefix web run typecheck` | Passed, zero diagnostics |
| `VITE_FIREBASE_MODE=emulator npm --prefix web run build` | Passed, including service-worker asset generation |
| `node --check web/scripts/emulator.mjs` | Passed; syntax only |
| `git diff --check -- web` | Passed |
| Design source check, `src/main.ts` / `src/desk.ts` | `[]` |
| Manual Playwright MCP, built UI only | **11** new `screenshots/web-fix1-*.png` captures at 1280x900, 375x667 and 320x568 |
| `test:emulator` / `test:e2e` | **Not run**, as instructed |

The existing large Firebase-chunk build advisory remains. Six supported setup
fixtures across four e2e files were updated to B without running those tests.

Manual browser checks used a local preview and synthetic, unverified cache
records. No Firebase, Nano or production voice evidence is claimed. The recovery
link survives unavailable speech. Combined paused/inactive/unchecked states in
Hausa and French fit both phone widths, inside the slip body above Replay,
without horizontal overflow. The first 320px Hausa check exposed overlapping
long labels; shortening only the new labels corrected it. CSS/motion are intact.

## Copy before and after

| Surface | Before | After |
|---|---|---|
| Sender without a verified name (missing Rev 6.1 row) | Raw key, e.g. `app:com.kite.bank`. | `Pending`; no invented sender name or new speech. |
| Library pending/conflicted pair | Names/kinds such as `Kite Bank` / `Money in` could come from non-active plans. | `Pending` / `Pending`, with the existing neutral lock icon. |
| Proof pending/conflicted pair | E.g. `Kite Bank · Money in, Money out · 6 accounts agreed`. | `Pending · Pending · 6 accounts agreed`; structural account count stays. |
| Setup pending/conflicted choice | `Kite Bank`. | `Pending`. |
| Active plan beside pending plans | E.g. `Kite Bank, Other Bank` / `Money in, Money out`. | Active names/kinds only, e.g. `Kite Bank` / `Money in`. Another independently active sender stays visible. |
| Conflicted observed sender speech | `This did not come from the usual sender.` then private-message. | Private-message only, matching Android; the sender is known but the reading conflicts. |
| Debit practice `speechEvents` (missing Rev 6.1 row; behaviour before 30 Nov 2026) | Without `reading: { steps }`: bank name, `Money left your account.`, `10.00 NGN`, `The other party.` for the test alert. | With `reading: { steps }`: **identical** for Marra, Kite and Cedar Practice Bank. Personal counterparty/balance stay private. No engine-contract change or speech rewrite is required. |
| Legacy/corrupt recovery | Generic error or unusable saved setup. | `Scan setup` heading/link and `Scan the helper's setup code again. This saved setup cannot be used.` Scan/input/error also show the notice, retained after no-voice fallback. |
| Replay on an unusable setup | Normal readiness speech could be used after a fallback. | The rescan instruction; no legacy knowledge is spoken. |
| Stored-library status | No paused/inactive/unchecked count. | `Paused: n · Inactive: n · Unchecked: n`, nonzero states only, plus `Scan setup`. |

New recovery/status strings (non-English requires native review):

| Language | Before | After: rescan; paused / inactive / unchecked |
|---|---|---|
| English | No recovery/status strings. | `Scan the helper's setup code again. This saved setup cannot be used.`; `Paused` / `Inactive` / `Unchecked` |
| Hausa | No recovery/status strings. | `Sake ɗaukar lambar saitawa ta mai taimako. Ba za a iya amfani da wannan saitin da aka adana ba.`; `An dakatar` / `Ba sa aiki` / `Ba a duba ba` |
| Swahili | No recovery/status strings. | `Changanua tena msimbo wa usanidi wa msaidizi. Usanidi huu uliohifadhiwa hauwezi kutumika.`; `Vimesitishwa` / `Havitumiki` / `Havijakaguliwa` |
| Hindi | No recovery/status strings. | `मददगार का सेटअप कोड फिर स्कैन करें। यह सहेजा गया सेटअप इस्तेमाल नहीं किया जा सकता।`; `रोके गए` / `निष्क्रिय` / `बिना जाँच` |
| French | No recovery/status strings. | `Scannez à nouveau le code de configuration de la personne qui vous aide. Cette configuration enregistrée ne peut pas être utilisée.`; `En pause` / `Inactifs` / `Non contrôlés` |

The unshipped long-label draft was shortened during the phone check:

| Language | Before: paused / inactive / unchecked draft | After: final labels |
|---|---|---|
| English | `Saved templates paused` / `Inactive templates` / `Templates not checked` | `Paused` / `Inactive` / `Unchecked` |
| Hausa | `An dakatar da samfuran da aka adana` / `Samfura marasa aiki` / `Ba a duba samfuran ba` | `An dakatar` / `Ba sa aiki` / `Ba a duba ba` |
| Swahili | `Violezo vilivyohifadhiwa vimesitishwa` / `Violezo visivyotumika` / `Violezo havijakaguliwa` | `Vimesitishwa` / `Havitumiki` / `Havijakaguliwa` |
| Hindi | `सहेजे गए टेम्पलेट रोके गए` / `निष्क्रिय टेम्पलेट` / `टेम्पलेट जाँचे नहीं गए` | `रोके गए` / `निष्क्रिय` / `बिना जाँच` |
| French | `Modèles enregistrés en pause` / `Modèles inactifs` / `Modèles non contrôlés` | `En pause` / `Inactifs` / `Non contrôlés` |

No section, component, existing image or animation was removed or redesigned.

## Verification record and deferred contract

`data/library.ts` exposes `serverEvidenceThatHashIsRetired(hash, reason)` as the
single per-hash seam for the later retirement reader contract. This change adds
no `retired/{hash}` read, missing-parent-as-retirement evidence or trust-dropping
withdrawal companion. A missing parent stays unchecked; permission/network
failures never become retirement evidence.

The owner handles the final Rules commit and next emulator/e2e runs. Earlier
19/19 emulator and 31/31 browser results below are historical; that suite's
missing-template get is explicitly Rev 6.2 behavior. They are not a new run or
Rev 6.1 authorization proof for this fix. This report saves the session's
decisions and next steps inside the authorized `web/` boundary.

---

# Earlier work: Rules Revision 6.1 and ER3/ER4

22 November 2026. All changes are under `web/`. No commit, deployment,
submission, production Firebase access or personal fixture data. Existing
changes outside this directory were left untouched. Counterfoil, fonts, screen
structure, CSS and every existing motion are retained. The approval recorded in
[the recorded removal decisions](REMOVALS.md) is acknowledged.

## Each requirement and its tests

| Item | Implementation | Tests |
|---|---|---|
| Identity | Fresh verified Google token with exactly one subject; derive `MARRA-MEMBER-A` + RS + exact subject. Every private path and tag input uses member. SDK UID only guards the session. Recheck identity after approval and in callbacks. | SPEC member vector; reminted UID, different subject, invalid Unicode/claims, same-UID identity switch; real Auth re-mint attack. |
| Salt | Server usage preflight and transactions; one CSPRNG 32-byte uppercase64 salt in first batch, reused unchanged. Race rereads winner from server and requires fresh review. Legacy unsalted usage fails closed. Salt is omitted from review/subscriber events. | SPEC B-domain account/behaviour vectors; entropy-call shape, retries, migration, cache boundary, server race and Rules immutability attacks. |
| Sender | Public keys are `senderHash:readingDigest`; raw keys stay in private ballots. Withdrawal rehashes and decrements only that pair. Unique quorum >=2 with no rival quorum activates a binding. | SPEC sender vector; 1/2, 2/1, 2/2, 2/3, both orders, exact-pair withdrawal and 2-to-1 retention; raw-key Rules denial. |
| Typing | First same-action/standalone lock requires >=2 and `support * 2 > teacherCount`. Later readiness retains the immutable lock at two supporters. C25 fallback has independent exact typings, not a new global lock. | Two-of-four/six ties, three-of-five majority, later membership and standalone lock; half-lock Rules attack. |
| Queries | Registry point gets only; ascending document ID, limit50 and `startAfter`, no offsets. Candidates/typings are direct gets. | Unit read boundaries; real client lists, registry-list and REST offset denials. |
| C19 numbers | Parent/teacher mutations use changed field paths, including deletion. Preserve untouched support entries. Read integral doubles; write integer counts. Reject negative-zero temperature/page before publishing. | Patch, threshold and negative-zero regressions; REST-seeded double count/support followed by SDK mutation verifies integer count/usage and unchanged double support. |
| C13 practice | Owner-first batch creates immutable `{ownerMember}`, four-field template and one charge. Append checks exact owner. | Android-shaped batch, foreign/extra-field owner refusal, real owner/foreign append and bounded public session reads. |
| C25 fallback | Candidate ends in `typings/{typingDigest}`; member confirmations are nested beneath it and carry typingDigest. Verify candidate sender/hash fields match the path. | Real enrolment, candidate, exact-typing confirmation, self-confirm refusal and revoked access; behaviour tag vector. |
| C22 eligibility | Only eligible installed frames compete. Pending/conflicting plans do not fetch reading bodies or suppress other senders. Each active reading carries its own tariff context. Revocation removes conflict metadata for revoked hashes. | Unbound/eligible overlaps in both orders, rival contexts, distinct active tariffs, tariff substitution and cache revocation. Reporting/pairing gaps remain below. |
| ER3 | Engine `preparePractice('credit')` supplies exact Kite credit shape; `readPractice('credit', text)` supplies local fields/events. QR validates the descriptor. Existing debit choices remain. | Engine shape/owner/QR tests, real-rules credit create, offline browser money-in speech and 375px capture. |
| ER4 | Speech comes exclusively from `pastedSpeechEvents({...input, source:{kind:'paste'}})`. Structural captures stay display-only; no money, name, balance or source attestation is inferred. | OTP/uncertain/redacted priority, engine event and locale tests, browser spoken warning and code quarantine. |

`startTemplate` now explicitly starts a new commitment without probing a missing
parent; `commitTemplate` joins an existing one, matching Android. New practice
creation similarly avoids probing a missing owner; append is a separate owner
read. Browser paste still cannot start a template or cast a sender ballot.

The final review found and fixed a shared Android reader limitation: all pair
digests were loaded before quorum, so a pending tariff rival could disable an
active binding. The web now selects unique quorums first and validates each
selected record with its own tariff context through engine APIs. This is an
internal snapshot change; Firestore documents are unchanged. The owner
should port the reader fix to Android.

## Validation

The full unit suite passes **386 tests in 25 files**, including the final tariff
and first-create race regressions. Typecheck and production build passed. The
production build used placeholder public Firebase/App Check configuration; it
made no production request.

The real-rules emulator suite passed **19/19** against Rules SHA-256
`A5120FEE8A3B22D1B76DD126D81B9BB9B7920FB13AF22267FD680F8DCAA2612C`.
The complete browser suite passed **31/31**, including offline ER3 credit speech,
ER4 provenance/quarantine and real-SDK teacher confirmation. Desktop and phone
captures were regenerated; the 375px credit capture and desktop/mobile desk
captures were visually inspected. Independent final review also passed 65/65
library/reader tests; combined library/reader/storage checks passed 76.

During the browser run the shared Rules implementation began adding Revision 6.2
retirement. The next emulator run exposed its new missing-parent get grant; the
practice test now checks actual production-document absence. Both complete
suites were rerun against the changed current Rules: **19/19 emulator tests and
31/31 browser tests passed**, with unchanged Rules SHA-256
`CC72FBFE9BC6659EC016C5E7A2FAB474CEE1E9ADC24BA3F1EEC03C280AC0DC13`
before/after the final browser run. These tests cover the requested Rev 6.1
scenarios. The new retirement lifecycle has a separate upstream blocker,
described under denials; their green result does not establish complete Rev 6.2
compatibility. All web emulator processes stopped and the transient config was
removed.

Both npm emulator commands use `scripts/emulator.mjs`, which waits for 8080,
8088 and 9099 to be free. It resolves the checked-in config reference to the
absolute **current `firebase/firestore.rules`**; the CLI rejects parent-relative
paths. Only a transient runtime config is created/removed; Rules are not copied.
Web ports: Firestore 8080, Auth 9099, hub 4400, logging 4500, websocket 9150; the
Rules tests use 8088/4408/4508/9158. The permissive rules file is removed.

Synthetic registries and controlled attack/numeric preconditions are seeded by
emulator Admin REST. Every client step/attack uses ordinary Auth. Browser native
model/voice fixtures remain synthetic, not live device proof. Checked versions:
Node 24.22.3, Firebase SDK 13.4.0, Firebase Tools 15.37.0, Playwright 1.65.1. Java 25
is selected only for the test process.

## Cross-client parity

`test/data/fixtures/rev61-first-commit.json` freezes an Android `Protocol.kt`
first-listener batch: template, member teacher and salted usage, with one
synthetic timestamp. Web composition equals all three paths and every field.
The member/account/behaviour/sender vectors independently match SPEC.

No Android JVM batch-printing test was found. This is a source-transcribed
fixture comparison, **not JVM-emitted parity evidence**. The owner should
compare Android output against the fixture. The per-reading tariff extension
means Android reader-snapshot parity is not claimed.

## Copy before and after

| Surface | Before | After |
|---|---|---|
| Practice selector | Existing three bank/debit choices. | Same choices plus `Kite Practice Bank · Money in`; local example `Kite Practice Bank credit 10 from Kora balance 100 end`. |
| Paste speech | `This did not come from the usual sender.` then private-message. | `This message was pasted. Its sender cannot be checked.` then private-message. Four non-English additions are marked `needs native check`; the visible paste caveat stays. |
| Salt-bearing write review | `Exact bytes`, without private-salt distinction. | `Shared fields` and `Your private contribution salt is hidden here and included in the byte count.` Count includes full application JSON, excluding transport overhead. |
| Unsalted legacy account | Generic refused-operation message. | `An administrator must migrate this account's private contribution salt. Nothing was written.` |

No section, component, image or animation was removed or redesigned.

## Denials and remaining dependencies

- Existing untrusted/unowned template probes, registry lists, nonzero offsets, raw public
  sender keys, half locks, salt replacement, foreign practice append and UID
  reset are intentional denials. Explicit creates, point gets and bounded
  cursors handle the supported flows without a Rules relaxation.
- `templateGet` also denies a revealed, no-longer-trusted template to a new
  nonmember. Existing members can inspect it, but a fresh account cannot use the
  server-read join/review flow to restore its support. If that recovery is
  required, the owner must resolve the Rules/client contract; the browser
  does not probe or retry around the denial.
- The Rules implementation added Revision 6.2 retirement while validation was running.
  It now denies a trust-dropping withdrawal without a new `retired/{hash}`
  companion. Both current Android and this Rev 6.1 web withdrawal use the earlier
  parent/teacher batch. The new Rules also cannot accept a second retirement
  after quorum is restored: the old marker must be absent but clients cannot
  update/delete it. Re-trust evidence is not yet defined. Finalize that upstream
  lifecycle before adding the companion and reader marker refresh to both
  adapters. Details and acceptance cases are in `ENGINE-REQUESTS.md`; this is an
  explicit new compatibility blocker, not a completed feature.
- Legacy usage salts/private paths/tags and practice owners need the specified
  administrative freeze/migration before cutover. The client does not infer
  ownership from session IDs, reset usage or perform automatic migration.
- Engine account/behaviour digest APIs still have the old recipe. Web adapter
  helpers use exported engine SHA-256/RS and SPEC 6.1 vectors, matching Android
  `Member.kt`. Shared API/vector work is in `ENGINE-REQUESTS.md`.
- C22 eligibility is implemented. Structured engine frame/binding diagnostics
  for a visible local overlap report and a compatible local-pairing workflow
  remain open in `ENGINE-REQUESTS.md`; they are **not claimed complete**. Actual
  browser intake remains paste-only.
- ER4 reviewed translations, a closed registry decision and public PCM clips
  remain upstream release gates. Local translations are provisional; no English
  substitution, cloud TTS or fabricated audio manifest was introduced. Existing
  P3/native-device/model/voice gates remain.

This report and `ENGINE-REQUESTS.md` retain the implementation record. No shared memory
file outside the authorized `web/` scope was changed.

---

# Earlier work: web fix 4, offline fonts

## Diagnosis before changes

The reported failure reproduced before product or test edits: three traced runs
of `reader.spec.ts`'s 360px offline test produced **1 pass and 2 failures**.
Both failures were `net::ERR_ABORTED` for
`andika-latin-ext-700-normal-Ch3SGZaH.woff2`, not missing-file or offline errors.
The trace places each cancellation at the immediate `page.reload()` following
`page.goto('/reader/input')`. `boot()` awaits cached setup asynchronously, so
Playwright's navigation load event can precede input mounting and its font loads.
Reloading at that point cancels a font request, which the strict `failedAssets`
listener correctly records. The following offline document loaded the same font
successfully. Waiting only for a controller does not wait for page mounting.

| Hypothesis | Verified result before edits |
|---|---|
| Hashed fonts missing from `scripts/sw.mjs`'s precache | Ruled out: all 20 built assets appear in `dist/sw.js`, including all 12 font files. |
| Installation/activation races | The test already awaited `navigator.serviceWorker.ready` and a controller, and the traces show successful font installation before offline navigation. Separately, the product incorrectly claimed “Ready offline” after knowledge storage alone. |
| `font-display: swap` leaves fonts uncached | Ruled out: all six used subset/weight combinations (WOFF and WOFF2) are eagerly fetched by `cache.addAll(PRECACHE)` during install. Lazy document font requests can still be cancelled by a navigation. |

`src/styles.css` imports Andika Latin and Latin Extended at 400/700, plus Noto
Sans Devanagari at 400/700; both packages are pinned to 5.3.0. The existing
`scripts/sw.mjs` enumerates every built asset, and `service-worker.js` waits for
the complete `cache.addAll` before `skipWaiting()`. Those install semantics
already include fonts that the current language has never rendered.

The product bug is in `src/main.ts`: registration was fire-and-forget, saving
only awaited the knowledge cache, and the saved reader heading appeared before
`document.fonts.ready` completed. There was no shell-cache check. The worker now
verifies its own full precache before the page claims offline readiness, and
the test awaits that product state and settled input fonts before each
immediate navigation/reload. The `failedAssets` listener and final assertion
are unchanged.

Trace timing (milliseconds on each trace's monotonic clock): repeat 1 started
the offline input navigation at 16396.937, called reload at 16415.912, and
cancelled the font request started at 16416.388. Repeat 2 used 18699.457,
18718.533 and 18722.458 respectively. Both subsequent offline loads returned
200 for that font. The original complete suite also passed once (26/26), which
does not establish stability.

Browser API references: [Service Worker readiness and Cache API](https://w3c.github.io/ServiceWorker/)
and [CSS Font Loading readiness](https://drafts.csswg.org/css-font-loading/#font-face-set-ready).

## Product and regression changes

- The existing install pipeline already precaches every built asset, including
  both formats of Andika Latin/Latin Extended 400/700 and Devanagari 400/700.
  It remains intact; no font or `font-display` change was needed.
- `service-worker.js` answers a readiness message only after checking every
  `PRECACHE` response in its own versioned `SHELL`. A font in an unrelated cache
  cannot satisfy it. The page includes its main JavaScript and stylesheet URLs,
  so a different worker build cannot give an unrelated manifest's approval.
- `src/main.ts` retains the registration promise, waits for
  `navigator.serviceWorker.ready` and page control, and requires that cache
  reply before showing the saved reader. The full operation has a 30-second
  deadline with timer/port/listener cleanup. A refusal or timeout preserves the
  setup input and existing retry button. Stored setups recheck on reload.
- “Ready offline” becomes visible only after `document.fonts.ready`. Saved
  automatic local replay remains independent of the offline claim, including
  browsers without service-worker support. No design, copy, fonts or motion
  were removed or redesigned.
- The original e2e case waits for that same product heading after its online
  reload, and waits for the input to mount and its fonts to finish before the
  offline reload. It still fails on **any** asset request failure. It also
  compares every emitted asset with the shell cache and decodes all 12 font
  files offline, including previously unused Devanagari and WOFF variants.
- The two added readiness regressions were observed failing before the fix.
  They cover delayed registration, timeout/retry with late completion, and a
  missing unused Devanagari font despite a copy in another cache. A further
  regression preserves automatic local speech without an unsupported offline
  claim. Eleven worker unit cases cover install completion/failure, full cache
  checking, each font subset/weight, a different page build and cache errors.

Only `web/` was changed. No commit, deployment or submission. Independent
read-only source review found no remaining concrete issue.

## Final verification

Five consecutive full `npm run test:e2e` invocations passed against the final
unchanged source and configuration. Each used a new PowerShell process with
profiles disabled and **zero inherited `VITE_*` variables**. `CI=1` prevents
server reuse, so every invocation built and started its own preview server.
Only the existing Playwright web-server configuration sets
`VITE_FIREBASE_MODE=emulator` for the build/preview subprocess. Playwright's
retry count remains zero; no assertion, timeout or retry configuration was
relaxed. Every run used `demo-marra-web` Auth/Firestore emulators.

| Run | UTC start → end (22 Nov 2026) | Passed | Failed | Flaky | Skipped | Playwright time | Raw log |
|---|---|---:|---:|---:|---:|---|---|
| 1 | 02:15:56 → 02:16:51 | 29 | 0 | 0 | 0 | 48.8 s | Run 1 (private evidence, not in the repository: `fix4-run-1.log`) |
| 2 | 02:17:27 → 02:18:23 | 29 | 0 | 0 | 0 | 49.7 s | Run 2 (private evidence, not in the repository: `fix4-run-2.log`) |
| 3 | 02:18:35 → 02:19:33 | 29 | 0 | 0 | 0 | 51.5 s | Run 3 (private evidence, not in the repository: `fix4-run-3.log`) |
| 4 | 02:19:52 → 02:20:50 | 29 | 0 | 0 | 0 | 51.2 s | Run 4 (private evidence, not in the repository: `fix4-run-4.log`) |
| 5 | 02:21:00 → 02:21:56 | 29 | 0 | 0 | 0 | 51.0 s | Run 5 (private evidence, not in the repository: `fix4-run-5.log`) |

The earlier 28-test candidate pass is excluded from these five final runs.
Final source/configuration SHA-256 fingerprints were unchanged through the
stability sequence. The final output contains **26 precache URLs, all 20 built
assets and all 12 fonts (6 WOFF2 + 6 WOFF)**. Every full run asserts that every
emitted asset is in the shell cache and loads every font file while offline.

| Additional check | Result |
|---|---|
| `npm test` | 308 passed, 23 files; includes 11 new worker cases |
| `npm run typecheck` | Passed |
| `python scripts/font-gate.py` | Andika 400/700: all 10 hooked-letter/currency glyphs and plain zero; Devanagari 400/700: Hindi/rupee coverage passed |
| UI captures | Existing Playwright phone/desktop matrix regenerated; Ready offline captures at 360px and 1280px visually checked |
| Cleanup | Temporary source copies removed; proof traces/logs retained; preview and emulator ports stopped |

Environment: Node 24.22.3, npm 11.19.1, Playwright 1.65.1, Fontsource 5.3.0 and
Temurin JDK 25.0.5.1. The shell initially selected Java 17, which Firebase Tools
rejected **before running any tests**. Each verified shell selected the already
installed JDK 25 at `<local path>/jdk-25.0.5.1+2` with `JAVA_HOME` and its
`bin` directory prepended to `PATH`; no system or project configuration was
changed for that prerequisite.

Changed source/report files: `src/main.ts`, `service-worker.js`,
`test/e2e/reader.spec.ts`, `test/offline.test.ts` and this report. The asset
generator, font imports, fonts, application copy and animation rules are
unchanged. Fix 4 is complete locally; nothing was committed or deployed.

## Earlier web work

# Web fix 2 and Counterfoil

Completed locally under `web/`. No commit, deployment or submission. All Firebase
execution used `demo-marra-web`. Engine, Firebase and specification files
were read-only. No real alert, API key or App Check debug token was introduced.

## Fix 2

- Vite injects emulator CSP connections and frames only with
  `VITE_FIREBASE_MODE=emulator`. Every other value selects production and
  requires all four Firebase/App Check settings at build time. The static HTML
  and Hosting production template use `__FIREBASE_AUTH_DOMAIN__`; neither
  permits localhost or demo hosts. Vite substitutes the configured auth domain
  into built HTML. Hosting's placeholder remains for the eventual deployment.
- Canaries inspect only outbound operation content: anchors, canonical and
  case-insensitive text fields, including nested values. Hashes, IDs, paths and
  metadata do not cause false refusals. Copied `10` in a hash passes; the same
  value in an anchor refuses before write approval.
- Public teaching checks every sample with `otpPolicy` before processing or
  calling Nano. All four OTP positions refuse with zero model calls.
- Optional earcons run outside the speech failure handler. Resume has a 200 ms
  timeout, and the entire cue wait is bounded to one second. Constructor errors,
  failed resume, stalled end callbacks and rejected or hung close calls leave
  speech and the slip intact. Existing tones, haptics and motion are unchanged.
- Both desk sender initials use `Array.from(name)[0]` for Unicode code points.

Regression tests were observed failing before the fixes. Independent final
code cross-reviews found no concrete issue. Final `dist/` is the local
production build using public placeholder settings, including auth domain
`marra-placeholder.firebaseapp.com`; it was not opened against production.
No commit or deploy was made. Owner re-check and any future release remain open.

## Verification

| Check | Result |
|---|---|
| `npm test` | 297 passed, 22 files |
| `npm run typecheck` | Passed |
| `npm run test:emulator` | 11 passed, 1 file; Auth/Firestore, SHAPE ONLY |
| `npm run test:e2e` | 26 passed, 0 skipped; complete run 53.9 seconds |
| `VITE_FIREBASE_MODE=emulator npm run build` | Passed |
| Production `npm run build` with placeholder config | Passed; built CSP has no localhost or demo hosts |
| Production `npm run build` without config | Correctly failed before building; names all four required settings |
| `python scripts/font-gate.py` (fix 1) | Andika 400/700 and Noto Sans Devanagari 400/700 passed; fonts unchanged in fix 2 |

The existing large Firebase chunk advisory remains in both successful builds.

Used Node 24.22.3, Firebase JS SDK 13.4.0, Playwright 1.65.1 and local JDK
25.0.5.1. The permissive emulator rules prove integration and shape, not
production authorization. The earlier fix 1 scoped security review found no
material defect and independently ran 160 data/teacher tests.

Existing tests remain covered. The two former share-intake browser cases were
replaced by a paste-only manifest/legacy-query regression because sharing was
explicitly removed. Labels, selectors, currency expectations and captures were
updated for the supplied copy and layout. New coverage includes every security
fix, ER1 commit/vote, read-along timing and cancellation, cues, local counters,
glyph geometry, no-gesture invitation and small-screen overlap. Browser native
model and voice fixtures are deterministic test boundaries, not live hardware.

## Security changes

- Removed `share_target` and the service-worker POST handoff. Intake is paste only.
- Every teacher commit receives its samples and copied values as transient
  canaries. Content occurrences, including quoted and escaped strings, refuse
  outbound records before write approval. Tests verify the actual commit boundary.
- Matching production CSP templates in `index.html` and `hosting-headers.json`
  permit exact Firebase Auth, Firestore and App Check hosts. Local emulator
  allowances exist only in explicitly opted-in builds; there is no wildcard,
  same-origin proxy allowance or AI host. Tests inspect built production and
  emulator HTML and reject generativelanguage, firebasevertexai and other AI allowances.
- Teacher paste selects an existing commitment before the first Nano call and
  uses ER1 `prepareConfirmation` with `existingHash`. Missing selection makes
  zero native calls. The real SDK/emulator browser test completes pasted
  confirmation, atomic second-account reveal and a separate blank-type vote.
- Availability and prompt share one deadline per attempt. Removed unused
  `Operation.mode`. Approval is outside `runTransaction`; retries do not reopen
  the dialog, and changed accounts or composed bytes refuse the write.
- The service worker leaves `/__/` paths to the network. Cached static policy
  navigation serves the policy rather than `index.html`.
- M4 is Android-listener-only. Browser paste has no authenticated sender or
  continuous listener coverage and makes no balance-comparison claim.

Protocol batches retain their existing atomic composition. Original alerts,
canaries, copied values, audit flags and balance checkpoints never enter shared
operations. Exact read/write reviews retain safe default focus and byte counts.

## Counterfoil

`DESIGN.md` replaces the old build tokens. The icon is the ink speaker disc.
Desk screens use task titles, two open numbered teaching paths, annotated values,
40px preparation counters, blank chips, visible SDK stamps, agreement rings and
exact-byte counterfoil disclosures. Keep private is the focused solid action;
Send is an outlined blue action naming the actual JSON byte count.

Library loads on entry, with sender names, template sentences, language samples
marked pending and shortened copyable hashes. Proof puts policy and measured
browser calls before raw records; unavailable evidence remains explicit. Helper
setup uses spoken language tiles and bank selections. QRs choose the largest
integer module scale, compare M/L, refuse below 3px and open full screen. Scan
has camera framing and link fallback. Preview tests the local voice and marks
no voice before saving. Save reaches Ready offline. Privacy has three rows and
a dated full policy.

The reader has a fixed strip, state band, sender seal, fitted grouped amount,
party and bottom Replay. Money uses `Intl.NumberFormat` with exact integer and
fraction handling, always LTR. Doubt changes the band and demotes the amount;
secret codes never enter the rendered message. Paste uses a neutral envelope
and caveat. Original text, last-online facts, sound preference, local read count
and missing-evidence notices remain in the proof sheet.

Read-along follows actual playback parts. Offline earcons and tapped haptics vary
by kind and respect reduced sound/motion. Replay preserves its exact 500ms pulse
and reduced-motion override. Its SVG box is 46% of the disc; a no-gesture arrival
gets one 700ms invitation ring. No motion was removed. New movement runs once.
All 117 state captures assert content separation from the band and playback area,
including the reproduced and corrected 320px pasted-slip overlap.

The 35 missing reader keys and new reader/setup/proof copy are translated into
Hausa, Swahili, Hindi and French. Every non-English string is marked `needs
native check`. Engine speech sentences are unchanged. Ready/repeat UI speech
uses explicitly local voices; reviewed engine phrase IDs and public audio for
those sentences remain an artifact follow-up.

## Font gate

Pinned `@fontsource/andika@5.3.0` and
`@fontsource/noto-sans-devanagari@5.3.0`; Atkinson was removed. Both Andika weights
contain all ten required hooked letters/capitals and currency signs. Both zero
outlines have two contours and no slash, also confirmed visually. Hindi and
rupee coverage passes at both weights. Arabic script uses the system face.
Noto Sans fallback was not needed. See `FONT-GATE.md` and its specimen capture.

## Captures and removals, 22 Nov 2026 (historical)

At this checkpoint there were **191 current PNGs**, plus **32 unchanged originals** in `screenshots/before/`.
Every main screen and required state has 360x640, 320x568 and 1280x900 viewport
captures. Full-page desk image heights vary with content. The matrix contains
117 reader previews: 13 states in English, Hausa and Hindi at all three widths.
Actual-route captures also show Ready offline, read-along, no voice, preview no
voice and the invitation. The three invitation frames pause its ring at 180ms.
An extra Playwright MCP capture checks the final build at 375x667 on a fresh local
origin: no horizontal scroll and a measured 0.460 speaker/disc ratio.

`screenshots/reader-states.json` originally recorded matrix provenance;
`screenshots/captures.json` indexed that checkpoint's images, dimensions and evidence. Both inventories were filtered during the 29 November screenshot cleanup described above.
Android balance and native-model previews are visibly identified. They do not
claim browser listener arithmetic, live Nano execution or production trust.

`REMOVALS.md` contains **24 individual before/after pairs**, approved by the owner on 22 November.
The seven removal groups are expanded by screen, followed by the
language-select replacement, helper Scan link, Currency row, relocated
original/sync details and font/icon replacement. Retained behavior is named.
No section, image or motion was silently removed.

The fresh visual review first returned `fix` for the no-template CSS collision,
undersized Replay glyph and absent invitation. All were corrected and recaptured.
The scoring pass returned **`disposition: ship`**, with no observed regressions;
that covers the scored fixes, not production release or owner removal approval.
The detector's only advisory was the specified 8px perforation notch, now
included in the documented radius scale.

## Engine requests and remaining evidence

ER1 is integrated. ER2 is implemented upstream; no listener state persistence
was invented on the web. `ENGINE-REQUESTS.md` adds **ER3: practice credit template**
and **ER4: pasted message, sender cannot be checked**. Both remain requests;
engine files were not edited. Practice remains debit-only. Credit images are
explicit renderer previews.

Native-speaker/P3 checks, cheap-device readability/QR scanning, real Nano, local
voice installation and production Rules/App Check acceptance remain separate
device, artifact and feature gates. Number-audio grammar remains unverified and disabled.
Public audio must already be cached; synthesized speech requires a voice the
browser reports as local.
