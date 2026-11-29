# Unknown-alert companion

The reader and the companion have separate builds, static roots and origins. The B2 capture on 29 Nov 2026 failed its accuracy gate (0/25 correct kinds), with 0 leaked name tokens and 0 leaked number tokens. The cloud lane stays off and the reader offers its local marker preview. The companion ships as one inert HTML document. It accepts no frame ancestors or network connections.

## Local builds

Use Node 24.12 or later. From the repository root, install engine test tools with
`npm.cmd --prefix engine/ts ci --ignore-scripts --no-audit --no-fund`.
From `web/`, run `npm.cmd ci --ignore-scripts --no-audit --no-fund`, set
`$env:VITE_FIREBASE_MODE = 'emulator'` in PowerShell, then run
`npm.cmd run build` and `npm.cmd run build:unknown`. These builds need no private
Firebase configuration. Run `npm.cmd run preview` and open
`http://127.0.0.1:4173` for the reader's fictional offline practice alert.
Account and library operations require local Auth and Firestore emulators;
`npm.cmd run test:e2e` starts those services for the automated flows, with JDK 21
on `PATH` and Playwright Chromium installed. See the
[fresh-clone commands](../README.md#run-the-web-app-locally).

On POSIX use `npm` and `export VITE_FIREBASE_MODE=emulator`. Production builds
require the owner's selected Firebase web registration and Enterprise site key.
The reader is written to `dist/`; the inert companion is written to
`dist-unknown/`. Companion release configuration is read only from process
variables. Each build writes a sibling nginx include, `dist.nginx.conf` or
`dist-unknown.nginx.conf`. The reader service worker precaches only its own root.

## Evidence required for release

The original B2 corpus is held privately by the owner, with SHA-256 `80bf6f675a3092ffe2a3418cda15edde930c5489b669c954a792f490abbe8371`. The build-only casebook in `scripts/unknown-b2-cases.json` holds each case ID, expected kind and SHA-256 of the UTF-8 category-marker prompt. It contains no alerts, names or results. Preparing a live capture needs the private corpus and cannot run from a public clone alone.

Use the actual selected project, reader registration and Enterprise site key in the normal production reader variables. An active release requires explicit `VITE_FIREBASE_MODE=production`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_API_KEY` and `VITE_APP_CHECK_SITE_KEY`. Supply the dedicated origin's public registration through `MARRA_UNKNOWN_APP_ID`, `MARRA_UNKNOWN_API_KEY` and `MARRA_UNKNOWN_APP_CHECK_SITE_KEY`. The two registered web apps must belong to the same selected Firebase project. Pass the exact, distinct HTTPS origins through `MARRA_UNKNOWN_PARENT_ORIGIN` and `MARRA_UNKNOWN_COMPANION_ORIGIN`, with no trailing slash, credentials, query or fragment.

With those values in the process environment, this command prints only the evidence bindings for the proposed build.

```sh
node --input-type=module -e "import { unknownReleaseInputs } from './scripts/unknown-release.ts'; console.log(JSON.stringify(unknownReleaseInputs(process.env).bindings, null, 2))"
```

Record all 25 official cases using genuine Firebase AI Logic responses on its cloud branch. Capture the actual outbound marker bytes, the returned kind and the SDK's observed source. Run the planted-name and planted-number checks over the outbound bytes. The reviewer must compare the evidence with the original capture, including its SHA-256, the case IDs and the observed sources. A digest identifies bytes. Determining that a model actually ran requires this independent review.

The fixed, build-only receipt path is `web/release/unknown-b2.json`. Its fields are closed.

| Field | Required value |
| --- | --- |
| `version`, `evidenceClass` | `MARRA-B2-1`, `live-firebase-ai-logic` |
| `sourceSha256`, `configSha256`, `corpusSha256`, `model`, `sdkVersion`, `requestedMode` | Exact values from the binding command for this reviewed run |
| `captureSha256` | Lowercase SHA-256 of the independently reviewed capture |
| `canaries` | Positive integer `nameCases` and `numberCases`, with `leakedNameTokens` and `leakedNumberTokens` both zero |
| `cases` | One record for each frozen case ID. Each has `caseId`, `shapeSha256`, `kind`, `inferenceSource` and `leakedNameTokens` |

Each row must match the frozen marker digest, record `in_cloud` and have zero leaked name tokens. The build calculates the score against frozen labels and requires at least 20 correct. The independent reviewer supplies `MARRA_UNKNOWN_B2_SHA256` as the lowercase SHA-256 of the exact approved receipt bytes. An absent digest produces the blocked build. A supplied digest with incomplete, stale or failing evidence stops the build. Keep private captures outside both public roots. Only the public target configuration reaches the companion. The reader gets only the two origins through its build.

## Private B2 capture

From `web/`, set the production registration, Enterprise site keys and exact HTTPS origin variables listed above. Preparation also requires the original corpus held privately by the owner in the layout expected by `scripts/capture-unknown-b2.ts`; it is unavailable from a public clone alone. Choose a new directory under an existing private directory outside the repository and every served root. Run preparation locally with the installed engine and web dependencies.

```sh
node --import ../engine/ts/node_modules/tsx/dist/loader.mjs scripts/capture-unknown-b2.ts prepare "<private-directory>"
```

Preparation reproduces all 25 marker hashes with the canonical engine. It writes `parent/`, `companion/`, their sibling nginx includes and `preparation.json`. The manifest binds the source, registration configuration, model, SDK, corpus, capture scripts, and the decoded byte length and SHA-256 of each static asset. The private parent accepts only a frozen case index. Opening it loads the two documents and waits. Raw alerts, planted canaries and expected answers stay on the operator’s machine.

For an authorized run, serve only `parent/` and `companion/` from access-restricted virtual hosts at the two bound origins, with the corresponding nginx includes. Chrome and Node must trust the HTTPS certificates. Keep `preparation.json` and the containing directory outside both virtual hosts. Configure the real Enterprise provider for the companion origin. Use installed Chrome without a ready on-device model and keep the window visible for any interactive challenge. The following command permits real Enterprise and model requests for up to 25 fixed cases.

```sh
node --import ../engine/ts/node_modules/tsx/dist/loader.mjs scripts/capture-unknown-b2.ts record "<private-directory>" --i-understand-this-is-live
```

The recorder rebuilds and compares the private assets, checks their hosted bytes and security policies, and opens a fresh Chrome context for each attempted case. Chrome measures decoded bytes as static responses arrive, including compressed transfers. The recorder also checks the owning frame’s native resource size before reading each body for its digest. An oversized asset closes the context.

Browser events identify the Firebase AI Logic POST and the Enterprise exchange. Each measured POST must match the pinned SDK’s complete request envelope and the exact marker bytes. The collector checks the variable input for the case’s planted name and number tokens. It records only validated decisions, the source returned through the companion channel, byte counts, digests, timestamps and fixed outcomes. Model bodies over 128 KiB are rejected. Headers, URL queries, raw provider errors and challenge bodies are excluded.

`capture-unreviewed.json` checkpoints each attempt and keeps every frozen case ID. An interrupted row stays marked `started`. Untouched rows stay `not-attempted`. Privacy, transport and provider setup failures stop the run. The tool preserves observed refusals, errors and incorrect answers, never retries a case and refuses to overwrite an earlier run. On normal termination it writes `capture-unreviewed.sha256`. A nonzero exit indicates an incomplete run, fewer than 20 correct cloud responses or a setup failure. Equal marker strings can carry different labels in the frozen corpus. A deterministic classifier can score at most 21/25.

An independent reviewer checks all 25 original observations, the response and request digests, canary counts, source, bindings and score before creating the release receipt described above. The synthetic benchmark tests cloud classification. The spoken-consent interaction has its own device and hosted acceptance checks.

## Hosting handoff

### Firebase Hosting (Recommended)

Use the reader and companion targets in `firebase/firebase.json` for the judged project. The [deployment plan](../docs/DEPLOY-PLAN-hosting.md) covers site creation, target mapping, owner approval, production builds, Hosting-only deployment and disabling a bad release. `.firebaserc` contains placeholders; it does not select a production site for you.

`npm run build` and `npm run build:unknown` run `scripts/hosting.mjs` after their normal builds. It reads the same generated nginx policy, derives the Hosting headers and routes, and stages a reviewed public inventory in separate content-addressed directories under `firebase/.firebase/judge-hosting/`. The committed `firebase.json` keeps only each target's name, ignore list and predeploy hook, with the unprepared `hosting-unprepared` root. Preparation fills in the selected snapshot, headers and routes after each build, so never commit a prepared copy: it names gitignored local staging and that build's asset hashes. Check, predeploy and a provided-URL judge run refuse an unprepared target. Predeploy verifies the selected revision, inventory and headers; rebuilding creates a new revision rather than changing a pinned upload. The private Vite companion inventory stays beside the served root. Do not upload the whole repository, a capture directory, an inventory sidecar or a mutable build directory.

The reader has explicit SPA routes and separate static asset rules. Missing assets return 404. The companion serves its root and its own listed assets, with reader routes and `/sw.js` returning 404. Firebase's reserved `/__/*` endpoints belong to the Hosting platform, independently of these application rules. See [Firebase reserved URLs](https://firebase.google.com/docs/hosting/reserved-urls).

The reader's meta policy, generated nginx include and Hosting response headers must agree. `hosting-headers.json` is a generated production template of the same reader headers: after editing the `index.html` policy, run `node scripts/hosting-headers.ts`; a test fails while it differs. The reader's only Google reCAPTCHA connection entry is the path-scoped `https://www.google.com/recaptcha/`, which the provider's connection requirements need; it also permits script-initiated connections to that path from every reader route. Provider scripts from `https://www.gstatic.com/recaptcha/` are governed by `script-src` only. These entries do not prove successful attestation on the selected origins. Source or package changes require fresh B2 bindings and an independently reviewed capture before releasing cloud fallback.

Run `npm run test:judge` locally, then against the two deployed origins using the same code. It checks direct route responses before the service worker, production header equality, native local practice speech, offline reload, marker preview and local erasure. Redirects stop before a second hop; cross-origin provider responses must pass actual preflight and response checks. CORS credentials follow the declared fetch or XHR mode, otherwise the cookies a request actually carries. Each external host is checked against its own directive: scripts against `script-src`, frames against `frame-src` and connections against `connect-src`. Only the App Check Enterprise exchange and POSTs under `/recaptcha/enterprise/` on Google's two reCAPTCHA hosts pass as attestation; every other write fails. Unexpected hosts, App Check, reCAPTCHA or Firebase responses of 400 or above, other provider failures or unsupported traffic fail the walk. Local native speech completion events do not replace a human listening check. The reader origin's Enterprise exchange was observed in the 29 Nov live walk; the companion is inert, so its active challenge path remains untested.

### nginx

Serve the two builds from separate nginx HTTPS server blocks. Set the reader server's root to the complete `dist/` directory and include `dist.nginx.conf` at server scope. Set the companion server's root to the complete `dist-unknown/` directory and include `dist-unknown.nginx.conf` at server scope. These are generated includes for the effective CSP and Permissions Policy. The companion include serves only the root document and its existing assets, returning 404 for reader routes and `/sw.js`. Use the matching pair from the same approved build inputs and keep each virtual host's file and cookie scope isolated.

The companion needs its actual HTTP `frame-ancestors` response header. Its only delegated model capability is `language-model`. Its outgoing connections are limited to Firebase App Check, Enterprise challenge traffic and the Firebase AI Logic proxy. The reader's connection list stays unchanged when a companion origin is added to its frame policy. Configure Enterprise App Check for the companion origin and verify the live challenge and model source before accepting hosted P5 evidence. [Enterprise challenge CSP](https://docs.cloud.google.com/recaptcha/docs/faq) · [Chrome iframe model delegation](https://developer.chrome.com/docs/ai/prompt-api#permission_policy_iframes_and_web_workers)
