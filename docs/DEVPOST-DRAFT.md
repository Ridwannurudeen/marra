# Marra

Platforms: **Android** and **Web (Chrome)**.

---

## Inspiration

There were 2.3 billion registered mobile-money accounts (593 million active) in 2025, about 1.2 billion of them in Sub-Saharan Africa (GSMA, State of the Industry Report on Mobile Money 2026), and 739 million adults lack basic literacy (UNESCO, International Literacy Day 2025 fact sheet); in GSMA's 2025 consumer survey, 43% of Ethiopian women and 34% of Bangladeshi women who knew of mobile money named literacy as a barrier. The money arrives with a text message, and for someone who cannot read it, every alert means handing the phone to another person and showing them the balance. The obvious design sends each SMS to a cloud model that reads and explains it, so the text, the balance and the sender leave the phone. Marra goes the other way: it reads that alert aloud on their own cheap, offline phone, with the text and its values going nowhere.

## What it does

Marra reads bank and mobile-money SMS alerts aloud for people who cannot read them.

**Marra is hybrid by data sensitivity, not by connectivity.** Private text goes only to the on-device model, or is refused. A value-free request was built to fall back to the cloud model; that lane ships off after its live test. Reading needs no model.

Money alerts only today. The teach-once mechanism is not bank-specific; each new kind needs its own phrases and device gate. Health messages are refused by design; the plan is a private, unshared, tap-to-hear lane.

To hear an alert the reader does nothing. A helper sets the phone up once.

1. **Teach on the device.** A helper with a Gemini Nano phone picks four of their own alerts of one kind. Nano classifies the alert, types its blanks and copies its fields, all on the phone. Code, not the model, decides which words may be kept: only words on a fixed list of 146 English and French public words, complete discriminator phrases, or a verified institution name. Everything else becomes a blank. A copied personal value vetoes the template.
2. **Two accounts must agree.** The first account publishes only a hash. The wording is revealed only when a second, separate Google account arrives at the same hash. Firestore Rules enforce this quorum. Firestore Rules check that the two accounts differ, not that two different people hold them: one person with two Google accounts could agree with themselves and lock a wrong meaning. Even then the alert text and its values never leave any phone, and an admin purge removes the template.
3. **Agree what it means, on the device.** Nano proposes one kind token (debit, credit, reversal and so on) from a set that code has already narrowed from the template's typing, and the code's literal-evidence check must accept it, so the model and the code must agree. Code composes the spoken steps. Fee treatment is decided by code; when an alert shows a fee but not whether it was added or included, Marra says so ("not confirmed") instead of guessing.
4. **Read with no model.** Any phone, including one with no model at all, downloads the confirmed library and reads matching alerts aloud offline, with deterministic matching and 0 model calls once a template is confirmed. Balances and one-time codes are never spoken. A template is installed for reading only once its reading is confirmed. The reading gate passed on the Pixel on 29 Nov 2026 and the model manifest is seeded. The signed APK then completed proposal, blind confirmation and reveal on the judged project with two owner-held accounts on one Pixel; the Redmi read a real SMS carrying synthetic content offline, as recorded below.
5. **Explain an unknown alert (switched off in the submitted build).** For a shape nobody has taught, the client can send only blank markers (`{WORD}`, `{CAPS}`, `{NUM}`), after spoken consent, as one hybrid request. This is the apps' cloud model path; a blanks-only request often cannot carry the kind (see [the measured cause](#challenges-we-ran-into)). It scored 0/25 live, so the gate keeps it off. Separate build-time voice tools also use cloud Firebase AI Logic.

## How we use Firebase AI Logic

Marra is hybrid by what the model would see, not by whether there is a signal.

- A private alert: `ONLY_ON_DEVICE`. Marra checks the model's status first and checks the source the SDK reports on every call. An answer that did not come from the device is thrown away. Where there is no on-device model, Marra refuses. It never falls back to the cloud with a message.
- A request with blank markers only: `PREFER_ON_DEVICE` with a cloud fallback. We built it and ran it live, from a capture harness, on the judged project: 25 requests, 0 leaked tokens, 24 answers observed in the cloud. Every answer was `unknown`, and the capture shows why: in blanks, money out and money in can be the very same bytes. It ships closed.
- Reading an alert: no model.

So the capable phone runs the model once, and the cheap phone never needs one. What travels between them through Firebase is a wording with blanks, confirmed by two accounts. In the submitted apps no alert is ever sent to a cloud model.

The reader's own page cannot reach a model endpoint at all. Its content security policy allows only sign-in, Firestore and App Check connections, so the browser itself blocks an alert from being sent to a cloud model.

All model inference goes through Firebase AI Logic: `firebase-ai` with `firebase-ai-ondevice` on Android (Firebase BoM 35.2.0, on-device 16.0.0-beta08), and the Firebase JS SDK 13.4.0 with Chrome's built-in model on the web. Each job has its own model instance and its own inference mode. The SDK's reported inference source is checked on every call, and a teaching or reading response that did not come from the phone is thrown away.

### Hybrid mode table

| Feature | Platform | Inference mode | What the model sees | Status in the submitted build |
| --- | --- | --- | --- | --- |
| Teach a template (category, blank typing, field copy) | Android, web desk | `ONLY_ON_DEVICE` (Gemini Nano; Chrome built-in model on web) | The helper's own alerts, on their device only | On. Pixel teaching gate passed 5/6 on the clean `96f7ef6` build, 28 to 29 Nov 2026 (receipt `FFF1DF38…BB72`). Field-copy accuracy on single alerts is measured below |
| Propose a reading (kind token; the model and the code must agree) | Android | `ONLY_ON_DEVICE`, two fresh sessions that must agree | The value-free public template and its locked typing | Gate passed on the Pixel, 29 Nov 2026 (receipt `B18A95AB…9D6B`); model manifest seeded |
| Read a confirmed alert aloud | Android, web | No model | Nothing | On. New templates reach readers once their reading is confirmed; the practice alert works now |
| Explain an unknown alert | Android, web | `PREFER_ON_DEVICE`; cloud model `gemini-3.5-flash-lite` on web when no Nano | Blank markers only, after spoken consent | Off: 0/25 live (measured limit below). |
| Generate public voice review audio | Separate build-time tool | Cloud Firebase AI Logic with `GoogleAIBackend`, audio output | Fixed synthetic phrases and amounts, never reader alerts | Successful live WAV call recorded; human pronunciation review remains required |

The hybrid split is the product, not a fallback. The expensive, private work (learning a shape from real alerts) needs Nano and never leaves the phone. The everyday work (hearing an alert) needs no model at all, so the people who most need Marra, on the cheapest phones, are served by the work of people with capable ones.

### What works without each half

- **With no Nano:** a phone still reads every confirmed alert and the practice alert aloud, offline. It cannot teach or propose a reading; both refuse.
- **With no cloud:** a Nano phone still prepares a template on the device, and any phone still reads from its cached library. Reading generation also runs on the device but first needs the model manifest from Firestore. Nothing new can be shared, confirmed or synced, because the hash, the quorum and the library live in Firestore.
- In the submitted apps, the active cloud services are Firestore, Auth, App Check and Remote Config. The cloud model path was built and live-tested with 0 leaked name or number tokens, but failed its accuracy gate and stays off. The separate voice tools generate review audio through cloud Firebase AI Logic. The [privacy rule](https://github.com/Ridwannurudeen/marra/blob/main/docs/SPEC-template.md#11-unknown-alert-shape-and-inference-jobs) holds: we do not expose more of an alert to make the model pass.

### Other Firebase products

- **App Check:** Play Integrity on the Android release build, reCAPTCHA Enterprise on the web. The earlier `7336731` hosted walk passed 9/9, a historical result. On `71257d4`, three unallowlisted automated walks failed at `desk` (5/9, HTTP 403); with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. The override was removed. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without it. The allowlisted pass does not establish a real judge's browser score. [Hosted report](https://github.com/Ridwannurudeen/marra/blob/main/docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026). Provider operation does not prove enforcement. App Check enforcement remains off and was not changed by the Hosting-only redeploy. The historical M7 decision allows Firestore enforcement to remain off if the cheap-phone production read fails.
- **Firestore with Security Rules:** commit, then reveal; two separate Google accounts per template; separate votes on what each blank means; blind reading confirmation. The Rules source with LF SHA-256 `6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822` (later committed as `7d513f6`, merged in `c09859d`) was deployed Rules-only to `marra-aad9c` on 29 Nov 2026 at about 09:03 UTC. [Test record](https://github.com/Ridwannurudeen/marra/blob/main/firebase/RESULTS.md).
- **Authentication:** Google sign-in for helpers, so that two confirmations come from two separate accounts.
- **Remote Config:** a contributions kill switch and a blocked-sender list.

## Accomplishments that we're proud of

- **Teaching on a real phone, privately:** 5 of 6 alert sets taught on the Pixel, with every passing template clear of the fixture's personal values. First on 25 Nov 2026 (APK `37A54D2C…`), which depended on a special case for one routing phrase; that was replaced by a bounded rule, and the gate passed 5/6 again on 28 Nov and on the clean `96f7ef6` build on 28 to 29 Nov (receipt `FFF1DF38…BB72`). The sixth set (a Vezqari debit) is refused during typing each time, so its privacy result is unmeasured.
- **Reading gate:** 13 cases × 10 fresh sessions, all 130 readings `ON_DEVICE` with one identical digest per case, plus 20 entropy probes (one output at temperature 0, ten at temperature 1). Full pass on 29 Nov 2026, receipt SHA-256 `B18A95AB…9D6B`, fixture `AD071A7F…5543`.
- **A cheap phone, offline:** on 29 Nov 2026 the signed `sideloadRelease` APK (v0.1.0, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`) completed the teaching-to-real-SMS chain on `marra-aad9c`. Re-proofed on 30 Nov 2026 with v0.1.1 (SHA-256 `f128ee106b831f0b6383fa22b9a68ef65eb0590e845c06f2e0456007da03ab42`) installed over 0.1.0.

  - **Teaching (Pixel):** Pixel STABLE Nano prepared four labelled synthetic `kopa-credit` test notifications, keeping 28 copied values local and a skeleton with no name, digit, amount, account or reference. Two owner-held accounts on that Pixel matched a hash, completed typing vote 2 of 2, proposed and blind-confirmed a reading, revealed it and cast accepted sender ballots. Each write followed the owner's review and tap.
  - **Reading (Redmi):** The no-Nano Redmi saved the library, showed **Sender not checked** for sample 2 sent as a real SMS, then paired the owner's originating number locally as **Kopa Bank**. At 17:01 UTC, locked with data and Wi-Fi off and no active network, it received sample 3 as a real SMS and spoke on arrival: the sender name paired on that phone, "Money came in", and the amount in words. As of v0.1.1 the fixed phrase "The other party." is no longer spoken; the counterparty's name is not spoken. Balance, account and reference stayed silent; the slip on screen shows the amount and the counterparty. No model ran on the Redmi. (Evidence ran on v0.1.0, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`.)
  - **Limits:** Teaching used test notifications, not bank messages. Both accounts belong to the owner and ran on one Pixel. The SMS came from the owner's own second phone and its number was paired by hand. The owner observed the locked read; recording that segment failed, and screen recordings carry no audio. This does not show a real bank's sender or two independent people. Offline reboot, production Android App Check and native pronunciation remain unverified. [Device record](https://github.com/Ridwannurudeen/marra/blob/main/android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026). A v0.1.1 re-proof on 30 Nov 2026 confirmed the same offline locked-speech behaviour on the same Redmi, with the counterparty phrase dropped; the lock-screen notification title shows the internal format id ("kopa") rather than the display name. [Re-proof record](https://github.com/Ridwannurudeen/marra/blob/main/android/DEVICE-GATES.md#v011-re-proof-30-nov-2026).
- **Only known public words ever leave the phone,** and the deciding code is the same in two languages.

## Testing instructions for judges

No account, password or test credential is needed for these steps. All alert data is invented.

1. **Web, any Chrome:** Open https://marra-aad9c.web.app, choose the offline practice alert and listen. On `71257d4`, three unallowlisted walks failed at `desk` (5/9, HTTP 403), then the unchanged walk passed 9/9 with a temporary, disclosed IP allowlist; the `7336731` 9/9 is historical ([hosted report](https://github.com/Ridwannurudeen/marra/blob/main/docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026)). To try on-device teaching in the web desk, use a Chrome build and device that support the built-in model, and turn on "Gemma 4 for Built-in AI" in `chrome://flags`.
2. **Android:** download the signed `sideloadRelease` APK from [marra-v0.1.1-sideload.apk](https://github.com/Ridwannurudeen/marra/releases/download/v0.1.1/marra-v0.1.1-sideload.apk) (release [v0.1.1](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.1)), SHA-256 `f128ee106b831f0b6383fa22b9a68ef65eb0590e845c06f2e0456007da03ab42`, versionCode 2, same signer as 0.1.0 (installs over it), and install it outside Play. It is a sideload build because Google Play restricts `RECEIVE_SMS`, and a real SMS preserves its originating address. In Setup, use **Allow alerts, SMS and speech** and **Open alert access**; notification access must be on. Check both again after replacing an earlier APK. On a fresh install, **Only after unlock** is off: Marra speaks on arrival, including while locked. The speaker button replays. Open Practice to hear the practice alert. On Xiaomi or HyperOS phones, allow Background autostart for Marra (Security app, Background autostart) and set its Battery saver to No restrictions. Teaching needs a phone where Gemini Nano reports available, and a Google sign-in.
3. **Switched off on purpose:** the cloud "explain an unknown alert" step, because 0/25 live; a blanks-only request often cannot carry the kind (see [the measured cause](#challenges-we-ran-into)). An unknown alert shows only its local marker preview.

Source: https://github.com/Ridwannurudeen/marra. The full walk is in the [judge guide](https://github.com/Ridwannurudeen/marra/blob/main/docs/JUDGE-RUN.md). Demo film: `[PENDING: film link]`.

## Measured on alerts we never saw

Field copy is the step where Nano copies an alert's values (amount, balance, sender and so on) on the phone, so that code can blank them out of the template. We measured it on single synthetic alerts, through the same app code teaching uses, on a Pixel 10 Pro XL with Gemini Nano.

- **Blind test, scored once.** 65 English and French alerts were hashed before any tuning, kept from everyone building the app, and scored once on the clean `96f7ef6` build (28 Nov 2026): **427 of 528 labelled fields exact. English 287/354 (81.1%), French 140/174 (80.5%).**
- **Where the misses came from.** English missed 67 fields: 55 on six alerts where the on-device model returned an error (code 11) and nothing was extracted, and 12 wrong values the code accepted. French missed 34: 20 on two alerts with the same error, 8 on one alert the code refused as not a bank alert, and 6 wrong values accepted. Six one-time-code alerts were refused on purpose, as designed, and carry no labelled fields.
- **Development set.** On the set we developed against (121 synthetic alerts in eight languages): English 376/422 (89.1%), French 187/206 (90.8%). 30 of 30 non-alert messages were refused.
- **The line we fixed in advance.** Before the first run we fixed a bar of 90% of labelled fields in each language, with refused alerts scoring zero. Neither language clears it on both sets, so we claim it for neither. We never changed prompts or labels to chase it.

## Limits

- The public library holds shapes for an invented bank only. The contest rules bar third-party logos and trademarks from the video; an invented bank keeps them out of the whole submission. A real bank's shape should be confirmed by two of its own customers.
- The real SMS came from our own second phone, paired by hand on the reader. Bank sender IDs and short codes are bound for everyone by two accounts and need no pairing; that path is not yet shown on a device.
- Teaching used labelled test notifications, not bank messages.
- Both confirming accounts were ours, and both ran on one Pixel. This does not show two independent people.
- The cloud step for untaught alerts is off.
- Field copy missed our 90% bar on the blind set (English 81.1%, French 80.5%). We claim it for neither language.
- Spoken output is English only. French is taught and matched; its voice waits for a native reviewer.
- Native pronunciation of the English voice has not been reviewed.
- After a restart, Marra reads alerts offline only once the phone has been unlocked once; before that first unlock Android does not let it run.
- Not verified: production Android App Check. App Check enforcement is off.

## How we built it

- **One engine, two languages, in exact parity.** The template engine exists in TypeScript (web) and Kotlin (Android). Shared vectors and a seeded differential cross-check keep them identical: 190,751 paired cases across 91 APIs, plus 2,028 compact-JSON cases, with 0 differences on their common domain (29 Nov 2026, commit `0d0b92c`).
- **The model never decides privacy.** An early design asked Nano to audit which words were personal. On the device it over-flagged, contradicted itself and missed names, so we removed every model audit and made the public-word decision deterministic code.
- **The model never writes wording.** Readings are composed by code from a single kind token, and fee treatment is code-decided.
- **Evidence before claims.** Every device gate writes a receipt with the SDK's reported source per call, the model version and the exact sampling settings. Release builds take reviewed receipts, and a feature with no passing receipt ships closed.
- **Tests (29 Nov 2026):** engine TS 13,420 pass; engine Kotlin 16,966 pass; web 1,445 pass with 13 private-corpus skips; Rules source checks 11 pass; seed source checks 224 pass. The documented Android command, `./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest --dependency-verification=strict --console=plain`, exited 0 on the owner's Windows 11 machine with JDK 21.0.13: app 573 tests, 1 skipped, 0 failures; protocol 80 passed. Private P1 sources were present, so the private-source checks ran; on a public clone they skip by design. A standalone rerun of the P1 source-fixture guard passed 7 tests with 1 private-input skip. See the [test table](https://github.com/Ridwannurudeen/marra/blob/main/README.md#tests-29-nov-2026) for current results and historical emulator records.

## Challenges we ran into

- **The first run missed the bar, and we kept the record.** On 25 Nov 2026 (app APK SHA-256 `62276878014E5C3A7223893945B72EB567D251FA32F8535A793D74F80472CCDF`) the development set scored English 316/422 (74.9%) and French 168/206 (81.6%). A deterministic host replay feeds recorded model answers back through the app's code; at commit `3ad2b46` it reproduced that run field by field. Four code-only changes, with prompts byte-identical, took the replay to English 376/422 and French 187/206, and a fresh device run on `96f7ef6` matched it exactly. On the blind set, a replay at each change showed the first added 63 fields, the second one, and the last two (11 English fields on the development set) none; no change lost a blind field.
- **On-device structured output has sharp edges.** A root array schema throws on the device, and a schema built at runtime fails with a class-not-found error; only an object root from a compile-time `@Generable` class works. We found both on the Pixel.
- **The model was wrong about fees.** On one reading run on 28 Nov, Nano chose the right kind but the wrong fee treatment. We stopped asking it: code now decides, and the reader says "not confirmed" when the alert does not say.
- **AICore BUSY.** Two reading gate runs completed all 130 readings on the device, then an entropy probe was refused with BUSY, so both receipts are kept as fails. We added a bounded retry for the probes only, declared in the receipt before the run (code 9, at most three retries, 15 s, 60 s and 240 s waits), and the next run passed all 130 readings and 20 probes. The release receipt is a full pass on the clean `96f7ef6` build (29 Nov 2026, `B18A95AB…9D6B`, two BUSY probe attempts retried), and it seeded the model manifest.
- **We tested the cloud fallback live, and the test told us to keep it off.** We built the hybrid path end to end and ran it on the judged project: one `PREFER_ON_DEVICE` request per case from Chrome with no on-device model, a real App Check exchange each time, 25 of 25 requests byte-identical to the pinned envelope, from a private capture harness on the judged origins (29 Nov 2026, 10:11 to 10:16 UTC, commit `7336731`), not from the shipped reader: 24 valid answers observed `IN_CLOUD`, one response that failed validation, 0 leaked name or number tokens. All 24 were `unknown`, so it scored 0/25; the gate needs 25 in-cloud and at least 20 correct. No prompt was tuned against the cases. The capture shows the main reason. To keep names private, an alert nobody has taught leaves the phone only as blanks, so "OUT to" and "IN from" become the same bytes. A blanks-only request often cannot carry the kind: 4 of its 10 distinct requests carry both a debit and a credit label, so even a perfect guesser could score at most 21/25, one above the 20/25 gate, and a constant answer scores 17/25. It scored 0, so the lane ships closed. We did not send more of the alert to make the model pass. Along the way this work fixed a real defect: the response schema's `slots` array cap of 256 made every request fail with HTTP 400, so commit `7336731` removed the cap while the client validator still enforces the exact slot count.

## What we learned

- On-device models are good at meaning and unreliable at exact characters. The best split gives the model a tiny, closed choice and lets code own every character.
- Determinism has to be measured, not assumed: fresh sessions, identical digests and an entropy probe that proves the settings matter.
- Honest gates are a design tool. Fixing the accuracy bar before the first run told us exactly where code should take over.

## What's next

- Repeat the teaching and reading confirmation with two independent people; read alerts before the first unlock after a restart, and verify production Android App Check. The 29 Nov chain used two owner-held accounts on one Pixel and a hand-paired owner number on the Redmi.
- Lift field-copy accuracy on unseen alerts, starting with the on-device error that cost most blind-test misses: the blind set sits eight to ten points below the development set, so the next gains must come from new evidence, not from tuning to the cases we have.
- Move the cloud model to a second opinion on templates two accounts have already revealed (the blank roles of a public template), measured on a sealed set first. A single untaught message cannot carry its own kind to the cloud without breaking the privacy rule.
- Accept mixed-case and spaced sender IDs, so more real banks' alphanumeric senders can be bound publicly.
- Speak the counterparty's name through a confirmed offline platform voice, behind a helper switch.
- Spoken French after a native speaker's review. French alerts are taught and matched on the device today; spoken French awaits native review.
- Field trials with a partner who works with people who cannot read their alerts.

## Known issues

- **Sign in with Google** keeps that label after successful sign-in, so users cannot see they are signed in. This is not fixed in this APK.
- After the signed APK replaced an earlier build, the Redmi had lost notification access and Marra's notifications were off. The owner re-enabled them from Setup.

## Images and video for the submission (production notes)

Every alert in the repository, the tests and the film is invented. That keeps real balances and names off screen. The contest rules bar third-party logos and trademarks from the video; an invented bank keeps them out of the whole submission.

Five image captions:

1. The reader slip, money came in, with the amount in large type and the balance kept off the locked screen.
2. The secret-code slip: a one-time-code alert shows the fixed "Secret code. Tell no one." message, and the code itself is never shown or spoken.
3. "What leaves this phone": the hash sheet that replaces an alert's wording and values before anything is shared.
4. One diagram: teach on the device, publish a hash, a second account confirms, the library syncs, and a phone with no model reads offline.
5. The evidence card, with each device-gate result named against its build and date.

YouTube title: "Marra: a locked, offline phone reads a money alert aloud (#BuildHybridAI)"

YouTube description: "A locked, offline phone reads a bank alert aloud, because a different phone learned its shape privately, once. Site: https://marra-aad9c.web.app. Source and signed APK: https://github.com/Ridwannurudeen/marra. All alert data is invented."

## Built during the submission period

Development began on 21 Nov 2026 in a private repository with 92 commits; its first commit was at 2026-11-21 13:21 +0100. Commit hashes cited throughout these documents refer to that private development history, which the owner can make available to the organisers on request. This public repository is a single snapshot of the private history, plus later documentation commits. Earlier spike code was written in the same period before the product code: benchmark and Rules experiments, including the source cases and scorer used to derive the P1 fixtures, held privately by the owner. The published work includes the TypeScript and Kotlin engines, the Android app, the web desk and reader, Firestore Rules, tests and public-safe device records. Third-party work includes package-managed libraries and bundled Unicode data, Andika fonts and Gradle wrapper files, covered in the [third-party notices](https://github.com/Ridwannurudeen/marra/blob/main/THIRD_PARTY_NOTICES.md).
