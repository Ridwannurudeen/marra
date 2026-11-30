# Marra (مَرَّة)

Marra reads bank and mobile-money SMS alerts aloud for people who cannot read them.

**Hybrid as a routing policy you can inspect.** Marra enforces where each kind of data may go. Private alert text goes only to Gemini Nano on the device (`ONLY_ON_DEVICE`), or the request is refused. Shared structure, a wording with blanks and its hash, goes to Firebase in the cloud, and made-up public samples go to the cloud model (`PREFER_IN_CLOUD`). Reading needs no model at all. Every outbound request is shown before it leaves, byte for byte (**What leaves this phone**, **What the cloud received**), so the routing is something you can check, not a promise.

The reader is deterministic code with 0 model calls, which is why a cheap Redmi with no AI reads alerts aloud offline. The Pixel teaches once; it is not the point.

A phone that has Gemini Nano learns the shape of an alert once, on the device, through Firebase AI Logic, from the helper's own messages, and shares only a fixed wording with blanks. A second, separate Google account confirms the same shape blind. After that any phone, including a cheap one with no model, reads matching alerts aloud offline once their sender is bound, with deterministic matching and 0 model calls. The alert text and its values never leave a phone.

Money alerts only today. The teach-once mechanism is not bank-specific; each new kind needs its own phrases and device gate. Health messages are refused by design; the plan is a private, unshared, tap-to-hear lane. To hear an alert the reader does nothing; a helper sets the phone up once.

**What is demonstrated.** Teaching on a Pixel (5 of 6 alert sets in the release gate run, all 33 calls reported `ON_DEVICE`). A two-account, hash-first confirmation enforced by Firestore Rules. A real SMS read aloud on a locked phone with Wi-Fi and mobile data off and no model, observed by the owner.

Entry for Google's #BuildHybridAI hackathon. Firebase cloud services (Firestore, Auth, App Check, Remote Config) share confirmed templates; the cloud model calls are the public-sample teaching lane in the web desk (made-up public samples only) and a separate build-time voice tool. Licence: [Apache-2.0](LICENSE). [Third-party notices](THIRD_PARTY_NOTICES.md). [Privacy policy](web/public/privacy-policy.html).

### Try it in one minute

Open Teach (https://marra-aad9c.web.app/teacher), and under **Teach from a public sample** choose **Zunvella credit alerts** in **Public sample set**. Press **Teach this sample**, wait for **Public sample draft**, then expand **What the cloud received**. No account, no flags, no APK. Firebase AI Logic runs these invented public samples with `PREFER_IN_CLOUD`, so the page says **Public sample sent to the cloud model** on any computer, with or without Gemini Nano; Nano is used only if the cloud cannot be reached. Private SMS teaching stays on the device (`ONLY_ON_DEVICE`), and everyday reading needs no model at all.

This public-sample lane is not the old "cloud fallback for untaught alerts" experiment (B2). That one sent blank markers of an untaught private alert to a cloud model to guess its kind, scored 0 of 25, and stays off. The public-sample lane sends only made-up sample text that is already public. Limits: the bank and every alert are invented; sharing the draft needs a second account, and two accounts are not two independent users; a paired sender is a local choice on one phone, not proof of payment.

| For judges | Link |
| --- | --- |
| Hosted reader and teaching desk | **https://marra-aad9c.web.app** |
| Signed Android APK (`sideloadRelease`) | **[marra-v0.1.3-sideload.apk](https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk) (release [v0.1.3](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3)) (SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`, versionCode 4, same signer as 0.1.0; installs over it)** |
| Demo film | **https://youtu.be/YVc0eM-HqnE** |

This repository is a single snapshot of the private history, plus later documentation commits. Private development began on 21 Nov 2026 (92 commits); see [Development and third-party work](#development-and-third-party-work).

### Judge quick start

This lists only what works in the judged build today. The full walk, with what each step proves, is in [docs/JUDGE-RUN.md](docs/JUDGE-RUN.md).

1. **Web, any Chrome.** Open **https://marra-aad9c.web.app**. The first screen is a guided first step. Choose the offline practice alert: the deterministic reader reads it aloud, with no model in the reading path. Ordinary signed-in desktop Chrome completed the App Check exchange (HTTP 200, 29 Nov about 16:05 UTC). Our automated headless walk failed three times at `desk` (5/9, HTTP 403), most likely because reCAPTCHA Enterprise scores headless Chrome low; it passed 9/9 only under a temporary, disclosed IP allowlist, since removed, which does not show a real judge's browser score. App Check enforcement is not verified service by service; on 30 Nov the Firebase AI Logic endpoint refused calls whose App Check token was invalid. [Hosted report](docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026).
2. **Web, on-device Firebase AI Logic.** On a Chrome build and device that support the built-in model, enable **Gemma 4 for Built-in AI** in `chrome://flags`, restart Chrome, then open **https://marra-aad9c.web.app/teacher**. Download the model if prompted. Under **Read one**, paste `Kopa Bank debit NGN 8400 to Qelvorie balance NGN 24000 end` and choose **Analyze**. This invented alert exercises field copy on the device. Inspect the observed `ON_DEVICE` source and the outbound byte ledger. It does not publish a template or establish a sender.
3. **Android.** Install **[marra-v0.1.3-sideload.apk](https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk) (release [v0.1.3](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3))** (SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`, versionCode 4, same signer as 0.1.0; installs over it) outside Play (why: see [Why the judge APK is `sideloadRelease`](#why-the-judge-apk-is-sideloadrelease)). In Setup, use **Allow alerts, SMS and speech** and **Open alert access**; notification access must be on. Check both again after replacing an earlier APK. On a fresh install, **As soon as an alert arrives, even when locked** is selected, not **Only after I unlock**: Marra speaks on arrival, including while locked. The speaker button replays. Open Practice to hear the practice alert. Teaching needs a phone where Gemini Nano reports available. On many brands the system stops closed apps, so Setup adds a step **5. Keep Marra awake** (Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei or Honor). Follow it: tap **Open Marra's app page** and, on Xiaomi, Redmi or Poco, also **Open the autostart list**, then turn on Autostart (or Background autostart) for Marra and set its Battery saver to No restrictions. Without it, the system will not start Marra for an SMS that arrives while the app is closed. Android will ask you to allow installs from your browser, and Play Protect may offer a scan; both are expected for an app installed outside Play. On Android 13 and later, a browser-installed APK can also show a **Restricted setting** warning; open Marra's App info, tap the three dots, then choose **Allow restricted settings**. A bank that sends from a sender ID or short code is bound for everyone once two accounts confirm it, so readers pair nothing; only a sender that is a phone number has to be paired on the phone, because a phone number cannot vouch for a bank.
4. **What is switched off, on purpose.** The cloud "explain an unknown alert" step stays closed because its live cloud test leaked nothing (0 name, 0 number tokens) but scored 0/25 on accuracy (a blanks-only request often cannot carry the kind; see [the measured cause](#hybrid-ledger-what-works-without-each-half)). (The on-device reading gate passed on 29 Nov 2026; the signed APK then completed proposal, blind confirmation and reveal on the judged project using two owner-held accounts on one Pixel.) Both are explained in the [hybrid ledger](#hybrid-ledger-what-works-without-each-half). An unknown alert shows only its local marker preview.

No account, password or test credential is needed for practice, private field copy or the local marker preview. Sharing a template requires Google sign-in.

**Hear a real SMS read aloud (two Android phones, about five minutes) (tested 30 Nov 2026 on v0.1.3: an SMS from a second phone, paired as the sender, was read aloud on a locked phone with Wi-Fi and mobile data off).** No account needed.

No second phone? Send the sample text to your own number from the same phone; the steps below are otherwise the same. We have not dry-run this one-phone path.

1. On the reader phone, install the APK and open Marra. In Setup choose **Allow alerts, SMS and speech**, then **Open alert access** and turn Marra on. On Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei or Honor phones, also complete Setup step **5. Keep Marra awake**: tap **Open Marra's app page** and, on Xiaomi, Redmi or Poco, also **Open the autostart list**, then turn on Autostart (or Background autostart) for Marra and set its Battery saver to No restrictions.
2. In Setup choose **Get the alert library** and wait for a 'Library saved' message.
3. From the other phone (or, with one phone, to your own number on the same phone), send this as an SMS: `Kopa Bank Alert: Acct: XX4821 | Amt: NGN8,400.00 | CR | Desc: TRF FROM TEMPERANCE ADU-WREN | Bal: NGN193,660.55 | Date: 16-11-2026 | Ref: KP88790`. Marra shows "Check this alert. Sender not checked." and does not read it as a bank alert. That is correct for a number it does not know.
4. In Setup the **New sender** card appears at the top, with the note "Banks rarely text from ordinary phone numbers. Pair a number only if you know whose it is." Type `Kopa Bank`, and choose **Pair on this phone**.
5. Turn off Wi-Fi and mobile data and lock the phone. Send: `Kopa Bank Alert: Acct: XX4821 | Amt: NGN62,300.00 | CR | Desc: TRF FROM ZELDEN QUILL-MORROW | Bal: NGN255,960.55 | Date: 17-11-2026 | Ref: KP88923`. Marra speaks the amount.
6. Send each text once. The same text sent again within a day is treated as a duplicate and stays silent.

Keep the language on English; other languages are not spoken yet. These texts are from the public test fixture. All of it is invented.

Firebase AI Logic calls are implemented in the [web teacher](web/src/teacher/firebase.ts), the [Android Nano adapter](android/app/src/main/kotlin/xyz/marra/ai/FirebaseNanoSdk.kt), the gated [unknown-alert adapter](web/src/unknown/firebase.ts) and the separate [voice tool](voice/sdk.mjs).

## Why

- There were 593 million active mobile-money accounts in 2025 ([GSMA, State of the Industry Report on Mobile Money 2026](https://www.gsma.com/sotir/wp-content/plugins/plugin_gsma_sotir/reports/The-State-of-the-Industry-Report-2026_English.pdf)).
- 739 million adults lack basic literacy (2024). Adult literacy in Sub-Saharan Africa was 69% ([UNESCO, International Literacy Day 2025 fact sheet](https://www.unesco.org/sites/default/files/medias/fichiers/2025/09/ild-2025-factsheet.pdf)).
- In GSMA's 2025 consumer survey of adults who knew of mobile money, 43% of Ethiopian women and 34% of Bangladeshi women named literacy as a barrier (same GSMA report, p. 60).

Money movements are often confirmed by an SMS alert. For someone who cannot read it, each alert means asking another person what it says, and so showing them their balance.

## How it works

1. **Teach, on the device.** A helper picks four of their own alerts of one kind. Gemini Nano, called through Firebase AI Logic with `ONLY_ON_DEVICE`, classifies the category, types the blanks and copies the fields. Code, not the model, decides which words the template may keep: a literal survives only if it is on a fixed list of 146 English and French public words, part of a complete discriminator phrase, or part of a verified institution name. A copied personal value vetoes the template. A successful four-sample teach makes six Nano calls. ([AI contract](android/AI-CONTRACT.md), [teaching gate, current contract](android/TEACHING-GATE.md))
2. **Commit, then reveal.** The first account sends only the template hash. The fixed wording becomes readable only when a second, separate Google account confirms the same hash. Contributors vote separately on what each blank means. Firestore Rules check that the two accounts differ, not that two different people hold them: one person with two Google accounts could agree with themselves and lock a wrong meaning. Even then the alert text and its values never leave any phone, and an admin purge removes the template.
3. **Agree what it means, on the device (Android; gate passed 29 Nov 2026).** Before a phone can speak a template, it needs a reading: the ordered steps the reader says. Code first narrows the possible kinds from the template's locked typing, to a set of one to four (for example debit or reversal). Gemini Nano, with `ONLY_ON_DEVICE`, picks one kind token from that set and nothing else. Code then runs a literal-evidence check that must accept the pick, so the model and the code must agree on the kind. Code composes the steps and validates them, so the model writes no wording. A one-choice set is decided by code, though the call and its checks still run. Fee treatment is decided by code, never asked of the model: when an alert shows a fee but not whether it was added or included, the reader says "A fee was charged; whether it was added or included is not confirmed" and does no balance arithmetic. Two fresh on-device sessions must produce the same digest before a reading can be proposed, and a second account confirms it blind before it is revealed. The phone also refuses unless the reported model matches a model manifest that is only enabled from a passing device gate receipt. ([reading gate](#reading-gate-on-the-pixel-passed-29-nov-2026), fee treatment in commit `e4b1b2b`)
4. **Read, with no model.** A reader phone downloads the confirmed library and matches new alerts with the deterministic engine, in exact parity between TypeScript and Kotlin. Reading never waits for a model. Balances and one-time codes are never spoken.
5. **Explain an unknown alert (switched off in this build).** For a shape nobody has taught, the client can send only blank markers (`{WORD}`, `{CAPS}`, `{NUM}`), after a spoken consent, as one `PREFER_ON_DEVICE` request with `gemini-3.5-flash-lite` as the cloud model. This is the apps' cloud model path; a blanks-only request often cannot carry the kind (see [the measured cause](#hybrid-ledger-what-works-without-each-half)). It scored 0/25 live, so the gate keeps it off. The separate voice tools also use cloud Firebase AI Logic. See the hybrid ledger below.

## Hybrid ledger: what works without each half

| Job | Mode | Without Gemini Nano | Without the cloud |
| --- | --- | --- | --- |
| Teach a new template | `ONLY_ON_DEVICE` | Refused. The status check runs before any model is created (tested with a mocked SDK; zero requests not yet confirmed on the cheap phone). | Preparation runs on the device. Sharing the hash, the second-account confirmation and the contributions switch (Remote Config) need a connection. |
| Propose a reading (Android) | `ONLY_ON_DEVICE`, two fresh sessions | Refused: reading actions need STABLE Nano measured as available. | Generation runs on the device. The model manifest, the proposal, the blind confirmation and the reveal are Firestore reads and writes, so they need a connection. The gate passed on 29 Nov 2026 and the model manifest is seeded on both projects. Proposal, blind confirmation and reveal completed on 29 Nov using two owner-held accounts on one Pixel; see [P4](#p4-cheap-phone-offline-29-nov-2026). |
| Read a confirmed alert | No model | Works. This is the point: a cheap phone reads with 0 model calls. A template is installed for reading only with a confirmed reading, so a newly taught template reaches readers only after its reading is confirmed. | Works offline from the cached library, using a local voice or downloaded public recordings. If neither exists, playback stops. |
| Offline practice alert | No model | Works. | Works. A built-in fictional alert, used for the judge quick start. |
| Single-alert field copy (a web desk check; on Android it runs only inside teaching) | `ONLY_ON_DEVICE` | Refused. | Works. |
| Explain an unknown alert | One `PREFER_ON_DEVICE` request, markers only. Off: 0/25 live (measured limit below). | Would fall back to the cloud model. **Switched off in this build.** | Would run on the device where Nano is available. **Switched off in this build.** |
| Teach a public sample (web desk) | `PREFER_IN_CLOUD`; made-up public samples only | Works: the cloud model drafts it. Live receipt, 30 Nov 2026, 21:21 to 21:26 UTC, desktop Chrome with Gemini Nano available, hosted build `51fead2`: 6 of 6 runs (3 credit, 3 debit) produced a draft, and all 45 calls reported the cloud source. Each set gave the same template hash every time (credit `EF3C2B39…CC7A`, debit `126EA162…13FC`). The copied-value veto rejected 3 of 9 cloud answers, and the retry recovered each one. | Nano drafts it if the cloud cannot be reached. |
| Generate public voice review audio (separate build-time tool) | Cloud Firebase AI Logic, `GoogleAIBackend`, audio output | Works without Nano. The tool sends fixed synthetic phrase and amount text, never reader alerts. A successful live WAV call is recorded; human pronunciation review remains required. | Cannot generate new recordings. Existing local voices and reviewed cached public audio remain separate playback choices. |

Honest status of the cloud half:

- B2 failed on 29 Nov 2026: 0/25 correct kinds, so the unknown-alert cloud lane stays disabled under the [spec's utility rule](docs/SPEC-template.md#11-unknown-alert-shape-and-inference-jobs), which never relaxes privacy to meet the threshold. The release approval file `android/release/unknown-b2-approvals.json` stays `{}`, `MARRA_UNKNOWN_B2_SHA256` is unset, and the web companion ships as a single inert page ([companion guide](web/UNKNOWN-COMPANION.md)).
- The cause is measured and reproducible, not a wiring fault. An alert nobody has taught leaves the phone only as blank markers, so a money-in text and a money-out text can become the same bytes. The 25 cases collapse into 10 distinct requests, 4 carrying both a debit and a credit label, and all 25 request bodies reproduce byte for byte. No function of those bytes can score above 21/25, one above the 20/25 gate, and a constant answer scores 17/25. The request also carried no task text, and its schema offers `unknown` when uncertain; those made abstaining likely, but no honest change to them could reliably clear 20/25 from blanks alone. Keeping the lane closed is a limit of the privacy rule. (The 10, 4, 21 and 17 reproduce from the public casebook `web/scripts/unknown-b2-cases.json`; byte-level reproduction of the 25 requests used the owner's private case texts.)
- The live capture ran from 10:11 to 10:16 UTC on commit `7336731`, with 25 fictional cases: 24 valid decisions observed as in-cloud from `gemini-3.5-flash-lite`, one response that failed validation, 0 leaked name tokens and 0 leaked number tokens. All 24 valid decisions were `unknown`; the gate requires 25 in-cloud and at least 20 correct. No prompt was tuned against the cases.
- Comment edits in this public snapshot change `unknownSourceDigest`, so the recorded B2 source bindings for `7336731` do not reproduce from this tree; a new capture must use fresh bindings.
- In the shipped apps, the active cloud services are Firestore and Auth (template sync and quorum), App Check and Remote Config. Private teaching, reading proposals and everyday reading make no cloud model calls; only the web desk's public-sample lane (made-up samples) can. The separate [voice tools](voice/README.md) generate review audio through cloud Firebase AI Logic; their recordings need human review before use.

In one line each: **with no Nano**, a phone still reads every confirmed alert and the practice alert aloud, offline, but it cannot teach or propose a reading. **With no cloud**, a Nano phone still prepares a template on the device, and any phone still reads from its cached library, but nothing new can be shared, confirmed or synced. Reading generation also runs on the device, but it needs the model manifest from Firestore first.

## Languages

- **Spoken output is English only.** The reader speaks English phrases, and in English it says amounts as words (`SPEAK_AMOUNT_WORDS = true` on Android and web). The owner heard an English amount on the Redmi in the 29 Nov offline real-SMS chain; native pronunciation review remains unverified.
- **French scope.** French alerts are taught and matched on the device, and the interface has French text. Spoken French awaits native review: non-English speech needs a reviewed phrasebook from the library, and none has been published, because unreviewed spoken amounts could tell someone the wrong figure. The new French interface text also still needs a native speaker's review.

## Limits

The public library holds shapes for invented banks only, and all alert data in this repository, the tests and the film is invented (for example Kopa Bank, Vezqari, Qelvorie). A real bank's sender is not shown; the real-SMS chain used the owner's own second phone, paired by hand, and two owner-held Google accounts on one Pixel, not two independent people. The cloud "explain an unknown alert" step is built but stays off: its live test leaked nothing (0 name, 0 number tokens) yet classified 0 of 25 correctly. A blanks-only request often cannot carry the kind (see [the measured cause](#hybrid-ledger-what-works-without-each-half)). Field copy missed the 90% bar on the blind set (English 81.1%, French 80.5%), so it is claimed for neither language. Spoken output is English only. After a restart, Marra reads alerts offline once the phone has been unlocked once; before that first unlock Android does not let it run (30 Nov, [record](android/DEVICE-GATES.md#v011-re-proof-30-nov-2026)). Not verified: production Android App Check and native pronunciation review. App Check enforcement is not verified service by service; on 30 Nov the Firebase AI Logic endpoint refused calls whose App Check token was invalid. We set our pass lines before measuring and report the misses here.

## Measured results

Every figure below names its build and date. Anything not measured is marked as such.

### P1: on-device extraction on the Pixel (failed)

**P1 failed on 25 Nov 2026, run finished 17:53 UTC, app APK SHA-256 `62276878014E5C3A7223893945B72EB567D251FA32F8535A793D74F80472CCDF`.** Nano STABLE (`nano-v4-full`) scored all 121 synthetic alerts. The line, fixed before the run, is at least 90% of labelled fields correct in each language separately. A refused or invalid alert earns zero for its labelled fields. The demo languages:

| Language | Alerts scored | Accepted | Correct / labelled fields | Accuracy |
| --- | ---: | ---: | ---: | ---: |
| English | 44 | 37 | 316/422 | 74.88% |
| French | 21 | 19 | 168/206 | 81.55% |

All eight languages missed the line. Of 234 scored SDK calls, 212 returned `ON_DEVICE`; the other 22 ended in SDK errors (19 BUSY, 3 code 11) with unresolved sources. PREVIEW was unavailable. The earlier APK `B9290221…` produced the same eight scores. We will not change the prompts or labels to chase the line. [P1 results](android/P1-RESULTS.md), [aggregate with receipt hashes](android/P1-2026-11-25-62276878-SUMMARY.json)

**Deterministic host replay (28 Nov 2026, commit `3ad2b46`).** A JVM test, [`P1ReplayTest.kt`](android/app/src/test/kotlin/xyz/marra/p1/P1ReplayTest.kt), feeds the model answers recorded on 25 Nov (receipt SHA-256 `EEB26F0D…B1A0`, listed in the aggregate above), including the recorded BUSY retries, back through the app's current extraction code and the frozen scorer. At that commit it reproduced the 25 Nov run exactly: every language score, all 89 accepted and 32 refused cases, and every field. English stays 316/422 and French 168/206. This is a replay of recorded answers, not a new device measurement. It shows the extraction code at `3ad2b46` behaves exactly like the measured APK, and it lets code-only fixes be scored against the same answers. Without the private receipt, this replay test is skipped.

**Code-only lift (28 Nov 2026, prompts byte-identical throughout).** Four code-only levers were scored on that replay, then on the device. Lever 1 (`dd3e5e9`, money profiles from printed currency evidence) and lever 2 (`66bfb0c`, shared extraction spans) took English from 316 to 365 and French from 168 to 187. Lever 3 (`da7d73a`) retries a response-processing failure (code 11) once on a fresh session. Lever 4 (seven rules for masked numbers and copied-field boundaries, final commit `96f7ef6`) took English from 365 to 376, with French unchanged at 187. No lever lost a previously correct field on the replay ([P1 lift report](docs/P1-LIFT-REPORT.md)).

**Device run on the lifted build (Pixel, 28 Nov 2026, 22:58:43 to 23:33:14 UTC).** Clean worktree at `96f7ef6`, production debug APK SHA-256 `B6081309AB913AB2290B6D34B21A557A92826F990B688A8986BC51088DC82DDA`, receipt SHA-256 `B861C4A7…1C18`. All 121 cases completed: **English 376/422 (89.10%), FAIL, four fields short; French 187/206 (90.78%), PASS on this set.** The device matched the replay exactly. The other six languages stay below the line (Swahili 58.38%, Hausa 59.09%, Portuguese 75.29%, Hindi 12.79%, Indonesian 77.38%, Arabic 57.78%). Of 252 SDK calls, 212 returned `ON_DEVICE` and 40 ended in SDK errors with unresolved sources (36 BUSY, 4 code 11); of the 37 retries, the 34 after BUSY succeeded and the 3 after code 11 failed. The negative set (23:33:19 to 23:40:19 UTC, receipt `C16CD62E…A426`) refused 30 of 30.

**Sealed blind set (same APKs, 22:34:20 to 22:48:58 UTC, receipt SHA-256 `B4AC7B1C…3F36`).** 65 English and French cases were written and hashed before the lift (`3e1addc`, [hashes](docs/P1-SEALED-SET.md)), kept away from everyone building it, and scored once: **English 287/354 (81.07%), French 140/174 (80.46%).** Both are below the line. Of 125 SDK calls, 109 returned `ON_DEVICE` and 16 ended in code 11 with unresolved sources; all 8 retries also failed. The decision rule was agreed and written down before the set was opened, in a private run checklist rather than in this repository: a lever that adds a wrong value or breaks a right one on the sealed set is reverted, and 90% is claimed only where both sets reach it. A strict replay of the sealed receipt at the commit before each lever found no lever that lost a sealed field: lever 1 gained 63 fields, lever 2 one, levers 3 and 4 none. Commits before `2cfdcde` used the replay harness from `c375944`, overlaid. Every step replayed the same recorded calls with byte-identical prompts; the cases whose score differed from the device record (9 before lever 1, 1 before lever 2) are exactly the cases those levers improved. No lever was reverted. **We claim the 90% line for neither language:** English fails both sets, and French clears it only on the set the levers were developed against. The sealed cases are not in this repository.

### Teaching gate on the Pixel (passed 5/6)

**25 Nov 2026, app APK SHA-256 `37A54D2C8EB50A6F0D1A45733A5B76CEABBB69DA2D2F246D2FAC7A838BBE9E98`.** In one complete run, five of six alert sets produced templates that passed the fixture's personal-value check. The sixth (a Vezqari debit) was refused during typing, so its privacy result is unmeasured. All eight French account masks were copied exactly. There were 33 generation attempts: 32 returned `ON_DEVICE` and one BUSY response was retried. Passes are not combined across runs. [Teaching gate](android/TEACHING-GATE.md)

Disclosure: that 5/6 depended on a hand-written special case for the phrase `TRF FROM` in both engines. Commit `c06c7ed` (28 Nov 2026) replaced it with a bounded rule for three complete routing prefixes (`TRF FROM`, `TRANSFER FROM`, `VIREMENT DE`). It is not evidence that other banks' phrasing will pass.

**Re-run on 28 Nov 2026, 17:46 to 17:49 UTC, source commit `da7d73a`, production debug APK SHA-256 `4D1720DDFDAB691B80E91E3770346D688B5DE3351B7BF0B705C09CA7703EFDB3`.** Five of six sets passed again, and no set retained a personal value. The Vezqari debit was again refused during typing (`typing:extraction-mismatch`). All 33 generation calls that succeeded returned `ON_DEVICE`. An earlier run that evening ended 4/6 when AICore returned BUSY after a long P1 session; it is kept as a failed receipt, and passes are not combined across runs. The working tree had uncommitted documentation and evidence files when the APK was built, so its source marker ends in `-dirty`. The app source matched the commit.

**Run on the lifted build, 28 Nov 2026 23:50:59 to 29 Nov 00:16:54 UTC, clean commit `96f7ef6`, APK SHA-256 `B6081309…2DDA`, receipt SHA-256 `FFF1DF38…BB72`.** Five of six sets passed (five required), no set retained a personal value, and all 33 calls returned `ON_DEVICE`. The Vezqari debit failed again during typing (`typing:extraction-mismatch`). The run includes one recorded and recovered 23-minute interruption between sets. The teaching receipt does not record the APK hash; the build binding is from the run record.

### Reading gate on the Pixel (passed 29 Nov 2026)

**Release receipt, SHA-256 `B18A95ABE662E9D3EC356710EF4073124FDB46EFC46F6CCD6E0B468327F89D6B`, run 00:52:20 to 00:56:17 UTC on 29 Nov 2026,** on the clean `96f7ef6` build above (APK `B6081309…2DDA` from the run record; the reading receipt does not record the APK hash), fixture `AD071A7F…5543`, the committed file's hash. It passed completely: 130 of 130 readings and 20 of 20 entropy probes `ON_DEVICE` and validated, one output at temperature 0 and ten distinct outputs at temperature 1. Two BUSY probe attempts were retried under the declared policy; readings had no retry. This receipt seeded the model manifest (`gemini-nano-stable-a`, `nano-v4-full`, gate digest as above) on the development and judged projects, and both verify. An attempt at 00:27 UTC stopped after 1.4 s with a background error, because the phone had locked; it ran no model call and is not counted.

The earlier runs on 28 Nov:

**Receipt `reading-gate-run3`, SHA-256 `74DAEBA7DDD6E95710BFCE4757BE73A9A68117DCBA2EC6A0D79E6C8D94ACF047`, run 11:53 to 11:56 UTC on 28 Nov 2026.** The gate asks for 13 fictional cases × 10 fresh sessions each, STABLE Nano (`nano-v4-full`), `ONLY_ON_DEVICE`, temperature 0, topK 1, seed 42. All **130 of 130 readings** returned `ON_DEVICE`, validated, and gave one identical digest per case. Twelve cases were settled only when the model's pick and the code's literal-evidence check agreed, from allowed sets of two to four kinds; on every gate case exactly one allowed kind passes that code check, so the model's pick can agree or be refused but cannot change the result. The fee case is a one-choice set decided by code. Fee treatment is code-decided in every case and is not a model result.

**That receipt was not a full pass.** After the readings, the gate runs 20 entropy probes: seeds 0 to 9 at temperature 0 (outputs must be identical) and at temperature 1 (outputs must vary), with topK 40. The temperature 0 probes gave one output, as required. At temperature 1, seeds 0 to 3 gave four distinct outputs, then the probe at **temperature 1, seed 4** was refused by AICore with BUSY (error code 9). So 14 of 20 probes completed and the other six never ran. The receipt records `outcome: failed`, and its overall `allCallsOnDevice` flag is false only because of that unresolved probe. A second run (`reading-gate-run4`, SHA-256 `47ABB4E0BC17D13CA9DC696A126E9F8A1E7B1C1D8E869AFF4341AB22C8B24402`, 12:01 to 12:05 UTC) ended the same way, with the same 13 digests.

**Probe fix (commit `8ad57ce`).** Receipt schema 3 declares a bounded BUSY retry for the entropy probes only, written into the receipt before the run: retry on code 9, at most three retries per probe, waiting 15 s, 60 s and 240 s. Readings get no retry. Every BUSY attempt is recorded per call. A run on that code (`reading-gate-run5`, SHA-256 `DB20ECF53DD9386E883D64C226F55529EBC676D7CCF9C7B4BA6447F4A0D145A1`, 12:34 to 12:38 UTC) completed and passed: 130 of 130 readings and 20 of 20 probes `ON_DEVICE`, one output at temperature 0 and ten distinct outputs at temperature 1, with one BUSY probe attempt retried. That APK was built from a working tree with uncommitted changes, so run 5 is evidence that the retry policy works, not the release receipt. The release receipt is the 29 Nov run above.

Build binding for those 28 Nov runs: the receipts record the fixture SHA-256 `FC67184A…6EF0`. That is the same [`reading-gate-cases.json`](android/app/src/androidTest/assets/reading-gate-cases.json) as the 29 Nov run, checked out with Windows CRLF line endings; its committed (LF) hash is `AD071A7F…5543`, unchanged since `e4b1b2b`. Those receipts do not record the app APK hash. The production debug APK built from the source committed as `e4b1b2b` was `41956354C91B68ABA9CB9524DF1041F7534C84410C45A6B4864BC98DA4C5C047` (commit `e4b1b2b`). This was a debug build, not the judge APK. The receipts are not in this repository; this README quotes only aggregates and hashes.

Earlier runs on 28 Nov are described in [android/READING-GATE.md](android/READING-GATE.md): one of them showed the model choosing the wrong fee treatment, which is why code now decides it.

### P4: cheap phone, offline (29 Nov 2026)

**The teaching-to-real-SMS chain completed on `marra-aad9c` with the signed `sideloadRelease` APK, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`, installed on both phones.** On the Pixel 10 Pro XL, STABLE Nano (`ON_DEVICE`, `nano-v4-full`) prepared four labelled synthetic `kopa-credit` test notifications. Its 28 copied values stayed on the phone; the skeleton showed no name, digit, amount, account or reference. Two owner-held Google accounts on that Pixel matched hash `D471ABB14FB912CDFEC737FC21987138896DCCABF38D6AF4C8DD734177A1FCE4`, completed typing vote 2 of 2, proposal, blind reading confirmation and reveal, and both cast accepted sender ballots. Each write followed the owner's tap on **What leaves this phone**.

The Redmi (22101316UG), with no Nano, saved the public library. A real SMS carrying synthetic sample 2 showed **Sender not checked** before the owner paired the originating number locally as **Kopa Bank** with the confirmed credit reading. At 17:01 UTC, with Wi-Fi and mobile data off, no active network and the screen locked, a second real SMS (sample 3, NGN 62,300.00 credit) arrived. Marra spoke on arrival: the sender name paired on that phone, "Money came in", and the amount in words. As of v0.1.1 the fixed phrase "The other party." is no longer spoken; the counterparty's name is not spoken. Balance, account and reference are never spoken, withheld under the [lock summary](android/app/src/main/kotlin/xyz/marra/device/DeviceReader.kt); the slip on screen shows the amount and the counterparty. No model ran on the Redmi. The "0 model calls" claim is a property of the reader's design and its tests; it has not yet been counted on a device. (Evidence ran on v0.1.0, SHA-256 `66d6d580ca312579137f2b26697c590148b20422914a96491362a931c74cd0e0`.)

Teaching used test notifications, not bank messages. Both Google accounts belong to the owner and ran on one Pixel. The SMS came from the owner's own second phone and its number was paired by hand. The owner observed the locked read; recording that segment failed, and screen recordings carry no audio. This completes the P4 teaching-to-real-SMS chain on real hardware; it does not show a real bank's sender or two independent people. Reading before the first unlock after a restart, production Android App Check and native pronunciation remain unverified. [Full device record](android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026). A v0.1.1 re-proof on 30 Nov 2026 confirmed the same offline locked-speech behaviour on the same Redmi, with the counterparty phrase dropped; the lock-screen notification title shows the internal format id ("kopa") rather than the display name. [Re-proof record](android/DEVICE-GATES.md#v011-re-proof-30-nov-2026).

### Known issues

- After this signed APK replaced an earlier build, the Redmi had lost notification access and Marra's notifications were off. The owner re-enabled both from Setup.

### P0b: historical benchmark (21 Nov 2026)

Before product code began, P0b asked whether Nano earns its place. Gemini Nano in desktop Chrome, through Firebase AI Logic (prompt `p0b-v1`, SHA-256 `50ef11cc…60ba`), was compared with two code-only baselines: a Li-2018-style aligner and a typed-regex slot finder. The test used held-out alert formats it had never seen. On the hard subset (unlabelled or non-English formats), Nano's combined score was 42.49, the mean of three valid attempts, against 19.73 for the best baseline (the regex finder). The pass line, fixed before the run, was 20 points ahead. One further attempt was void after four 60-second timeouts; counting it as zero gives 41.95. That decisive run followed two runs voided by the same kind of stall.

That run also measured a Nano audit of personal names (93.5% recall against 25%). **The shipped build no longer uses a model audit.** The privacy check now uses the deterministic public-word list described above; the interface retains the label "audit" for that check. The P0b results and raw runs are kept in a separate spike folder outside this repository.

### Tests (29 Nov 2026)

The results below distinguish tests run on 29 Nov 2026 from earlier records. Historical emulator and cross-check rows retain their original commits.

| Suite | Result | Tree or record |
| --- | --- | --- |
| Engine, TypeScript | 13,420 pass, 0 failures or skips; typecheck clean; exit 0 | 29 Nov rerun |
| Engine, Kotlin | 16,966 pass, 0 failures, errors or skips; exit 0 | 29 Nov rerun |
| Engine cross-check (TS against Kotlin) | 190,751 paired cases across 91 APIs plus 2,028 compact-JSON cases, 0 differences on their common domain ([cross-check](engine/kotlin/CROSS-CHECK.md)) | `0d0b92c` |
| Android JVM, documented `./gradlew.bat :protocol:test :app:testEmulatorDebugUnitTest --dependency-verification=strict --console=plain` | App: 573 tests, 1 skipped, 0 failures; protocol: 80 passed; exit 0 | 29 Nov 2026, Windows 11, JDK 21.0.13, owner's machine |
| P1 source-fixture guard | 7 pass, 1 private-input skip, 0 failures; exit 0 | 29 Nov standalone JVM rerun |
| Web | 1,445 pass, 13 private-corpus skips, 0 failures in 45 files; exit 0. Typecheck clean, exit 0 | 29 Nov rerun |
| Firebase Rules source tests | 11 pass, 0 failures or skips; exit 0; no emulator | 29 Nov rerun |
| Firebase seed source-validation tests | 224 pass, 0 failures or skips; exit 0; no emulator | 29 Nov rerun |
| Firestore Rules | 1,998 / 1,998 pass against a local emulator on the finding-3 Rules source before the one-test follow-up; targeted follow-up 1,168 / 1,168 at `7d513f6`, against the same Rules hash ([record](firebase/RESULTS.md)) | `7d513f6` (targeted follow-up) |
| Firebase seed | 263 / 263 pass against a local emulator | `0d0b92c` |
| Browser end to end | 54 / 54 pass against local Auth and Firestore emulators | `c06c7ed` |

The owner's machine held the private P1 sources, so the private-source checks ran. On a public clone, the private source-hash check and optional recorded-response replay skip when their inputs are absent.

## Why the judge APK is `sideloadRelease`

Google Play restricts the `RECEIVE_SMS` permission to default SMS handlers and a short list of approved exceptions ([Play policy on SMS and Call Log permissions](https://support.google.com/googleplay/android-developer/answer/10208820)). The `production` flavour, meant for Play, leaves SMS out and reads alerts through notification access or sharing, which cannot prove who sent a message. Only the `sideload` (and local `emulator`) flavours request `RECEIVE_SMS`, so a real SMS keeps its originating address and the reader can warn when an alert does not come from the usual sender. The judge APK is therefore the signed `sideloadRelease`, installed outside Play. ([Android build guide](android/BUILD.md))

The release build installs the Play Integrity App Check provider ([release provider](android/app/src/release/kotlin/xyz/marra/android/data/AppCheckProvider.kt)), and the App Check debug library is a debug-only dependency ([build file](android/app/build.gradle.kts)). The signed `sideloadRelease` APK is [marra-v0.1.3-sideload.apk](https://github.com/Ridwannurudeen/marra/releases/download/v0.1.3/marra-v0.1.3-sideload.apk) (release [v0.1.3](https://github.com/Ridwannurudeen/marra/releases/tag/v0.1.3)), SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`, versionCode 4, signing certificate SHA-256 starting `995ee9e1` (same signer as 0.1.0; installs over it). The v0.1.2 APK is signed and published; its on-phone re-proof is in [DEVICE-GATES.md](android/DEVICE-GATES.md#v012-re-proof-30-nov-2026). The P4 evidence ran on v0.1.0. This does not prove production Android App Check.

## Related work

Marra does not claim to be the first to share message templates between phones. It builds on:

- **Li, Yang, Guo, Chen, Agarwal and Hong, "Automated Extraction of Personal Knowledge from Smartphone Push Notifications" ([arXiv 1808.02013](https://arxiv.org/abs/1808.02013), 2018).** Templates are mined on users' phones, templates matched by fewer than two users are dropped, and a small share of users discover templates that everyone else downloads. Devices upload templates and a server filters them.
- **Google patent [US9785705B1](https://patents.google.com/patent/US9785705B1), "Generating and applying data extraction templates" (granted 10 Oct 2017).** Messages are clustered, segments that recur across a cluster are marked fixed and the rest transient, and the resulting template extracts the transient content from new messages.

How Marra differs:

- **Who decides the template.** In Li 2018 a server receives and filters uploaded templates. In Marra no server or person sees a template's wording until a second, separate account has matched its hash (commit, then reveal).
- **Where the model runs.** An on-device LLM types the blanks and copies the fields, so private alert text never leaves the phone. The decision about which words are public is deterministic code, not the model.
- **What the reader needs.** A reading is made once. After that, phones with no model read matching alerts aloud offline.

## Build and test

- **Engine:** from the repository root, run `npm --prefix engine/ts ci --ignore-scripts` and `npm test`. ([Engine guide](engine/README.md))
- **Web:** use Node 24.12 or later and the local emulator-mode commands below. Production builds require the owner's Firebase web registration and Enterprise site key. ([Web build and operation guide](web/UNKNOWN-COMPANION.md))
- **Android:** use the Gradle wrapper with JDK 21 to run the JVM tests and assemble the APKs. ([Android build guide](android/BUILD.md))

Firebase configuration, signing keys and service accounts are kept out of the repository.

### Run the web app locally

From a fresh clone, run these commands in PowerShell. Emulator mode needs no
private configuration file and never selects a live Firebase project. The
unit suite also needs installed Google Chrome for its local transport test.

```powershell
npm.cmd --prefix engine/ts ci --ignore-scripts --no-audit --no-fund
Set-Location web
npm.cmd ci --ignore-scripts --no-audit --no-fund
$env:VITE_FIREBASE_MODE = 'emulator'
npm.cmd test
npm.cmd run build
npm.cmd run build:unknown
npm.cmd run preview
```

Open `http://127.0.0.1:4173`. The fictional practice alert works without a
Firebase service. Library sync and account operations need local Auth and
Firestore emulators; production registration values are not used in this mode.
The companion build is inert because its B2 gate has not passed. Teaching still
needs Nano-capable Chrome and the setup described in the judge quick start.
On POSIX, use `npm` in place of `npm.cmd` and
`export VITE_FIREBASE_MODE=emulator` in place of the PowerShell assignment.
The first dependency install needs network access or a populated npm cache.

For the complete local browser and data flows, stop the preview, set `JAVA_HOME`
to JDK 21 and put its `bin` directory on `PATH`, then run `npm.cmd run test:e2e`
from `web/`. That command starts and stops local Auth and Firestore emulators
and the preview server. It needs the Firebase emulator download and Playwright
Chromium installed first (`npx.cmd playwright install chromium`). It uses only
the synthetic `demo-marra-web` project. A fresh emulator starts without the
owner's seeded library.

Rules and seed integration tests run from the repository root, after `npm.cmd ci`,
with JDK 21 on `PATH`: `npm.cmd run test:rules` and `npm.cmd run test:seed`.
They start the local Firestore emulator and require its cached download or
network access to obtain it. They do not use a live Firebase project. Live
Hosting, sign-in registrations, App Check and the reading manifest require
owner Firebase setup; the hosted judge URL is the recorded production build.

Thirteen capture tests need the owner's private B2 corpus and skip explicitly
when it is absent. The remaining tests do not need that corpus. Android also
skips its private source-hash and recorded-replay checks when those inputs are
absent; the public case-count and scorer assertions still run.

## Development and third-party work

Development began on 21 Nov 2026 in a private repository with 92 commits; its first commit was at 2026-11-21 13:21 +0100. Commit hashes cited throughout these documents refer to that private development history, which the owner can make available to the organisers on request. This public repository is a single snapshot of the private history, plus later documentation commits. Earlier spike code was written in the same period before the product code: benchmark and Rules experiments, including the source cases and scorer used to derive the P1 fixtures, held privately by the owner. The public fixtures and recorded hashes make their role explicit, but regenerating those fixtures or preparing an active cloud companion requires the private inputs.

Third-party work includes package-managed libraries and bundled Unicode 15.1 data, Andika fonts and Gradle wrapper files. Their licences and provenance are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Privacy

The [privacy policy](web/public/privacy-policy.html) covers what each client reads, keeps and sends, and names the project contact for privacy questions and deletion requests: marratalk@gmail.com.
