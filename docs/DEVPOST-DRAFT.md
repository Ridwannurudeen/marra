# Marra

Platforms: **Android** and **Web (Chrome)**.

---

## Inspiration

There were 2.3 billion registered mobile-money accounts (593 million active) in 2025, about 1.2 billion of them in Sub-Saharan Africa (GSMA, State of the Industry Report on Mobile Money 2026). 739 million adults lack basic literacy (UNESCO, International Literacy Day 2025 fact sheet). In GSMA's 2025 consumer survey, 43% of Ethiopian women and 34% of Bangladeshi women who knew of mobile money named literacy as a barrier.

The money arrives with a text message. For someone who cannot read it, every alert means handing the phone to another person and showing them the balance. We wanted that person to hear their own alert, privately, on a cheap phone, with nothing sent anywhere.

The obvious design sends each SMS to a cloud model. That leaks the most private text a person receives. Marra goes the other way: a capable phone learns the *shape* of a bank's alert on the device, and only that shape, with no values, is ever shared.

## What it does

Marra reads bank and mobile-money SMS alerts aloud for people who cannot read them.

1. **Teach on the device.** A helper with a Gemini Nano phone picks four of their own alerts of one kind. Nano classifies the alert, types its blanks and copies its fields, all on the phone. Code, not the model, decides which words may be kept: only words on a fixed list of 146 English and French public words, complete discriminator phrases, or a verified institution name. Everything else becomes a blank. A copied personal value vetoes the template.
2. **Two accounts must agree.** The first account publishes only a hash. The wording is revealed only when a second, separate Google account arrives at the same hash. Firestore Rules enforce this quorum. Firestore Rules check that the two accounts differ, not that two different people hold them: one person with two Google accounts could agree with themselves and lock a wrong meaning. Even then the alert text and its values never leave any phone, and an admin purge removes the template.
3. **Agree what it means, on the device.** Nano picks one kind token (debit, credit, reversal and so on) from a set that code has already narrowed from the template's typing. Code composes the spoken steps. Fee treatment is decided by code; when an alert shows a fee but not whether it was added or included, Marra says so ("not confirmed") instead of guessing.
4. **Read with no model.** Any phone, including one with no model at all, downloads the confirmed library and reads matching alerts aloud offline, with deterministic matching and 0 model calls once a template is confirmed. Balances and one-time codes are never spoken. A template is installed for reading only once its reading is confirmed. The reading gate passed on the Pixel on 29 Nov 2026 and the model manifest is seeded; a full propose, confirm and reveal on the judged project is not yet shown. The built-in practice alert shows the reader today.
5. **Explain an unknown alert (switched off in the submitted build).** For a shape nobody has taught, the client can send only blank markers (`{WORD}`, `{CAPS}`, `{NUM}`), after spoken consent, as one hybrid request. This is the apps' cloud model path. Its live B2 capture scored 0/25 correct kinds with 0 leaked name or number tokens, so the accuracy gate keeps it closed. Separate build-time voice tools also use cloud Firebase AI Logic.

## How we use Firebase AI Logic

All model inference goes through Firebase AI Logic: `firebase-ai` with `firebase-ai-ondevice` on Android (Firebase BoM 35.2.0, on-device 16.0.0-beta08), and the Firebase JS SDK 13.4.0 with Chrome's built-in model on the web. Each job has its own model instance and its own inference mode. The SDK's reported inference source is checked on every call, and a teaching or reading response that did not come from the phone is thrown away.

### Hybrid mode table

| Feature | Platform | Inference mode | What the model sees | Status in the submitted build |
| --- | --- | --- | --- | --- |
| Teach a template (category, blank typing, field copy) | Android, web desk | `ONLY_ON_DEVICE` (Gemini Nano; Chrome built-in model on web) | The helper's own alerts, on their device only | On. Pixel teaching gate passed 5/6 on the clean `96f7ef6` build, 28 to 29 Nov 2026 (receipt `FFF1DF38…BB72`). Field-copy accuracy on single alerts is measured below |
| Propose a reading (pick one kind token) | Android | `ONLY_ON_DEVICE`, two fresh sessions that must agree | The value-free public template and its locked typing | Gate passed on the Pixel, 29 Nov 2026 (receipt `B18A95AB…9D6B`); model manifest seeded |
| Read a confirmed alert aloud | Android, web | No model | Nothing | On. New templates reach readers once their reading is confirmed; the practice alert works now |
| Explain an unknown alert | Android, web | `PREFER_ON_DEVICE`; cloud model `gemini-3.5-flash-lite` on web when no Nano | Blank markers only, after spoken consent | Off: B2 capture failed its accuracy gate (0/25) |
| Generate public voice review audio | Separate build-time tool | Cloud Firebase AI Logic with `GoogleAIBackend`, audio output | Fixed synthetic phrases and amounts, never reader alerts | Successful live WAV call recorded; human pronunciation review remains required |

The hybrid split is the product, not a fallback. The expensive, private work (learning a shape from real alerts) needs Nano and never leaves the phone. The everyday work (hearing an alert) needs no model at all, so the people who most need Marra, on the cheapest phones, are served by the work of people with capable ones.

### What works without each half

- **With no Nano:** a phone still reads every confirmed alert and the practice alert aloud, offline. It cannot teach or propose a reading; both refuse.
- **With no cloud:** a Nano phone still prepares a template on the device, and any phone still reads from its cached library. Reading generation also runs on the device but first needs the model manifest from Firestore. Nothing new can be shared, confirmed or synced, because the hash, the quorum and the library live in Firestore.
- In the submitted apps, the active cloud services are Firestore, Auth, App Check and Remote Config. The cloud model path was built and live-tested with 0 leaked name or number tokens, but failed its accuracy gate and stays off. The separate voice tools generate review audio through cloud Firebase AI Logic. The [privacy rule](https://github.com/Ridwannurudeen/marra/blob/main/docs/SPEC-template.md#11-unknown-alert-shape-and-inference-jobs) holds: we do not expose more of an alert to make the model pass.

### Other Firebase products

- **App Check:** Play Integrity on the Android release build, reCAPTCHA Enterprise on the web. The reader's Enterprise token exchange was observed on 29 Nov 2026. This proves provider operation, not enforcement. Current Console enforcement for AI Logic and Firestore has not been verified. The historical M7 decision allows Firestore enforcement to remain off if the cheap-phone production read fails. Enforcement on the judged project: `[PENDING: App Check enforcement on judged project]`.
- **Firestore with Security Rules:** commit, then reveal; two separate Google accounts per template; separate votes on what each blank means; blind reading confirmation. The Rules source with LF SHA-256 `6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822` (later committed as `7d513f6`, merged in `c09859d`) was deployed Rules-only to `marra-aad9c` on 29 Nov 2026 at about 09:03 UTC. [Test record](https://github.com/Ridwannurudeen/marra/blob/main/firebase/RESULTS.md).
- **Authentication:** Google sign-in for helpers, so that two confirmations come from two separate accounts.
- **Remote Config:** a contributions kill switch and a blocked-sender list.

## How we built it

- **One engine, two languages, in exact parity.** The template engine exists in TypeScript (web) and Kotlin (Android). Shared vectors and a seeded differential cross-check keep them identical: 190,751 paired cases across 91 APIs, plus 2,028 compact-JSON cases, with 0 differences on their common domain (29 Nov 2026, commit `0d0b92c`).
- **The model never decides privacy.** An early design asked Nano to audit which words were personal. On the device it over-flagged, contradicted itself and missed names, so we removed every model audit and made the public-word decision deterministic code.
- **The model never writes wording.** Readings are composed by code from a single kind token, and fee treatment is code-decided.
- **Evidence before claims.** Every device gate writes a receipt with the SDK's reported source per call, the model version and the exact sampling settings. Release builds take reviewed receipts, and a feature with no passing receipt ships closed.
- **Tests (29 Nov 2026):** engine TS 13,420 pass; engine Kotlin 16,966 pass; web 1,445 pass with 13 private-corpus skips; Rules source checks 11 pass; seed source checks 224 pass. The documented Android command, `./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest --dependency-verification=strict --console=plain`, exited 0 on the owner's Windows 11 machine with JDK 21.0.13: app 573 tests, 1 skipped, 0 failures; protocol 80 passed. Private P1 sources were present, so the private-source checks ran; on a public clone they skip by design. A standalone rerun of the P1 source-fixture guard passed 7 tests with 1 private-input skip. See the [test table](https://github.com/Ridwannurudeen/marra/blob/main/README.md#tests-29-nov-2026) for current results and historical emulator records.

## Measured on alerts we never saw

Field copy is the step where Nano copies an alert's values (amount, balance, sender and so on) on the phone, so that code can blank them out of the template. We measured it on single synthetic alerts, through the same app code teaching uses, on a Pixel 10 Pro XL with Gemini Nano.

- **Blind test, scored once.** 65 English and French alerts were hashed before any tuning, kept from everyone building the app, and scored once on the clean `96f7ef6` build (28 Nov 2026): **427 of 528 labelled fields exact. English 287/354 (81.1%), French 140/174 (80.5%).**
- **Where the misses came from.** English missed 67 fields: 55 on six alerts where the on-device model returned an error (code 11) and nothing was extracted, and 12 wrong values the code accepted. French missed 34: 20 on two alerts with the same error, 8 on one alert the code refused as not a bank alert, and 6 wrong values accepted. Six one-time-code alerts were refused on purpose, as designed, and carry no labelled fields.
- **Development set.** On the set we developed against (121 synthetic alerts in eight languages): English 376/422 (89.1%), French 187/206 (90.8%). 30 of 30 non-alert messages were refused.
- **The line we fixed in advance.** Before the first run we fixed a bar of 90% of labelled fields in each language, with refused alerts scoring zero. Neither language clears it on both sets, so we claim it for neither. We never changed prompts or labels to chase it.

## Challenges we ran into

- **The first run missed the bar, and we kept the record.** On 25 Nov 2026 (app APK SHA-256 `62276878014E5C3A7223893945B72EB567D251FA32F8535A793D74F80472CCDF`) the development set scored English 316/422 (74.9%) and French 168/206 (81.6%). A deterministic host replay feeds recorded model answers back through the app's code; at commit `3ad2b46` it reproduced that run field by field. Four code-only changes, with prompts byte-identical, took the replay to English 376/422 and French 187/206, and a fresh device run on `96f7ef6` matched it exactly. On the blind set, a replay at each change showed the first added 63 fields, the second one, and the last two (11 English fields on the development set) none; no change lost a blind field.
- **On-device structured output has sharp edges.** A root array schema throws on the device, and a schema built at runtime fails with a class-not-found error; only an object root from a compile-time `@Generable` class works. We found both on the Pixel.
- **The model was wrong about fees.** On one reading run on 28 Nov, Nano chose the right kind but the wrong fee treatment. We stopped asking it: code now decides, and the reader says "not confirmed" when the alert does not say.
- **AICore BUSY.** Two reading gate runs completed all 130 readings on the device, then an entropy probe was refused with BUSY, so both receipts are kept as fails. We added a bounded retry for the probes only, declared in the receipt before the run (code 9, at most three retries, 15 s, 60 s and 240 s waits), and the next run passed all 130 readings and 20 probes. The release receipt is a full pass on the clean `96f7ef6` build (29 Nov 2026, `B18A95AB…9D6B`, two BUSY probe attempts retried), and it seeded the model manifest.
- **The cloud path failed its accuracy gate.** On 29 Nov 2026, 10:11 to 10:16 UTC, commit `7336731`, 24 of 25 fictional cases returned valid decisions observed as in-cloud from `gemini-3.5-flash-lite`; one response failed validation. All 24 valid decisions were `unknown`, giving 0/25 correct kinds, with 0 leaked name tokens and 0 leaked number tokens. The gate needs 25 in-cloud and at least 20 correct, so the path stays off without weakening privacy. No prompt was tuned against the cases. The same work fixed a real defect: the response schema's `slots` array cap of 256 made every request fail with HTTP 400 ("The specified schema produces a constraint that has too many states for serving"). Commit `7336731` removed the cap; the client validator still enforces the exact slot count.

## Accomplishments that we're proud of

- **Teaching on a real phone, privately:** 5 of 6 alert sets taught on the Pixel, with every passing template clear of the fixture's personal values. First on 25 Nov 2026 (APK `37A54D2C…`), which depended on a special case for one routing phrase; that was replaced by a bounded rule, and the gate passed 5/6 again on 28 Nov and on the clean `96f7ef6` build on 28 to 29 Nov (receipt `FFF1DF38…BB72`). The sixth set (a Vezqari debit) is refused during typing each time, so its privacy result is unmeasured.
- **Reading gate:** 13 cases × 10 fresh sessions, all 130 readings `ON_DEVICE` with one identical digest per case, plus 20 entropy probes (one output at temperature 0, ten at temperature 1). Full pass on 29 Nov 2026, receipt SHA-256 `B18A95AB…9D6B`, fixture `AD071A7F…5543`.
- **A cheap phone, offline:** on 25 Nov 2026 a Redmi with Wi-Fi and mobile data off spoke the practice amount and kept the balance silent (sideload debug APK `01C71F23…`). A real SMS with sender proof is still to be shown `[PENDING: P4 real SMS]`.
- **Only known public words ever leave the phone,** and the deciding code is the same in two languages.

## What we learned

- On-device models are good at meaning and unreliable at exact characters. The best split gives the model a tiny, closed choice and lets code own every character.
- Determinism has to be measured, not assumed: fresh sessions, identical digests and an entropy probe that proves the settings matter.
- Honest gates are a design tool. Fixing the accuracy bar before the first run told us exactly where code should take over.

## What's next

- Show a full propose, confirm and reveal of a reading on the judged project.
- Lift field-copy accuracy on unseen alerts, starting with the on-device error that cost most blind-test misses: the blind set sits eight to ten points below the development set, so the next gains must come from new evidence, not from tuning to the cases we have.
- Find a privacy-preserving signal that lets the cloud model classify unknown shapes, then re-run B2 under the same privacy and accuracy gates.
- Spoken French after a native speaker's review. French alerts are taught and matched on the device today; spoken French awaits native review.
- Field trials with a partner who works with people who cannot read their alerts.

## Testing instructions for judges

No account, password or test credential is needed for these steps. All alert data is invented.

1. **Web, any Chrome:** open https://marra-aad9c.web.app. The live provided-URL `npm run test:judge` walk passed 9/9 with all 18 counters zero ([hosted walk report](https://github.com/Ridwannurudeen/marra/blob/main/docs/HOSTED-JUDGE-REPORT.md#first-live-hosted-walk-29-nov-2026)). The live walk was measured on the 29 Nov deployment; redeploying this public tree with its added anti-framing headers and a fresh walk is pending [PENDING: redeploy and re-walk from the public commit]. The first screen is a guided first step. Choose the offline practice alert and listen. To try on-device teaching in the web desk, use a Chrome build and device that support the built-in model, and turn on "Gemma 4 for Built-in AI" in `chrome://flags`.
2. **Android:** download the signed `sideloadRelease` APK from `[PENDING: signed APK link and SHA-256]` and install it outside Play. It is a sideload build because Google Play restricts `RECEIVE_SMS`, and a real SMS is the only alert source that proves who sent it. Open Setup, then Practice, to hear the practice alert. Teaching needs a phone where Gemini Nano reports available, and a Google sign-in.
3. **Switched off on purpose:** the cloud "explain an unknown alert" step. An unknown alert shows only its local marker preview.

Source: https://github.com/Ridwannurudeen/marra. The full walk is in the [judge guide](https://github.com/Ridwannurudeen/marra/blob/main/docs/JUDGE-RUN.md). Demo film: `[PENDING: film link]`.

## Built during the submission period

Development began on 21 Nov 2026 in a private repository with 92 commits; its first commit was at 2026-11-21 13:21 +0100. Commit hashes cited throughout these documents refer to that private development history, which the owner can make available to the organisers on request. This public repository is a single snapshot of it. Earlier spike code was written in the same period before the product code: benchmark and Rules experiments, including the source cases and scorer used to derive the P1 fixtures, held privately by the owner. The published work includes the TypeScript and Kotlin engines, the Android app, the web desk and reader, Firestore Rules, tests and public-safe device records. Third-party work includes package-managed libraries and bundled Unicode data, Andika fonts and Gradle wrapper files, covered in the [third-party notices](https://github.com/Ridwannurudeen/marra/blob/main/THIRD_PARTY_NOTICES.md).
