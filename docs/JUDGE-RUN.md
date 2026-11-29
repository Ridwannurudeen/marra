# Judge run

Status: the hosted reader https://marra-aad9c.web.app passed a live provided-URL walk 9/9 on 29 Nov 2026 ([report](HOSTED-JUDGE-REPORT.md#first-live-hosted-walk-29-nov-2026)). The release-signed judge APK is still pending. Local emulator and synthetic browser results do not pass P5.

The live walk was measured on the 29 Nov deployment; redeploying this public tree with its added anti-framing headers and a fresh walk is pending [PENDING: redeploy and re-walk from the public commit].

## Judge quick start

Reader: https://marra-aad9c.web.app. Android APK: `[PENDING: signed APK link and SHA-256]`.

Try these three things in under two minutes:

1. Open the reader and choose **Try a practice alert**. If it is silent, press the speaker button, **Hear it**. Hear the fictional amount, turn off the network, reload, then reconnect. Practice uses an installed local voice and makes no model calls.
2. Open `/reader/input`, paste `Vezqari transfer NGN 5300 to Qelvorie ref 81374 balance NGN 24000`, choose **Open reading**, then **Review explanation**. This is invented text. Inspect the local marker preview. Cloud explanation stays off: the 29 Nov B2 capture failed its accuracy gate (0/25 correct, 0 leaks).
3. On a Chrome build and device that support the built-in model, enable **Gemma 4 for Built-in AI** in `chrome://flags`, restart Chrome and open `/teacher`. Download the model if prompted. Under **Read one**, paste `Kopa Bank debit NGN 8400 to Qelvorie balance NGN 24000 end`, choose **Analyze**, and inspect the observed inference source and outbound byte ledger. Private field copy needs no sign-in; sharing a template requires Google sign-in. Then open `/privacy#clear-local-data`, choose **Clear local data** and confirm. The automated walk stays signed out and makes no model request.

Ordinary Chrome without Nano can run the reader, local preview and practice with a working local voice. Teaching requires Nano-capable Chrome with its on-device model ready. A phone without Nano remains a reader; it does not become a cloud teacher. Use canonical routes such as `/teacher`, without a trailing slash.

The [Hosting deployment plan](DEPLOY-PLAN-hosting.md) gives the owner commands. From `web/`, `npm run test:judge` builds a private demo copy and runs Hosting, Auth and Firestore emulators. Set `JUDGE_REPORT` to a new JSON path outside the repository. Installed Chrome, JDK 21 and the pinned cached Firestore emulator are required. With both `JUDGE_BASE_URL` and `JUDGE_COMPANION_URL` set to the reviewed HTTPS origins, the same command checks their served headers and runs a fresh, signed-out browser walk. It makes no sign-in, application write or model request. Required provider attestation is checked separately from application writes.

A passing emulator walk establishes the local judge flow. The 29 Nov hosted walk separately proved the reader's Enterprise exchange. The signed APK, production device checks and full P5 flow still need their own evidence.

## Maintainer release record and remaining checks

1. The judged project is `marra-aad9c`. The reader and inert companion were deployed on 29 Nov 2026. The earlier 25 Nov app inventory is historical and does not establish the current registration inventory. Verify the actual Android package and owner-controlled signing certificate before production tests; do not reuse development or synthetic registration values.
2. Follow [Android signing and device gates](../android/DEVICE-GATES.md) for the release APK and [the companion operation guide](../web/UNKNOWN-COMPANION.md) for the two web origins. Keep signing keys, real configuration, tokens and private captures outside the repository and public roots. Record the tested artifact hashes.
3. The Unknown cloud feature requires independently reviewed, build-bound B2 evidence. Its default disabled state is intentional. A local synthetic test, a Chrome Prompt API result or a receipt from a different client/build cannot substitute for the required Firebase AI Logic capture. Do not enable the feature to film around this gate.
4. App Check provider operation and enforcement are separate. The reader's Enterprise token exchange passed on 29 Nov. Current Console enforcement for both AI Logic and Firestore is unverified. The historical [M7 fallback decision](SPEC-firestore.md#8-reads-queries-app-check-and-offline-behavior) allows Firestore enforcement to remain off if the cheap-phone production read fails. Enforcement on the judged project: `[PENDING: App Check enforcement on judged project]`. A production-provider Firestore server read on the actual Redmi is required before project-wide Firestore enforcement. A cache hit, debug provider or emulator does not pass.
5. Rules source with LF SHA-256 `6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822` was deployed Rules-only to the judged project on 29 Nov 2026 at about 09:03 UTC ([record](../firebase/RESULTS.md)). `firebase/firebase.json` also includes Remote Config: never use a bare `firebase deploy`. Later Rules, App Check, Hosting and publication changes remain separate actions.
6. Review the [privacy policy](../web/public/privacy-policy.html), the [P1 results](../android/P1-RESULTS.md) and [voice review requirements](../voice/ROUNDTRIP.md). The measured P1 accuracy threshold failed; keep that limitation visible. Rehearse only with invented alert data and reviewed public audio.

## Development thin slice

Run this first on `marra-dev-r80`; record it separately from P5.

1. On the Pixel, open Helper and sign in with the first Google account. Select an eligible, observed synthetic alert set. Use **Prepare observed alerts**, review the proposed outgoing bytes and **Start a new hash commitment**. Record the actual SDK source. Teaching must stay `ONLY_ON_DEVICE`.
2. Open `/teacher` on the web desk under a second independent Google account. Prepare matching synthetic examples against the existing hash. Complete the separate typing and reading confirmations required by the UI. A second tab under the first account does not establish quorum. Do not show identifiers or authentication material in the recording.
3. Sync the public library to the reader. Confirm that only the released, typed and confirmed knowledge becomes usable; a first contribution alone must not produce a trusted reading.
4. Cloud explanation is unavailable in this build because B2 failed 0/25. Show an unknown synthetic alert's local marker preview only. The live capture's 0 leaks do not waive the failed accuracy gate.
5. Test English and French offline playback. On the Redmi, separately test the real SMS path and offline reboot persistence from [P4](../android/DEVICE-GATES.md). A posted test alert is useful development evidence but must be labelled as such; it does not pass the real-SMS provenance gate.

## Production P5

Repeat the accepted slice with the reviewed, signed APK and hosted build targeting the judged project. Keep the independent teacher desk on Nano-capable Chrome. Use a separate clean browser without Nano for the reader and local marker-preview checks, and the release provider on Android. Cloud fallback stays disabled. Record production App Check results, actual inference source, library server-read result and offline behavior separately. Stop and report any refusal; preserve privacy guards and quorum requirements.

Retain a public-safe result for each check: UTC time, project, artifact SHA-256, client/provider, expected behavior, observed result and pass/fail/blocked. Include no raw messages, account identifiers, device serials, tokens or signing material. A screen recording alone cannot prove zero network requests or the source of inference.

Generate a public-safe receipt for the judge APK and both web builds with the [release audit](../tools/release-audit/audit.mjs).
