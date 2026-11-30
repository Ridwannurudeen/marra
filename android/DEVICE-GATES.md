# P1 and P4: real-device gates

## Current status, 29 Nov 2026

The lifted extraction run and sealed blind set supersede the 25 Nov scores below: English 376/422 (89.10%) and French 187/206 (90.78%) on the development set; English 287/354 (81.07%) and French 140/174 (80.46%) on the sealed set. Neither language clears 90% on both sets. See [P1-LIFT-REPORT.md](../docs/P1-LIFT-REPORT.md#device-results-at-96f7ef6-pixel-28-to-29-nov-2026) for exact build and receipt bindings.

| Gate | Current measured status |
| --- | --- |
| Pixel teaching | Passed 5/6 on clean `96f7ef6`; receipt `FFF1DF38…BB72`; sixth set refused during typing, with its prepared-output privacy result unmeasured. |
| Pixel reading | Passed 29 Nov: 130/130 readings and 20/20 probes `ON_DEVICE`; receipt SHA-256 `B18A95ABE662E9D3EC356710EF4073124FDB46EFC46F6CCD6E0B468327F89D6B`. Model manifest seeded on both projects. |
| Hosted reader | Current `71257d4`: three unallowlisted runs of the unchanged live walk failed at `desk`, 5/9 each, HTTP 403; with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. The override was removed. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without it. Earlier `7336731`: 9/9 with one reader-origin Enterprise exchange, historical. The allowlisted pass does not establish a real judge's browser score, enforcement or full P5. [Walk record](../docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026). |
| Cloud explanation | Off. B2 failed 0/25 correct kinds with 0 leaked name or number tokens. The cloud probes below describe future gates, not actions available in this build. |
| P4 and P5 | P4 teaching-to-real-SMS chain completed on 29 Nov with the signed v0.1.0 APK, synthetic teaching notifications, two owner-held accounts on one Pixel and an owner number paired locally on the Redmi. Locked offline speech was owner-observed. Re-proofed on 30 Nov with v0.1.1 (installed over 0.1.0); same offline locked-speech behaviour, counterparty phrase dropped. Offline reboot was tested on 30 Nov (v0.1.1 record below): reads resume after the first unlock, not before it. Production Android App Check and full P5 remain unverified. The signed APK is published as [release v0.1.1](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.1). |

App Check enforcement remains off and was not changed by the 29 Nov Hosting-only redeploy. The historical M7 decision allows Firestore enforcement to remain off if the cheap-phone production read fails; a successful Enterprise token exchange alone does not prove enforcement.

## P4 teaching-to-real-SMS chain: 29 Nov 2026

**Completed on real hardware against `marra-aad9c`.** Both phones had the signed v0.1.0 `sideloadRelease` APK, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`, signing certificate SHA-256 starting `995ee9e1`. This entry supersedes the 25 Nov partial practice result for the teaching-to-real-SMS chain. It does not pass every separate hardware check listed below.

1. **Source and preparation.** On the Pixel 10 Pro XL, Gemini Nano STABLE reported AVAILABLE (`ON_DEVICE`, `nano-v4-full`). Four labelled test notifications were posted through `adb cmd notification post`, with source `app:com.android.shell` explicitly ticked in Setup. They carried the four synthetic `kopa-credit` samples from [teaching-gate-cases.json](app/src/androidTest/assets/teaching-gate-cases.json). They were not bank messages. Nano prepared the alerts on the phone; 28 copied values stayed local. The prepared skeleton showed no name, digit, amount, account or reference.
2. **Two-account teaching and reading.** Account A started hash commitment `D471ABB14FB912CDFEC737FC21987138896DCCABF38D6AF4C8DD734177A1FCE4`. Account B prepared independently, got the same hash and joined (`teacherCount` 2). Both accounts belong to the owner and ran on that same Pixel. Typing reached vote 2 of 2. A proposed a reading; B confirmed blind and revealed it. The app reported **Reading confirmed**. Both accounts cast sender ballots and saw **Sender ballot accepted**. Each write showed **What leaves this phone** and was sent by the owner's tap.
3. **Library and local pairing.** The Redmi (22101316UG), with no Gemini Nano, synced the public library and reported **Library saved for offline reading**. A real SMS carrying sample 2, sent from the owner's own second phone, arrived and showed **Sender not checked**, as expected before pairing. The owner paired that originating number on the Redmi as **Kopa Bank**, using the confirmed credit reading, and saw **Sender paired on this phone**. Full numbers are paired only on that phone.
4. **Locked offline arrival.** With Wi-Fi and mobile data off, Android reported no active network. The screen was locked. At **17:01 UTC**, a second real SMS from the same number arrived, carrying sample 3 (NGN 62,300.00 credit). Marra spoke on arrival: the sender name paired on that phone, "Money came in", and the amount in words. As of v0.1.1 the fixed phrase "The other party." is no longer spoken; the counterparty's name is not spoken. Balance, account and reference were withheld on the locked phone by design, through `lockSlip` in [DeviceReader.kt](app/src/main/kotlin/xyz/marra/device/DeviceReader.kt). The slip on screen shows the amount and the counterparty. No model ran on the Redmi. (Evidence ran on v0.1.0, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`.)

**Evidence limits.** Teaching used test notifications, not bank messages. Both Google accounts belong to the owner and ran on one Pixel. The SMS came from the owner's own second phone and its number was paired by hand. The owner observed the locked read; recording that segment failed, and screen recordings carry no audio. This completes the P4 teaching-to-real-SMS chain on real hardware; it does not show a real bank's sender or two independent people. Reading before the first unlock after a restart, production Android App Check, native pronunciation and the remaining hardware probes below remain unverified.

**Setup observed (29 Nov, v0.1.0).** After the signed APK replaced an earlier build, the Redmi had lost notification access and Marra's notifications were off. The owner re-enabled them from Setup using the permission and notification-access controls. Notification access must be on. A fresh install has **Only after I unlock** off, so Marra speaks on arrival even while locked; the speaker button replays. On v0.1.1 the Setup labels are: **1. Let Marra speak and show alerts** (button **Allow alerts, SMS and speech** for sideload), **2. Let Marra hear alerts on this phone** (button **Open alert access**), **3. Get the alert library** (button **Get the alert library**), **4. Try a practice alert**. On Xiaomi or HyperOS phones, allow Background autostart for Marra (Security app, Background autostart) and set its Battery saver to No restrictions.

**Known issue.** **Sign in with Google** keeps that label after successful sign-in, so users cannot see they are signed in. This is not fixed in this APK.

## v0.1.1 re-proof, 30 Nov 2026

v0.1.1 (SHA-256 `f128ee106b831f0b6383fa22b9a68ef65eb0590e845c06f2e0456007da03ab42`, versionCode 2, same signer as 0.1.0) was installed over 0.1.0 on the Redmi (22101316UG). The existing library, sender pairings and preferences survived the upgrade.

The first two attempts were not read: the system log showed the SMS broadcast refused with "process is not permitted to auto start". After the owner allowed Background autostart for Marra (Security app) and set its Battery saver to No restrictions, the SMS path worked. With Wi-Fi and mobile data off and Android reporting no active network, the screen locked, a real SMS carrying an invented Kopa Bank credit alert from an unpaired number arrived. Marra showed "Check this alert. Sender not checked." and did not read it as a bank alert. The number was then paired locally as Kopa Bank. A second real SMS, carrying an invented NGN 9,200.00 credit, arrived at 05:00 UTC. Marra spoke on arrival that money came in, and the amount, as heard by the owner. No counterparty phrase, balance, account or reference was spoken. The counterparty is not spoken as of v0.1.1.

Both numbers are owner-household phones paired by hand, not a real bank sender. Production Android App Check remains unverified.

**Offline reboot, 30 Nov.** With Wi-Fi and mobile data still off, the Redmi was restarted and left locked. Before the first unlock Android reported the user as `RUNNING_LOCKED` (Direct Boot); Marra does not run in that state, so an invented credit alert sent then was not read. After the owner unlocked the phone once and locked it again, with no network, a real SMS carrying an invented NGN 3,100.00 credit was spoken on arrival (money came in, and the amount) at about 05:43 UTC. The saved library and the local pairing survived the offline restart. Reading before the first unlock after a restart would need the library in device-protected storage; that is not done.

Known nit: the lock-screen notification title shows the internal format id ("kopa") rather than the display name.

## v0.1.2 re-proof, 30 Nov 2026

v0.1.2 (versionCode 3, SHA-256 `c11420e8743a844681e16286f2d2b2ba94bc7c2c50e3d44519cdc288a975ec6a`, same signer as 0.1.0) was installed over 0.1.1 on both phones on 30 Nov at about 10:17 UTC. Setup changes in this release:

- A new Setup step **5. Keep Marra awake** appears after step 4 only on Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei or Honor phones. It carries the button **Open Marra's app page**; on Xiaomi, Redmi and Poco it also carries **Open the autostart list**. Marra cannot read the autostart setting, so it never says it is on.
- The **New sender** card moves to the top of Setup and gains the note "Banks rarely text from ordinary phone numbers. Pair a number only if you know whose it is."
- On a phone with no usable on-device model, Setup says so in plain words and adds that the phone can still read alerts.
- On Android 13 and later, if Android blocks a permission for an app installed outside Play, Setup points to **Allow restricted settings** on Marra's app page.

Measured on the phones:

- **Upgrade.** On the Redmi (22101316UG) and the Pixel 10 Pro XL, 0.1.2 installed over 0.1.1, launched with no crash, and kept its setup ("Ready to listen"). RECEIVE_SMS and notification access were still granted on the Redmi.
- **Step 5.** The Redmi showed step 5 after step 4 with both buttons and the check line; the targets of both buttons (Marra's app page and the Xiaomi autostart list) opened. The Pixel showed no step 5. Its teaching panel showed the model as available on STABLE.
- **Locked, offline read.** With Wi-Fi and mobile data off and the Redmi locked, the system restarted Marra in the background, and a real SMS carrying an invented Kopa Bank credit (NGN 9,200.00) from the number paired as Kopa Bank was spoken correctly at 11:01 UTC (money came in, and the amount; no account, balance, reference or counterparty). Two earlier real SMS in a different, non-Kopa wording reached Marra and were correctly not read.

Not measured for 0.1.2: the Restricted setting hint (it needs a fresh browser install on Android 13 or later), the one-phone judge alternative in the README and docs/JUDGE-RUN.md (not dry-run), offline reboot and production Android App Check.

## v0.1.3 re-proof, 30 Nov 2026

v0.1.3 (versionCode 4, SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`, same signer as 0.1.0) was installed over 0.1.2 on the Redmi (22101316UG) on the evening of 30 Nov. The library, the local pairing and the preferences survived the upgrade.

- **Locked, offline read, filmed.** With Wi-Fi and mobile data off and the screen locked, real SMS carrying invented Kopa Bank credits arrived from an owner-household number paired locally as Kopa Bank. Marra spoke on arrival: the paired sender name, that money came in, and the amount in words. No account, balance, reference or counterparty was spoken. The take that opens the demo film is this run (an invented NGN 18,000 credit).
- **Duplicate and swipe behaviour, as designed.** Sending the identical SMS a second time stayed silent (duplicate suppression). Swiping Marra away in recents on this Xiaomi build stopped the listener until Marra was opened again.

Not measured for 0.1.3: the Pixel, offline reboot and production Android App Check.

## Status on 25 November 2026

| Gate | Measured status |
| --- | --- |
| P1, Pixel extraction | **Failed.** STABLE scored 121/121 synthetic alerts on APK `62276878…` at 17:53 UTC. English reached 74.88% and French 81.55%. All eight languages missed the fixed 90% threshold. PREVIEW was unavailable. [Aggregate results](P1-2026-11-25-62276878-SUMMARY.json) |
| Pixel teaching | **Passed 5/6 sets** on earlier APK `37A54D2C…`. Five prepared templates passed the fixture privacy check. The sixth set was refused before that check. All eight French account masks matched exactly. [Teaching results](TEACHING-GATE.md) |
| P4, Redmi offline reader | **Partial at this checkpoint.** The owner read the privacy notice and heard the built-in practice alert offline on sideload debug APK `01C71F23…`. Real SMS, offline reboot and production App Check were unverified on 25 Nov. The 29 Nov chain above supersedes the real-SMS status; reading before the first unlock after a restart and production App Check remain unverified. |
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

Grant notification access manually; it must be on for the judge steps. Check **Allow alerts, SMS and speech** and **Open alert access** in Setup after replacing an APK, since access and notifications may need re-enabling. If Android blocks it, record the exact restricted-settings step and enable it manually in App info only with the owner's approval. Grant notifications, microphone and camera through the app's permission flow when their probes need them. The `sideload` and `emulator` manifests request `RECEIVE_SMS`; grant it only for the corresponding receiver gate. Never manufacture an SMS broadcast through adb to claim protected originating-address evidence.

## P1: Pixel

1. **Model status before inference.** Cold-launch, record `checkStatus()` for STABLE first, then PREVIEW. An unavailable/downloading model must cause zero teaching generation calls. Start the explicit download in Helper, record visible progress and completion, and verify it continues while the reader remains usable/backgrounded. Repeat status after download. A foreground-only download success does not prove the requested background path.
2. **Actual model/configuration.** Record requested STABLE/PREVIEW independently from the actual AICore-selected model/version, wherever the SDK exposes it. Never infer the latter from the requested option; if unavailable mark that evidence unresolved. Confirm the compiled KSP-generated `@Generable` extraction path, `OnDeviceConfig` temperature `0`, `topK=1`, fixed seed `42`; these values are pinned in `FirebaseNanoSdk`. Run STABLE before PREVIEW, with a fresh session and the 60-second timeout/one fresh-session retry policy visible in measured outcomes.
3. **Extraction.** Use the public synthetic task set with pass lines fixed before the run: at least 90% slot accuracy, every accepted teaching result SDK-labelled `ON_DEVICE`, and no cloud fallback accepted. Record `inferenceSource` on **every** call, including errors/retries/Unknown. Score French separately; do not pool it into the Android English/Korean validation claim. Keep private samples and per-alert model output on the phone.
4. **Listener provenance.** Receive a real SMS and record whether it came through the notification listener or the protected SMS receiver. Record the originating address only when the device exposes it. If the listener supplies only a title or contact label, leave the sender unknown. Separately, use a labelled test notification posted by another app explicitly admitted in Marra. Record its actual posting package as app provenance only. Establishing SMS origin requires evidence from the real SMS check. A personal full number remains a local pairing pinned to its exact reading plan.
5. **Hybrid proof.** Run the explicit Unknown action once with only the displayed engine-produced blanks and completed spoken permission. Record the SDK's actual source for the one `PREFER_ON_DEVICE` request; restore values locally and leave the result untrusted. This does not relax the teacher's `ONLY_ON_DEVICE` guard. Spoken approval requires API 31+ and an available on-device speech recognizer; older devices or missing recognizers refuse, without falling back to a recognizer that may upload audio. Record that boundary separately from Nano availability.

Pass requires the measured extraction threshold and all safety/source guards. Availability, actual selected-model identification and download behavior are separate recorded outcomes; do not substitute a requested mode label for SDK evidence.

## P4: cheap phone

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
