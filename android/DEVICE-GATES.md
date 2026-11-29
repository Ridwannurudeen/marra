# P1 and P4: real-device gates

## Current status, 29 Nov 2026

The lifted extraction run and sealed blind set supersede the 25 Nov scores below: English 376/422 (89.10%) and French 187/206 (90.78%) on the development set; English 287/354 (81.07%) and French 140/174 (80.46%) on the sealed set. Neither language clears 90% on both sets. See [P1-LIFT-REPORT.md](../docs/P1-LIFT-REPORT.md#device-results-at-96f7ef6-pixel-28-to-29-nov-2026) for exact build and receipt bindings.

| Gate | Current measured status |
| --- | --- |
| Pixel teaching | Passed 5/6 on clean `96f7ef6`; receipt `FFF1DF38…BB72`; sixth set refused during typing, with its prepared-output privacy result unmeasured. |
| Pixel reading | Passed 29 Nov: 130/130 readings and 20/20 probes `ON_DEVICE`; receipt SHA-256 `B18A95ABE662E9D3EC356710EF4073124FDB46EFC46F6CCD6E0B468327F89D6B`. Model manifest seeded on both projects. |
| Hosted reader | Live walk passed 9/9 with one reader-origin Enterprise exchange. This does not establish App Check enforcement or the full P5 device flow. |
| Cloud explanation | Off. B2 failed 0/25 correct kinds with 0 leaked name or number tokens. The cloud probes below describe future gates, not actions available in this build. |
| P4 and P5 | P4 remains partial; real SMS is `[PENDING: P4 real SMS]`. Signed judge APK and full P5 remain pending. |

Current Console App Check enforcement for AI Logic and Firestore has not been verified. The historical M7 decision allows Firestore enforcement to remain off if the cheap-phone production read fails; a successful Enterprise token exchange alone does not prove enforcement. Enforcement on the judged project: `[PENDING: App Check enforcement on judged project]`.

## Status on 25 November 2026

| Gate | Measured status |
| --- | --- |
| P1, Pixel extraction | **Failed.** STABLE scored 121/121 synthetic alerts on APK `62276878…` at 17:53 UTC. English reached 74.88% and French 81.55%. All eight languages missed the fixed 90% threshold. PREVIEW was unavailable. [Aggregate results](P1-2026-11-25-62276878-SUMMARY.json) |
| Pixel teaching | **Passed 5/6 sets** on earlier APK `37A54D2C…`. Five prepared templates passed the fixture privacy check. The sixth set was refused before that check. All eight French account masks matched exactly. [Teaching results](TEACHING-GATE.md) |
| P4, Redmi offline reader | **Partial.** The owner read the privacy notice and heard the built-in practice alert offline on sideload debug APK `01C71F23…`. A real SMS with verified sender provenance, library recovery after an offline reboot and production App Check remain unverified. |
| P5, production judge path | **Pending.** The release-signed Android app and a clean browser without Nano must complete the flow against the judged project with live production App Check. [Companion operation guide](../web/UNKNOWN-COMPANION.md) |

On the Redmi, the owner heard the practice amount of 8,400 and confirmed the 24,000 balance stayed silent. An ADB check immediately afterward showed Wi-Fi and mobile data off and no active default network. Model-call counts and native pronunciation remain unmeasured.

Use the actual phones for the remaining hardware checks and record each result separately.

## Prerequisites and safe evidence

- Owner connects both phones, authorizes USB debugging, enables the Pixel's AICore Developer Preview, supplies the two SIMs and approves the Firebase gate configuration. No system images are needed or installed.
- Use invented alerts for the extraction score and the labelled test notification posted by another app. The offline demonstration must use a **real SMS**, not `adb emu sms`, notification injection, a replayed log or a cable-dependent simulated SMS.
- A release build uses Play Integrity; a debug build uses the debug provider. The `sideload` flavour adds the SMS receiver to the owner-configured Firebase environment; `emulator` includes it too but targets only `demo-marra-android`. Unsigned APKs cannot be installed directly or prove production Play Integrity. Production requires owner-provided Firebase registration, package/certificate registration, reachable backend and App Check enforcement. Keep the real configuration and signing key outside source control.
- Save API level, low-RAM flag, app version/APK hash, release certificate fingerprint, model status/source enums, download progress/counts, test counts and pass/fail reasons. Do not collect unrestricted `logcat`, notification dumps, private messages, OTPs, account identifiers, App Check tokens or signing passwords. Screenshots must use synthetic data. No private extraction or ER2 checkpoint goes into gate evidence.
- The app's Helper surface is the entry point for model status/download, explicit Unknown consent, voice inventory, App Check probes and sender pairing. Commands below launch that surface through the ordinary activity; no undocumented probe broadcast or activity extra is assumed. If a required probe or SDK datum is not exposed, record **blocked**, not a guessed success.

## Connect and install an owner-signed release

Run these commands from `android/` in PowerShell when preparing the owner-signed release on connected hardware.

```powershell
$GateAdb = "$env:LOCALAPPDATA/Android/Sdk/platform-tools/adb.exe"
$GateSigner = "$env:LOCALAPPDATA/Android/Sdk/build-tools/36.0.0/apksigner.bat"
& $GateAdb devices -l
$GateSerial = Read-Host 'Serial of the phone being tested'
& $GateAdb -s $GateSerial shell getprop ro.build.version.sdk
& $GateAdb -s $GateSerial shell getprop ro.config.low_ram
```

Unsigned release outputs are under `app/build/outputs/apk/<flavour>/release/`. Sign a **copy** with an existing owner-controlled gate keystore. Let `apksigner` prompt for passwords; never place them in a command, Gradle property or repository file. Use `production` for the notification/share path or `sideload` for the protected SMS-receiver path. Both use `xyz.marra.android`, the same Firebase registration and the release Play Integrity provider; they replace each other when signed with the same certificate. The separate emulator package proves only local emulator behavior.

```powershell
$GateKeystore = Read-Host 'Existing owner-controlled keystore path'
$GateUnsigned = 'app/build/outputs/apk/production/release/app-production-release-unsigned.apk'
$GateSigned = 'app/build/outputs/apk/production/release/app-production-release-gate.apk'
& $GateSigner sign --ks $GateKeystore --out $GateSigned $GateUnsigned
& $GateSigner verify --verbose --print-certs $GateSigned
Get-FileHash -Algorithm SHA256 $GateSigned
& $GateAdb -s $GateSerial install -r $GateSigned
$GatePackage = 'xyz.marra.android'
& $GateAdb -s $GateSerial shell am start -n "$GatePackage/xyz.marra.android.MainActivity"
& $GateAdb -s $GateSerial shell am start -a android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS
```

Grant notification access manually. If Android blocks it, record the exact restricted-settings step and enable it manually in App info only with the owner's approval. Grant notifications, microphone and camera through the app's permission flow when their probes need them. The `sideload` and `emulator` manifests request `RECEIVE_SMS`; grant it only for the corresponding receiver gate. Never manufacture an SMS broadcast through adb to claim protected originating-address evidence.

## P1 — Pixel

1. **Model status before inference.** Cold-launch, record `checkStatus()` for STABLE first, then PREVIEW. An unavailable/downloading model must cause zero teaching generation calls. Start the explicit download in Helper, record visible progress and completion, and verify it continues while the reader remains usable/backgrounded. Repeat status after download. A foreground-only download success does not prove the requested background path.
2. **Actual model/configuration.** Record requested STABLE/PREVIEW independently from the actual AICore-selected model/version, wherever the SDK exposes it. Never infer the latter from the requested option; if unavailable mark that evidence unresolved. Confirm the compiled KSP-generated `@Generable` extraction path, `OnDeviceConfig` temperature `0`, `topK=1`, fixed seed `42`; these values are pinned in `FirebaseNanoSdk`. Run STABLE before PREVIEW, with a fresh session and the 60-second timeout/one fresh-session retry policy visible in measured outcomes.
3. **Extraction.** Use the public synthetic task set with pass lines fixed before the run: at least 90% slot accuracy, every accepted teaching result SDK-labelled `ON_DEVICE`, and no cloud fallback accepted. Record `inferenceSource` on **every** call, including errors/retries/Unknown. Score French separately; do not pool it into the Android English/Korean validation claim. Keep private samples and per-alert model output on the phone.
4. **Listener provenance.** Receive a real SMS and record whether it came through the notification listener or the protected SMS receiver. Record the originating address only when the device exposes it. If the listener supplies only a title or contact label, leave the sender unknown. Separately, use a labelled test notification posted by another app explicitly admitted in Marra. Record its actual posting package as app provenance only. Establishing SMS origin requires evidence from the real SMS check. A personal full number remains a local pairing pinned to its exact reading plan.
5. **Hybrid proof.** Run the explicit Unknown action once with only the displayed engine-produced blanks and completed spoken permission. Record the SDK's actual source for the one `PREFER_ON_DEVICE` request; restore values locally and leave the result untrusted. This does not relax the teacher's `ONLY_ON_DEVICE` guard. Spoken approval requires API 31+ and an available on-device speech recognizer; older devices or missing recognizers refuse, without falling back to a recognizer that may upload audio. Record that boundary separately from Nano availability.

Pass requires the measured extraction threshold and all safety/source guards. Availability, actual selected-model identification and download behavior are separate recorded outcomes; do not substitute a requested mode label for SDK evidence.

## P4 — cheap phone

1. **Hardware/API boundary.** Record `ro.build.version.sdk` and `ro.config.low_ram`. Current APKs require API 26. On low-RAM devices running Android 10/API 29 or earlier, the platform may refuse notification-listener binding: record that outcome and take the receiver/share fallback, without claiming listener success. If below API 26, stop installation: the review calls for a reader-only flavour without `firebase-ai-ondevice`, but **that lower-API flavour is not implemented here**.
2. **Offline real SMS with sender.** Finish helper setup and install a verified library while online. Disable mobile data and Wi-Fi, leaving cellular SMS service enabled:

   ```powershell
   & $GateAdb -s $GateSerial shell svc data disable
   & $GateAdb -s $GateSerial shell svc wifi disable
   & $GateAdb -s $GateSerial shell input keyevent KEYCODE_SLEEP
   ```

   Send a real SMS from the paired SIM. Observe listener arrival and actual originating-address evidence separately. Verify show-and-speak while locked, a balance-free lock slip, one big replay control, and the helper's only-after-unlock switch. Enable that switch after a public alert has already arrived: the old notification must disappear and the app must not present its slip over the lock screen. Cold-start the process immediately before another real arrival to verify queued speech waits for TTS initialization. Replay never reads a balance or code. Send matching text from an unknown source, a balance-mismatch sequence with a real account slot, an unrecognized transaction between recognized ones, an OTP, and redacted content. Require the unknown-sender warning, model-free balance warning, reset continuity after the unrecognized transaction, fixed secret-code phrase and generic private handling respectively. Do not record the actual code. Airplane mode with cellular radio disabled is not this SMS gate.
3. **No-Nano and hybrid behavior.** `checkStatus()` returns without crashing. With connectivity restored, the approved value-free `PREFER_ON_DEVICE` probe returns SDK `IN_CLOUD`. A private `ONLY_ON_DEVICE` job throws/refuses and sends no generation request when unavailable; confirm zero request deltas in the measured ledger/backend evidence, not only an error label. Never send a raw SMS to test cloud fallback.
4. **Production App Check.** On the owner-configured, release-signed **production** APK, require a successful Play Integrity-backed AI Logic request and a Firestore server read with enforcement active. Record success/failure codes and provider identity without tokens. A cache hit, emulator read, debug token, unsigned release or raw Play Integrity token issuance alone does not pass. Sideload distribution still requires the registered package/certificate and appropriate Play Integrity policy.
5. **Offline reboot persistence.** Cache the verified library; disable data and Wi-Fi again; reboot and wait for the device:

   ```powershell
   & $GateAdb -s $GateSerial reboot
   & $GateAdb -s $GateSerial wait-for-device
   & $GateAdb -s $GateSerial shell am start -n "$GatePackage/xyz.marra.android.MainActivity"
   ```

   Manually complete first unlock (credential-encrypted storage), confirm data/Wi-Fi remain off, then lock again. A new real SMS must read from the recovered library with zero model calls. The restored ER2 tracker drops monetary baselines because a reboot cannot prove continuity; first post-reboot balance must not manufacture a mismatch. Confirm local sender pairings/preferences survived and private state is excluded from backup.
6. **Offline voices.** List the installed same-language voices in Helper with their `isNetworkConnectionRequired` flag. Test each selected language offline, including amounts; do not silently speak English for a missing language. Validate reviewed PCM-A clips and corruption refusal. With no usable local voice, all-cached public phrases may play; uncached amounts/names must refuse. Native-speaker pronunciation/number checks remain P3, not implied by an offline flag.

## Required fallbacks and report

- **Listener recovery (M2, actual phones; not run).** With notification access granted, induce a system-originated listener disconnect and require the connection indicator to clear and `requestRebind` to run. If Android leaves it unbound, wait five seconds and verify the listener component is disabled then enabled with `DONT_KILL_APP`, access remains granted, the app survives and delivery resumes. The callback uses application context and survives service destruction. Verify a successful connection before the timer prevents the toggle; revoke access before the timer and require no toggle or rebind after revocation. Regrant and reconnect, then repeat while opening/resuming Helper: pending attempts must coalesce, stale timers and an old service's destruction/disconnect must not reset the replacement. OEM behavior, grant retention and real rebinding remain device evidence, not Robolectric claims.
- **Default SMS admission (M3, actual phones; not run).** Only the current `Telephony.Sms.getDefaultSmsPackage` result is implicitly admitted. Every notification gets a fresh off-main lookup before admission or reading its text/extras; an ordered coroutine gate preserves callback order and receipt timestamps. A package that merely resolves `smsto:`, handles dialing or receives SMS is excluded, including hardcoded historical SMS packages. Flood a non-default chat app that resolves `smsto:` and require zero intake alerts or queue-full coverage resets; interleave real SMS and require their original order. Explicitly bind/enable that app and verify its admitted source remains `app`, never SMS provenance. Change the default SMS app **without reconnecting or restarting** and verify the former default is immediately excluded unless explicitly bound, and the new default is admitted. An uninitialized package cache admits no implicit SMS packages. The default-change broadcast targets the former/new SMS apps, so this check relies on fresh lookup rather than assuming Marra receives it.
- If the listener cannot bind, test share-to-reader as unverified intake and the signed sideload flavour's protected SMS receiver separately. Share text never establishes a sender or grants normal numeric speech. Label which path worked.
- If API <26, report the missing reader-only build as remaining work; do not claim the current APK supports it.
- If production App Check fails on Firestore, record the failure. The historical M7 decision allows Firestore enforcement to remain off, relying on Rules and a trusted static library snapshot. Record any enforcement change or snapshot publication separately. Do not silently switch to a debug provider in release.
- Capture synthetic-data screenshots of the reader, caution, code, helper and proof states, plus TalkBack and large-font checks. Workstation native pixel rendering was blocked by Windows Application Control; Compose layout/semantics tests are not pixel or owner design approval. Check camera focus/rotation/QR decoding, offline pronunciation, headsets and actual lock-screen notification behavior on both phones.
- Report Pixel and cheap-phone P1/P4 rows as pass, fail or blocked, with date, APK hash, API/low-RAM, provider, SDK source, model status, source provenance, offline/reboot/voice outcomes and exact fallback used. Blank/unavailable evidence is never a pass.

Platform references: [adb](https://developer.android.com/tools/adb), [APK signing](https://developer.android.com/tools/apksigner), [notification listeners and low-RAM restriction](https://developer.android.com/reference/android/service/notification/NotificationListenerService), [notification access settings](https://developer.android.com/reference/android/provider/Settings#ACTION_NOTIFICATION_LISTENER_SETTINGS), [Play Integrity App Check](https://firebase.google.com/docs/app-check/android/play-integrity-provider). Normative product checklist: [SPEC-template, section 13](../docs/SPEC-template.md#13-required-device-and-release-gates) and the P1/P4 gates above; the original planning and review records are held privately by the owner.
