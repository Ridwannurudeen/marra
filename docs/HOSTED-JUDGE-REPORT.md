# Hosted judge report

Current status, 29 Nov 2026: the reader and inert companion from `7336731` are deployed. The live walk passed 9/9, including one successful reader-origin Enterprise exchange; the static audit gave 37 pass and one blocked provider-proof row. B2 ran and failed 0/25, with 0 leaks, so cloud explanation remains off. The signed judge APK and full P5 flow remain pending. Earlier checkpoints below record their status at the time.

The live walk was measured on the 29 Nov deployment; redeploying this public tree with its added anti-framing headers and a fresh walk is pending [PENDING: redeploy and re-walk from the public commit].

All three Hosting checkpoints are implemented and committed locally. At the time of these checkpoints, no site was deployed and no real Firebase project was contacted. Public reader and signed APK links were pending owner release checks.

## Checkpoint 1: generated Hosting targets

Commit `0290b72c8d29296e38900da492cc9485237b1f72` adds the reader and unknown targets, placeholder mappings, immutable upload preparation and its tests. The clean web suite increased from 1291 to 1311 passing tests.

Files: `firebase/firebase.json`, `firebase/.firebaserc`, `web/package.json`, `web/scripts/hosting.mjs`, `web/test/hosting.test.ts`.

The optimized builds produce the nginx policy first. Hosting preparation derives matching headers and explicit routes from that policy, validates the public inventory and pins immutable upload bytes in Firebase-local staging. Predeploy rechecks the selected inventory and policies. A rebuild creates another revision rather than changing a selected upload.

The companion Vite inventory stays outside its public root. Only its document and listed assets are served; reader routes and the worker return 404. The reader has canonical SPA rewrites and separate static handling, so a missing asset does not become cached HTML. Firebase reserved `/__/*` URLs remain platform behavior. Validation before reading applies to Hosting staging; the existing service-worker build step walks the build root earlier. Private captures and configuration must remain outside public roots.

## Checkpoint 2: automated judge walk

Commit `29d3ecc9c72b6f8865fe4c98199c67d353681402` adds the judge command, policy and transport checks, browser configuration and integration tests. The intervening extraction work raised the shared web baseline to 1337 tests. The checkpoint's complete clean web suite passed 1348 tests, including 11 focused judge tests.

Files: `web/package.json`, `web/playwright.judge.config.ts`, `web/scripts/hosting-judge.mjs`, `web/scripts/hosting-judge-policy.ts`, `web/test/hosting-judge.test.ts`, `web/test/judge/hosted.spec.ts`, `firebase/firebase.json`, `web/hosting-headers.json`, `web/index.html`, `web/test/data/security-config.test.ts`.

The necessary CSP source exception was reported before editing. The reader meta policy and tracked mirror gained only the two path-scoped Google reCAPTCHA connection entries. They support the provider requirements and the external-host check, and permit script-initiated connections to those paths from every reader route. Index and package changes rotate B2 bindings; the release gate and digest definition are unchanged. [Provider CSP guidance](https://docs.cloud.google.com/recaptcha/docs/faq)

Direct origin responses and exact policies are checked before a service worker can mask a broken route. Transport inspects one response at a time and stops redirects. Cross-origin exchanges require genuine preflight authorization where applicable and original response grants before browser exposure. Child requests use their actual initiator; initial embedding uses the parent policy. Admitted foreign frames, including reCAPTCHA, are governed by their own CSP; the monitor counts their CSP reports and blocks their writes other than reCAPTCHA Enterprise attestation and App Check exchange POSTs. Their resource hosts are not checked against the reader's connect list; opaque-origin rejection and protected request restrictions remain.

Negative fixtures closed missing route, redirect, synthesized CORS and iframe attribution defects. Denied preflights, redirected destinations and unauthorized frame requests sent no protected downstream request. Provided-URL mode passed against two local served fixtures; this is not production App Check evidence.

## Checkpoint 3: owner handoff

Commit `31a51427d2ca01f394707ccbb98a1517015f2a80` adds the quick start and owner deployment plan, and extends the companion guide with Firebase Hosting and nginx. Existing release prerequisites, quorum requirements and P5 cautions remain. PowerShell blocks parsed without execution, local Markdown targets exist, and independent documentation review cleared the instructions.

Files: `docs/JUDGE-RUN.md`, `docs/DEPLOY-PLAN-hosting.md`, `web/UNKNOWN-COMPANION.md`.

The owner commands create two sites, apply explicit targets, build reviewed public configuration and deploy Hosting only. The installed CLI supports disabling a site and has no hosting:rollback command. Check a disabled origin from a fresh profile: Clear local data retains the public offline reader. No production commands in the plan were executed.

## Independent local verification

The combined web runtime includes both the reviewed lever 2 source in `66bfb0c729e7120ce0e5c6aee7052c807a99f042` and the Hosting review corrections in `d9551b81b6dbf68c44a4e6773d4d32687ba87db0` and `14f39f9755e1de49c45a80fc2002c3e497bb15b4`. In a complete clean copy without local environment files, typechecking, both optimized emulator-configured Vite builds and postbuild preparation passed. All 1,385 web tests and 54 browser tests passed. The focused Firebase source-configuration test also passed, resolving the stale assertion about Hosting targets. These are demo builds, not production configuration or attestation evidence.

Canonical result: external `hosted-judge-root-final-combined.json`, completed 2026-11-28T16:27:15.473Z. All 9/9 steps passed and all 18 diagnostic counters were zero. Native local speech reported 4 starts, 4 completions and 0 errors, including the practice amount. These are observed voice events, not a human listening assessment.

Served service-worker SHA-256: `71c1a9ce647b7d73e5cfa43999498e292f13c421bb1139c7416d5e6b3bbfd2f9`. Companion HTML SHA-256: `cf66e555b5cbce3e7cd9a675c5a34b42cfe1358e347197ae7c05c16fe06ca7b9`. These supersede the earlier lever 1 run and identify the observed served bytes, not a signed release archive. Emulators exited successfully and released their ports.

Later web or shared-engine source changes require another combined build and judge run before publication. At this 28 Nov checkpoint, owner-origin Enterprise attestation, signed APK/device checks, B2 inference and P5 were separate and unverified. The 29 Nov live walk below resolves reader Enterprise attestation; B2 ran and failed 0/25 with 0 leaks. The signed judge APK and P5 remain pending.

Hardest review point: preserve redirect, CORS and frame-origin boundaries while keeping every diagnostic failure visible; never label a passing demo as production attestation.


## Review fixes: judge walk and hosting

This commit fixes B3, B4, I1, I2, I5, N1, N2 and N3 from the hosting audit, whose evidence is held privately by the owner, plus section (2). Each finding was confirmed in code first, and each fix started from a failing test. No site was deployed, and no real Firebase project was contacted during this checkpoint.

- **B3:** the request policy admits the intended attestation calls. POSTs under `/recaptcha/enterprise/` on `www.google.com` and `recaptcha.google.com`, and the App Check `exchangeRecaptchaEnterpriseToken` call, count as attestation. Every other write still counts as `writeAttempts`. Tests cover Firestore commit and Write channel, same-origin, PUT, `api2`, non-reCAPTCHA Google paths, look-alike hosts and the debug exchange. A live owner-origin attestation has not been run.
- **B4:** CORS credentials no longer default to true.
  - They follow the declared fetch or XHR mode. XHR is now instrumented for `withCredentials` and its script-set headers.
  - Otherwise they follow whether the request actually carried a cookie. A script-set `Authorization` header does not count as credentials.
  - An uncredentialed request accepts `Access-Control-Allow-Origin: *`.
- **I1:** App Check, reCAPTCHA and Firebase responses of 400 or above count as `appCheckErrors` or `firebaseErrors`. This includes a 403 exchange that lacks CORS grants.
- **I2:** each external host is checked against its own directive: script to `script-src`, frame to `frame-src`, connections to `connect-src`. Passive resources follow their document's own policy. `https://www.gstatic.com/recaptcha/` was removed from the reader `connect-src`; `https://www.google.com/recaptcha/` stays. Changing `index.html` rotates the B2 source binding.
- **I5:** the committed `firebase/firebase.json` keeps only each target, its ignore list, its predeploy hook and an unprepared `hosting-unprepared` root. Preparation regenerates the snapshot, headers and routes after each build. Check, predeploy and a provided-URL judge run refuse an unprepared target. The `firestore`, `remoteconfig` and `emulators` sections are unchanged.
- **N1:** `web/hosting-headers.json` is now generated by `scripts/hosting-headers.ts` from the `index.html` policy, and it now includes `Permissions-Policy`. A test fails if it drifts.
- **N2:** the companion CSP is compared with the generated configuration instead of an inert literal.
- **N3:** service worker console messages are counted.

Files: `web/scripts/hosting-judge-policy.ts`, `web/scripts/hosting-judge.mjs`, `web/scripts/hosting.mjs`, `web/scripts/hosting-headers.ts`, `web/test/hosting-judge.test.ts`, `web/test/hosting.test.ts`, `web/test/judge/hosted.spec.ts`, `web/index.html`, `web/hosting-headers.json`, `firebase/firebase.json`, `web/UNKNOWN-COMPANION.md`, `docs/HOSTED-JUDGE-REPORT.md`.

### Initial component checks, superseded by combined verification above

- **Typecheck:** passed.
- **Web suite (`web/`):** 1361 passed and 24 failed.
  - The 24 failures are the known local-configuration failures: 10 in `test/data/firebase-dev.test.ts` and 14 in `test/data/security-config.test.ts`.
- **Clean copy of this commit, without local environment files:**
  - **Typecheck:** passed.
  - **Web suite:** 1236 passed and 15 failed.
    - 14 failures come from the copy itself: it lacks `android/`, private benchmark inputs held by the owner and the `engine/ts` dependencies.
    - 1 failure was expected: `security-config.test.ts` still listed `https://www.gstatic.com/recaptcha/` in its `endpoints` connect list (line 8). That separate source test was corrected in the combined verification above.
- **Browser suite (clean copy):** 54 passed. In `web/` the e2e build stops on the local App Check debug configuration, which is the same environment cause as the 24 failures.
- **Builds:** `build:unknown` passed in `web/` and in the clean copy. An emulator reader build passed in the clean copy.
- **`hosting.mjs check reader` and `check unknown`:** passed. The generated nginx and Firebase headers are byte-identical.
- **Local judge (`npm run test:judge`, `demo-marra-web`):** passed.
  - 9/9 steps passed and all 18 counters were zero.
  - Speech: 4 starts, 4 ends and 0 errors, including the practice amount.
  - The served service-worker SHA-256 is `c278afca0e8a8c769e4278ecbecf35900f86b2d03309fb09260399f0b11586d2`.

### Open items

- Resolved by `14f39f9755e1de49c45a80fc2002c3e497bb15b4`: the Firebase source test now validates the two unprepared Hosting targets, and the security source test matches the narrowed connection policy. The root's focused source check and complete clean web suite passed.
- At this checkpoint, live Enterprise attestation, real challenge-frame traffic and the exact Enterprise POST endpoints needed verification against the deployed origins. Resolved for the reader on 29 Nov 2026 by the live walk below; the companion remains inert and its active challenge path is untested.


## Positive Enterprise exchange proof

The release audit keeps `web.enterprise-provider` blocked because a static scan cannot prove an asynchronous token exchange. The hosted walk now proves the exchange positively. Before this change it counted only App Check failures, so a walk with zero exchanges still passed. This checkpoint added that check; its hash was reported with the verification result, because a commit cannot contain its own hash. No site was deployed and no real Firebase project was contacted during this checkpoint.

Files: `web/scripts/hosting-judge-policy.ts`, `web/test/judge/hosted.spec.ts`, `web/test/hosting-judge.test.ts`, `web/playwright.judge.config.ts`, `docs/HOSTED-JUDGE-REPORT.md`.

- **Counter:** the report has a new `appCheck.enterpriseExchanges` field. Like `speech`, it sits outside `counts`, so the zero-diagnostics check in the `network` step is unaffected.
  - It counts a 2xx response to a POST to `content-firebaseappcheck.googleapis.com` at `/v1` or `/v1beta` `…/projects/*/apps/*:exchangeRecaptchaEnterpriseToken`.
  - The frame-derived initiator must be the reader origin. The companion and Google challenge frames do not count.
  - It counts only when the response was actually delivered to the page. A 2xx response without genuine CORS grants is aborted and does not count.
  - It never counts 1xx, 304, 4xx or 5xx responses, `exchangeDebugToken`, `exchangeRecaptchaV3Token`, GET requests, path suffixes, plain HTTP or look-alike hosts.
  - The admission rule in `requestDecision` and the counter share one origin constant and one path pattern, so the two cannot drift apart.
- **Provided-URL mode:** the `desk` step polls for up to 30 s until at least one exchange is seen. With none, the walk fails with `Judge step failed: desk: No successful App Check Enterprise token exchange from the reader within 30 s`. Only that fixed message is added to a step failure; other inner errors stay hidden, because they can quote URLs that carry the API key.
  - A signed-out `/teacher` load calls `initializeAppCheck` with `isTokenAutoRefreshEnabled: true`. The installed SDK then adds an internal token listener, which fetches a token straight away, so no app change was needed.
- **Local mode:** the `demo-` emulator build has no App Check provider. The walk passes with the counter at 0, and the counter is still reported.
- **Build binding:** the `hosting` step already records the served reader `/sw.js` SHA-256 as `buildSha256` in both modes. That value is reused, with no new code. A provided-URL report can therefore be matched to the audited reader dist.
- **Timeout:** the judge test timeout went from 120 s to 180 s. The 55 s speech poll and the 30 s exchange poll now fit inside it, so the exchange message is not replaced by a generic test timeout.

### Gates

These were run from `web/`, with JDK 21 for the emulators.

- **Red tests first:** 3 of the 4 new focused tests failed before the policy change. The fourth, the CORS-abort guard, passed on the existing behaviour. After the change all 20 tests in `test/hosting-judge.test.ts` passed.
- **`npm run typecheck`:** passed.
- **`npx vitest run`:** 1365 passed and 24 failed. The failures are the 24 known local-configuration failures: 10 in `test/data/firebase-dev.test.ts` and 14 in `test/data/security-config.test.ts`.
- **`npm run test:judge` (local, `demo-marra-web`):** passed.
  - 9/9 steps passed and all 18 counters were zero.
  - `enterpriseExchanges` was 0. Speech recorded 4 starts, 4 ends and 0 errors, including the practice amount.
  - Served service-worker SHA-256: `eb7d02a4a3e7be358c7b21bb0803b5c7e225d8b804b7faea09ea48376599d7a3`.
- **Provided-mode negative, end to end:** for one run only, `MARRA_JUDGE_MODE` in `hosting-judge.mjs` was set to `provided` against the emulator pair, then reverted. Git shows no diff in that file.
  - The walk failed at `desk` with the message above.
  - `cold-start` through `offline-reload` passed, and the later steps were not run.
  - The counter was 0, and `buildSha256` was recorded.
- **`node scripts/hosting.mjs check reader` and `check unknown`:** both passed. They ran in a clean `git archive` copy after emulator builds, because `prepare` rewrites `firebase/firebase.json`.

### Still open

- At this checkpoint the live proof was unverified. Resolved on 29 Nov 2026 by the provided-URL walk against the deployed origins below.
- reCAPTCHA Enterprise may score a headless Chrome walk low and reject it. In that case the exchange returns an error, counted as `appCheckErrors`, and the `desk` step fails. A failed walk then means either a broken exchange or a rejected headless client. Read `counts.appCheckErrors` before concluding which.
- By design, the static audit row `web.enterprise-provider` stays `blocked`. The positive proof comes from a passing provided-URL walk report whose `buildSha256` matches the audited reader dist.

## First live hosted walk: 29 Nov 2026

Firebase Hosting deployed the inert release pair built from source commit `7336731` on 29 Nov 2026: [reader](https://marra-aad9c.web.app) and [companion](https://marra-aad9c-explain.web.app). Cloud fallback is disabled: the B2 receipt is absent. Served bytes match the audited `web/dist` and `web/dist-unknown`. The build manifest is not staged (404).

The first walk on this deployment passed 8/9 steps. The network step failed with `outsideConnectHosts` 1, `corsFailures` 4 and `pageErrors` 1. All three were monitor false positives from the reCAPTCHA Enterprise flow:

- A worker `importScripts` of a `www.gstatic.com` reCAPTCHA script inside Google's iframe was checked against the reader's connect list.
- Four no-cors POSTs to `www.google.com/recaptcha/enterprise/clr` were forced through CORS preflight.
- A page error followed from the blocked import.

No app or hosting-policy change was needed. The monitor was corrected and went through three independent review rounds. Hardening includes single-use per-frame declarations, a no-cors exemption only for genuine no-cors request shapes, upstream ACAO/ACAC preserved so no grants are synthesised, header normalisation after decoding, and zstd support.

- **Final walk:** started `2026-11-29T11:34:06.703Z`, completed `2026-11-29T11:35:08.959Z`, result `pass`. All 9/9 steps passed and all 18 counters were zero.
- **Native local speech:** 4 starts, 4 ends and 0 errors; practice amount completed.
- **Enterprise exchange:** `enterpriseExchanges` 1 (2xx).
- **Build binding:** `buildSha256` is `b282286855fa0ac1f898b09f8acf9b1c34f0a0ac9b18305f2f0bb90dfb158702`, the served reader `/sw.js`, equal to the audited dist's `sw.js`.
- **Companion binding:** `companionHtmlSha256` is `cf66e555b5cbce3e7cd9a675c5a34b42cfe1358e347197ae7c05c16fe06ca7b9`.
- **Private report:** held privately; SHA-256 `b7718092abb59a1fcc20be2de6070346affef38c2c9d701a8690acf3bd00552d`.
- **Audit:** the static release audit of the same dists gave 37 pass, plus `web.enterprise-provider` blocked by design. This walk is its positive proof.
