# Judge run

Status, 29 Nov 2026: the current hosted reader https://marra-aad9c.web.app is built from `71257d4`. Three unallowlisted provided-URL walks failed at `desk`, each with 5/9 steps passed and an HTTP 403 Enterprise exchange; with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. The override was removed. The `7336731` deployment passed 9/9 earlier that day ([report](HOSTED-JUDGE-REPORT.md#first-live-hosted-walk-29-nov-2026)); that result is historical. The signed judge APK passed its static checks and completed P4 with the limits below. Its download link and full P5 remain pending. Local emulator and synthetic browser results do not pass P5.

Hosting was redeployed from public commit `71257d4` at about 15:45 UTC with anti-framing headers on both origins. The same build exchanged with HTTP 200 in ordinary signed-in desktop Chrome without the allowlist at about 16:05 UTC. The controlled allowlisted pass strongly supports score rejection of headless Chrome as the cause of the earlier failures; it does not establish a real judge's browser score. [Current deployment record](HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026).

## Judge quick start

Reader: https://marra-aad9c.web.app. Android APK: [marra-v0.1.3-sideload.apk](https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk) (release [v0.1.3](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3)), SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`, versionCode 4, same signer as 0.1.0; installs over it.

For Android, install the signed `sideloadRelease` APK outside Play. In Setup, use **Allow alerts, SMS and speech** and **Open alert access**; notification access must be on. Check both again after replacing an earlier APK. On a fresh install, **Only after I unlock** is off: Marra speaks on arrival, including while locked. The speaker button replays. Open Practice to hear the invented alert. On many brands the system stops closed apps, so Setup adds a step **5. Keep Marra awake** (Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei or Honor). Follow it: tap **Open Marra's app page** and, on Xiaomi, Redmi or Poco, also **Open the autostart list**, then turn on Autostart (or Background autostart) for Marra and set its Battery saver to No restrictions. Without it, the system will not start Marra for an SMS that arrives while the app is closed. Teaching needs available Gemini Nano and Google sign-in. Android will ask you to allow installs from your browser, and Play Protect may offer a scan; both are expected for an app installed outside Play. On Android 13 and later, a browser-installed APK can also show a **Restricted setting** warning; open Marra's App info, tap the three dots, then choose **Allow restricted settings**. A bank that sends from a sender ID or short code is bound for everyone once two accounts confirm it, so readers pair nothing; only a sender that is a phone number has to be paired on the phone, because a phone number cannot vouch for a bank.

Try these three web checks in under two minutes:

1. Open the reader and choose **Try a practice alert**. If it is silent, press the speaker button, **Hear it**. Hear the fictional amount, turn off the network, reload, then reconnect. Practice uses an installed local voice and makes no model calls.
2. Open `/reader/input`, paste `Vezqari transfer NGN 5300 to Qelvorie ref 81374 balance NGN 24000`, choose **Open reading**, then **Review explanation**. This is invented text. Inspect the local marker preview. Cloud explanation stays off: the 29 Nov B2 capture failed its accuracy gate (0/25 correct, 0 leaks).
3. On a Chrome build and device that support the built-in model, enable **Gemma 4 for Built-in AI** in `chrome://flags`, restart Chrome and open `/teacher`. Download the model if prompted. Under **Read one**, paste `Kopa Bank debit NGN 8400 to Qelvorie balance NGN 24000 end`, choose **Analyze**, and inspect the observed inference source and outbound byte ledger. Private field copy needs no sign-in; sharing a template requires Google sign-in. Then open `/privacy#clear-local-data`, choose **Clear local data** and confirm. The automated walk stays signed out and makes no model request.

Ordinary Chrome without Nano can run the reader, local preview and practice with a working local voice. Teaching requires Nano-capable Chrome with its on-device model ready. A phone without Nano remains a reader; it does not become a cloud teacher. Use canonical routes such as `/teacher`, without a trailing slash.

### Hear a real SMS read aloud (two Android phones, about five minutes) (tested 30 Nov 2026 on v0.1.3: an SMS from a second phone, paired as the sender, was read aloud on a locked phone with Wi-Fi and mobile data off)

No account needed.

No second phone? Send the sample text to your own number from the same phone; the steps below are otherwise the same. `[PENDING: single-phone dry run]`

1. On the reader phone, install the APK and open Marra. In Setup choose **Allow alerts, SMS and speech**, then **Open alert access** and turn Marra on. On Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei or Honor phones, also complete Setup step **5. Keep Marra awake**: tap **Open Marra's app page** and, on Xiaomi, Redmi or Poco, also **Open the autostart list**, then turn on Autostart (or Background autostart) for Marra and set its Battery saver to No restrictions.
2. In Setup choose **Get the alert library** and wait for a 'Library saved' message.
3. From the other phone (or, with one phone, to your own number on the same phone), send this as an SMS: `Kopa Bank Alert: Acct: XX4821 | Amt: NGN8,400.00 | CR | Desc: TRF FROM TEMPERANCE ADU-WREN | Bal: NGN193,660.55 | Date: 16-11-2026 | Ref: KP88790`. Marra shows "Check this alert. Sender not checked." and does not read it as a bank alert. That is correct for a number it does not know.
4. In Setup the **New sender** card appears at the top, with the note "Banks rarely text from ordinary phone numbers. Pair a number only if you know whose it is." Type `Kopa Bank`, and choose **Pair on this phone**.
5. Turn off Wi-Fi and mobile data and lock the phone. Send: `Kopa Bank Alert: Acct: XX4821 | Amt: NGN62,300.00 | CR | Desc: TRF FROM ZELDEN QUILL-MORROW | Bal: NGN255,960.55 | Date: 17-11-2026 | Ref: KP88923`. Marra speaks the amount.
6. Send each text once. The same text sent again within a day is treated as a duplicate and stays silent.

Keep the language on English; other languages are not spoken yet. These texts are from the public test fixture. All of it is invented.

The [Hosting deployment plan](DEPLOY-PLAN-hosting.md) gives the owner commands. From `web/`, `npm run test:judge` builds a private demo copy and runs Hosting, Auth and Firestore emulators. Set `JUDGE_REPORT` to a new JSON path outside the repository. Installed Chrome, JDK 21 and the pinned cached Firestore emulator are required. With both `JUDGE_BASE_URL` and `JUDGE_COMPANION_URL` set to the reviewed HTTPS origins, the same command checks their served headers and runs a fresh, signed-out browser walk. It makes no sign-in, application write or model request. Required provider attestation is checked separately from application writes.

A passing emulator walk establishes the local judge flow. The earlier `7336731` 9/9 hosted walk proved the reader's Enterprise exchange on that deployment. On `71257d4`, three unallowlisted walks failed at `desk` (5/9, HTTP 403); with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. Ordinary signed-in Chrome exchanged with HTTP 200 without it. P4 completed on the signed APK with the limits below. Production Android App Check and full P5 still need their own evidence. Offline reboot: reads resume after the first unlock (30 Nov), not before it.

## Maintainer release record and remaining checks

1. The judged project is `marra-aad9c`. The reader and inert companion were deployed on 29 Nov 2026. The earlier 25 Nov app inventory is historical and does not establish the current registration inventory. Verify the actual Android package and owner-controlled signing certificate before production tests; do not reuse development or synthetic registration values.
2. Follow [Android signing and device gates](../android/DEVICE-GATES.md) for the release APK and [the companion operation guide](../web/UNKNOWN-COMPANION.md) for the two web origins. Keep signing keys, real configuration, tokens and private captures outside the repository and public roots. Record the tested artifact hashes.
3. The Unknown cloud feature requires independently reviewed, build-bound B2 evidence. Its default disabled state is intentional. A local synthetic test, a Chrome Prompt API result or a receipt from a different client/build cannot substitute for the required Firebase AI Logic capture. Do not enable the feature to film around this gate.
4. App Check provider operation and enforcement are separate. The reader exchanged on the earlier `7336731` 9/9 hosted walk, in ordinary signed-in Chrome on `71257d4` without an IP allowlist, and in the unchanged `71257d4` 9/9 walk with a temporary, disclosed IP allowlist. Three unallowlisted `71257d4` walks failed at `desk` (5/9, HTTP 403). App Check enforcement remains off and was not changed by the Hosting redeploy. The historical [M7 fallback decision](SPEC-firestore.md#8-reads-queries-app-check-and-offline-behavior) allows Firestore enforcement to remain off if the cheap-phone production read fails. A production-provider Firestore server read on the actual Redmi is required before project-wide Firestore enforcement. A cache hit, debug provider or emulator does not pass.
5. Rules source with LF SHA-256 `6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822` was deployed Rules-only to the judged project on 29 Nov 2026 at about 09:03 UTC ([record](../firebase/RESULTS.md)). `firebase/firebase.json` also includes Remote Config: never use a bare `firebase deploy`. Later Rules, App Check, Hosting and publication changes remain separate actions.
6. Review the [privacy policy](../web/public/privacy-policy.html), the [P1 results](../android/P1-RESULTS.md) and [voice review requirements](../voice/ROUNDTRIP.md). The measured P1 accuracy threshold failed; keep that limitation visible. Rehearse only with invented alert data and reviewed public audio.

## P4 recorded on the judged project, 29 Nov 2026

The signed `sideloadRelease` APK above was installed on the Pixel and Redmi, targeting `marra-aad9c`. Pixel STABLE Nano prepared four labelled synthetic `kopa-credit` notifications. Two owner-held accounts on that Pixel matched the same hash, completed typing vote 2 of 2, proposed and blind-confirmed a reading, revealed it and cast accepted sender ballots. Every write was reviewed on **What leaves this phone** and sent by the owner's tap.

The Redmi saved the public library, received a real SMS with synthetic sample 2 and showed **Sender not checked**. The owner paired that originating number locally as **Kopa Bank** with the confirmed credit reading. At 17:01 UTC, with data and Wi-Fi off, no active network and the screen locked, sample 3 arrived as a real SMS. Marra spoke on arrival: the sender name paired on that phone, "Money came in", and the amount in words. As of v0.1.1 the fixed phrase "The other party." is no longer spoken; the counterparty's name is not spoken. Balance, account and reference are never spoken. The slip on screen shows the amount and the counterparty. No model ran on the Redmi. (Evidence ran on v0.1.0, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`.)

Teaching used test notifications, not bank messages. Both Google accounts belong to the owner and ran on one Pixel. The SMS came from the owner's own second phone and its number was paired by hand. The owner observed the locked read; recording that segment failed, and screen recordings carry no audio. This completes the P4 teaching-to-real-SMS chain on real hardware; it does not show a real bank's sender or two independent people. Reading before the first unlock after a restart, production Android App Check and full P5 remain unverified. A v0.1.1 re-proof on 30 Nov 2026 confirmed the same offline locked-speech behaviour on the same Redmi, with the counterparty phrase dropped; the lock-screen notification title shows the internal format id ("kopa") rather than the display name. [Detailed P4 record](../android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026) and [re-proof record](../android/DEVICE-GATES.md#v011-re-proof-30-nov-2026).

## Known issues

- **Sign in with Google** keeps that label after successful sign-in. The signed APK does not show that the user is signed in; this is not fixed.
- Replacing an earlier build left the Redmi without notification access and with Marra's notifications off. The owner re-enabled both using the Setup controls named above.

## Development thin slice

Run this first on `marra-dev-r80`; record it separately from P5.

1. On the Pixel, open Helper and sign in with the first Google account. Select an eligible, observed synthetic alert set. Use **Prepare observed alerts**, review the proposed outgoing bytes and **Start a new hash commitment**. Record the actual SDK source. Teaching must stay `ONLY_ON_DEVICE`.
2. Open `/teacher` on the web desk under a second independent Google account. Prepare matching synthetic examples against the existing hash. Complete the separate typing and reading confirmations required by the UI. A second tab under the first account does not establish quorum. Do not show identifiers or authentication material in the recording.
3. Sync the public library to the reader. Confirm that only the released, typed and confirmed knowledge becomes usable; a first contribution alone must not produce a trusted reading.
4. Cloud explanation is unavailable in this build because B2 failed 0/25. Show an unknown synthetic alert's local marker preview only. The live capture's 0 leaks do not waive the failed accuracy gate.
5. Test English and French offline playback separately. The 29 Nov [P4 record](../android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026) completes the real-SMS chain with synthetic content and a locally paired owner number. Reading before the first unlock after a restart remains unverified. Posted test alerts do not establish bank-sender provenance.

## Production P5

Repeat the accepted slice with the reviewed, signed APK and hosted build targeting the judged project. Keep the independent teacher desk on Nano-capable Chrome. Use a separate clean browser without Nano for the reader and local marker-preview checks, and the release provider on Android. Cloud fallback stays disabled. Record production App Check results, actual inference source, library server-read result and offline behavior separately. Stop and report any refusal; preserve privacy guards and quorum requirements.

Retain a public-safe result for each check: UTC time, project, artifact SHA-256, client/provider, expected behavior, observed result and pass/fail/blocked. Include no raw messages, account identifiers, device serials, tokens or signing material. A screen recording alone cannot prove zero network requests or the source of inference.

Generate a public-safe receipt for the judge APK and both web builds with the [release audit](../tools/release-audit/audit.mjs).
