# Rules 6.2 web client verification

23 November 2026. Changes and generated evidence stay in `web/`. No commit,
deployment, production Firebase request, Rules edit or migration was performed.
Only `demo-marra-web` Auth and Firestore emulators ran.

The implementation follows the Reader retirement and Retirement writes and
re-trust rows, DEPLOY GATE item 1, and the template reader handoff in
`../docs/RULES-REV6-ENGINE-REQUESTS.md`.

## Final checks

| Check | Result |
| --- | --- |
| `npm test` | **646 passed**, 29 files, zero failures |
| `npm run test:emulator` | **24 passed**, 2 files, including 5 new retirement lifecycle tests |
| `npm run test:e2e` | **34 passed**, including 3 new retirement browser tests |
| `npm run typecheck` | Passed |
| Emulator-mode bundle and service worker | Passed through the Playwright web-server build |
| Missing production configuration | Rejected as expected by the unchanged build guard |
| `git diff --check -- web` | Passed |
| Independent final review | Both findings resolved; no remaining actionable findings |

**704 tests passed in the final complete suites; zero failures or skips.**
The existing unit security/configuration tests still exercise production CSP,
required settings, unsafe auth domains and explicit emulator opt-in. Neither
`vite.config.ts` nor the Firebase initialization/browser configuration changed.

The emulator runner loaded the actual current `../firebase/firestore.rules`:

```text
SHA-256 fa8728d2fd5ecf51d77d7f85c7639aa239dc11ea361f9f7004442232d5753962
```

Verified tools: Node 24.22.3, Firebase SDK 13.4.0, Firebase Tools 15.37.0,
Vitest 5.1.1, Playwright 1.65.1 and Temurin JDK 21.0.13.1+2. The initial shell
selected Java 17 and the runner refused before emulator startup. Successful
runs used the already-installed JDK 21 through process-local `JAVA_HOME`/`PATH`.

Run the npm commands from `web/`. The existing runner checks and waits for all
of 8080, 8088 and 9099 before every emulator run and never kills another process.
All three ports, plus 4173/9150/4400/4500, were free after the final run. The
temporary runtime emulator configuration and security-build directories were
removed by their existing runners.

## Contract items and tests

| Item | Implementation and verification |
| --- | --- |
| Withdrawal probe | [Writer unit tests](test/data/retirement.test.ts), `server-probed withdrawal compatibility`: permission-denied alone selects legacy two writes; server absence selects the exact four writes; existing client/Admin markers refuse writes; unavailable/unauthenticated errors propagate. Retaining-trust, already-untrusted and unrevealed withdrawals remain two writes without a marker probe. |
| Exact retirement batch | Writer unit test `atomically sends the exact four uncharged writes on server-confirmed absence`; [emulator lifecycle](test/emulator/retirement.test.ts), `retires through four atomic uncharged writes with matching marker, tombstone and private request clocks`. Parent, own tombstone, value-free marker and private request are atomic; marker/tombstone/request clocks match. No usage/salt charge or private request read is needed. |
| One withdrawal per batch | Writer unit group `one withdrawal of any kind per batch`: rejects two template withdrawals, template plus sender withdrawal, two sender withdrawals and any withdrawal plus a join. Accepts a single withdrawal with its companion writes. The guard runs before outbound write review and again before transaction writes. |
| Paid salted re-trust | Writer unit group `marker-aware paid joins`: exact four-write 1-to-2 false-to-true join, marker deletion, immutable salt reuse, normal absent/legacy branches, Admin detection before writes, malformed `admin:false` refusal and changes after review. Emulator test `pays a salted quorum re-trust join that deletes the marker and restores the reader only after ordinary voting checks` verifies the actual Rules path. |
| Independent reader evidence | [Library unit tests](test/data/library.test.ts), `checks every independent marker outcome with a %s parent`: 20 combinations of ready/missing/denied/unavailable parents and absent/client/Admin/denied/unavailable markers. Existing marker or confirmed missing parent quarantines; transport denials/unavailability remain unchecked. Marker evidence survives parent, registry and query failures. Dedicated writer tests prove marker reads never fall back to cached absence. |
| Restoration and offline state | [Sync tests](test/sync.test.ts) and [storage tests](test/storage.test.ts) verify immediate retirement/purge quarantine, retained quarantine while marker checks fail, full-sync retry of quarantined hashes, restoration after complete checks, persistence before later failures and retained last-sync time offline. A 101-row discovery failure preserves confirmed retirement/purge evidence before rethrowing the original inventory error. Denied/unavailable/unverified controls retain trust. |
| Retired/Admin UI and all languages | [Desk](test/desk.test.ts), [main](test/main.test.ts), [locales](test/locales.test.ts) and [contribution](test/teacher/contribution.test.ts) tests verify typed-error localization, visible retired health notices, no fabricated contributor count and successful Rules receipts. `templateRetired`, `adminRetired` and `startRetiredQuorum` are required in en/ha/sw/hi/fr. Existing native-review comments remain. |

Regression tests were run failing before their implementation, including the
writer probe/shape branches, reader missing-parent evidence, durable last-sync,
the unreadable-parent join path, explicit zero-support recovery and inventory
overflow evidence retention.

## Real Rules and browser lifecycle

[The five new emulator tests](test/emulator/retirement.test.ts) build a natural
two-teacher template, typing lock, confirmed reading and public sender quorum
through the actual SDK and current Rules. They then prove:

1. Retirement writes all four documents with common server time and unchanged
   usage; client reads of the private retirement request deny.
2. An anonymous reader's parent get denies while the independently fetched
   marker quarantines the known hash.
3. A fresh paid/salted member completes 1-to-2 quorum and deletes the marker.
   The reader remains unavailable until fresh typing and sender ballots restore
   their ordinary support requirements, then the template and binding return.
4. Separate withdrawals can reduce a retired template to zero support without
   changing its marker. A default quorum join denies once without charge or
   document mutation. An explicitly reviewed first-support join adds 0-to-1 and
   keeps the marker; another fresh member completes quorum and both members'
   ballots restore the reader.
5. An Admin marker seeded through the emulator owner bypass blocks a fresh join,
   preserving the parent, marker, missing teacher and unused contribution budget.

[The three new browser tests](test/e2e/retirement.spec.ts) verify the actual QR
refresh, durable quarantine, offline last-sync/revocation copy, complete reader
restoration, the visible Admin warning before preparation/writes, and the
separately reviewed zero-support action. The existing teacher confirmation test
also passes with the new marker-aware lookup disclosure.

Fresh nonteachers cannot read an existing revealed/untrusted parent under these
Rules. Marker-gated joins therefore update only the intended count/trust fields;
the Rules enforce the exact transition. Unknown parent content/counts are never
invented. The explicit first-support action is separate from quorum completion;
a denied commitment is never automatically retried as another batch shape.

Emulator snapshots remain `emulator-shape-only` / unverified. Native model and
voice responses in browser tests are synthetic fixtures, not device evidence.

## Rendered evidence

Phone and desktop screenshots were generated at 375px and 1280px with no
horizontal overflow. The existing full browser suite also covers 320px/360px,
all reader states, the shipped fonts and reduced motion. No CSS, animation,
section or existing page text was removed or redesigned.

- [Retired reader, phone](screenshots/rev62-reader-retired-375.png) and
  [desktop](screenshots/rev62-reader-retired-1280.png).
- [Admin warning, phone](screenshots/rev62-admin-retired-warning-375.png) and
  [desktop](screenshots/rev62-admin-retired-warning-1280.png).
- [Explicit quorum-start action, phone](screenshots/rev62-start-retired-quorum-375.png)
  and [desktop](screenshots/rev62-start-retired-quorum-1280.png).
- [First support saved, phone](screenshots/rev62-first-retired-support-375.png) and
  [desktop](screenshots/rev62-first-retired-support-1280.png).
- [Restored reader, phone](screenshots/rev62-reader-restored-375.png).

The client implementation and local checks are complete. Production rollout,
the ordered Rules cutover and Admin migration remain outside this web-only task.
