# Marra

Platforms: **Android** and **Web (Chrome)**.

**Hybrid as a routing policy you can inspect.** Marra enforces where each kind of data may go. Private alert text goes only to Gemini Nano on the device (`ONLY_ON_DEVICE`), or the request is refused. Shared structure, a wording with blanks and its hash, goes to Firebase in the cloud, and made-up public samples go to the cloud model (`PREFER_IN_CLOUD`). Reading needs no model at all. Every outbound request is shown before it leaves, byte for byte (**What leaves this phone**, **What the cloud received**), so the routing is something you can check, not a promise.

**For judges, three things:** the hosted desk (https://marra-aad9c.web.app/teacher, one minute, below), the demo film (https://youtu.be/YVc0eM-HqnE), and this: The reader is deterministic code with 0 model calls, which is why a cheap Redmi with no AI reads alerts aloud offline. The Pixel teaches once; it is not the point.

Switched off, and why: the cloud step that would guess an untaught private alert from blank markers leaked nothing but scored 0 of 25, so it ships off. Field copy missed our own 90% bar on a sealed set, so we claim it for neither language.

## Try it in one minute

Open Teach (https://marra-aad9c.web.app/teacher), and under **Teach from a public sample** choose **Zunvella credit alerts** in **Public sample set**. Press **Teach this sample**, wait for **Public sample draft**, then expand **What the cloud received**. No account, no flags, no APK. Firebase AI Logic runs these invented public samples with `PREFER_IN_CLOUD`, so the page says **Public sample sent to the cloud model** on any computer, with or without Gemini Nano; Nano is used only if the cloud cannot be reached. Private SMS teaching stays on the device (`ONLY_ON_DEVICE`), and everyday reading needs no model at all.

This public-sample lane is not the old "cloud fallback for untaught alerts" experiment (B2). That one sent blank markers of an untaught private alert to a cloud model to guess its kind, scored 0 of 25, and stays off. The public-sample lane sends only made-up sample text that is already public. Limits: the bank and every alert are invented; sharing the draft needs a second account, and two accounts are not two independent users; a paired sender is a local choice on one phone, not proof of payment.

Release line (edit this one line if the release changes): the signed Android release is the latest on GitHub, [github.com/Ridwannurudeen/marra/releases/latest](https://github.com/Ridwannurudeen/marra/releases/latest); the build documented below is v0.1.3 (SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`).

## The four criteria, one demonstrated fact each

- **Technological Implementation (Firebase AI Logic hybrid inference).** Private alert text goes only to Gemini Nano, through Firebase AI Logic with the `ONLY_ON_DEVICE` mode, or the request is refused. On the Pixel, 130 of 130 readings and 20 of 20 entropy probes reported the `ON_DEVICE` source on 29 Nov 2026 (two BUSY probe attempts retried under a declared policy, receipt `B18A95AB…9D6B`), and all 33 calls in the 5/6 teaching gate returned `ON_DEVICE` (receipt `FFF1DF38…BB72`). A working `PREFER_IN_CLOUD` lane teaches made-up public samples on the web desk. A second cloud lane, `PREFER_ON_DEVICE` for blank markers of untaught private alerts, was built and measured live, scored 0 of 25 and ships off. [Reading gate](https://github.com/Ridwannurudeen/marra/blob/main/README.md#reading-gate-on-the-pixel-passed-29-nov-2026), [teaching gate](https://github.com/Ridwannurudeen/marra/blob/main/README.md#teaching-gate-on-the-pixel-passed-56).
- **Design (a complete product).** The person who needs the alert does nothing to hear it. A helper sets the phone up once in four numbered Setup steps (a fifth keeps Marra awake on phones whose makers stop closed apps). On 30 Nov 2026 a locked Redmi with Wi-Fi and mobile data off, and no model, spoke a real SMS carrying an invented credit alert on arrival: "Money came in" and the amount, observed by the owner. The same phone warned "Check this alert. Sender not checked." for a look-alike message from an unknown number. [Re-proof records](https://github.com/Ridwannurudeen/marra/blob/main/android/DEVICE-GATES.md#v011-re-proof-30-nov-2026).
- **Potential Impact (a real problem, a real audience).** 739 million adults lack basic literacy and there were 593 million active mobile-money accounts in 2025 (sources below). Every money alert is an SMS, and today a person who cannot read it must show the balance to someone else. The reader needs no model, so a cheap phone with no AI reads from a library that a capable phone taught once.
- **Quality of the Idea.** Learn once on a capable phone, share only a hash and a wording with blanks, confirm with a second account, and let any phone read with plain code. A template's wording is revealed only after a second, separate Google account reaches the same hash, and Firestore Rules enforce it: on 29 Nov 2026 two accounts matched hash `D471ABB1…FCE4`, then proposed, blind-confirmed and revealed a reading (both accounts were the owner's, on one Pixel). Each part has prior art; we claim the combination, not any part. [Device record](https://github.com/Ridwannurudeen/marra/blob/main/android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026), [Rules tests](https://github.com/Ridwannurudeen/marra/blob/main/firebase/RESULTS.md), [related work](https://github.com/Ridwannurudeen/marra/blob/main/README.md#related-work).

Demo film: https://youtu.be/YVc0eM-HqnE

---

## Inspiration

There were 593 million active mobile-money accounts in 2025 (GSMA, State of the Industry Report on Mobile Money 2026), and 739 million adults lack basic literacy (UNESCO, International Literacy Day 2025 fact sheet). In GSMA's 2025 consumer survey, 43% of Ethiopian women and 34% of Bangladeshi women who knew of mobile money named literacy as a barrier. The money arrives as a text message. For someone who cannot read it, every alert means handing the phone to another person and showing them the balance. The obvious design sends each SMS to a cloud model that reads and explains it, so the text, the balance and the sender leave the phone. Marra goes the other way: it reads the alert aloud on the person's own cheap, offline phone, with the text and its values going nowhere.

## What it does (value proposition)

Marra reads bank and mobile-money SMS alerts aloud for people who cannot read them, on their own phone, without sending the message anywhere.

**Features**

- **Teach once, on a capable phone.** A helper with a Gemini Nano phone picks four of their own alerts of one kind. Nano classifies the alert, types its blanks and copies its fields, all on the phone. Code, not the model, decides which words may be kept: only words on a fixed list of 146 English and French public words, complete discriminator phrases, or a verified institution name. Everything else becomes a blank. A copied personal value vetoes the template.
- **Two accounts must agree.** The opening account publishes only a hash. The wording is revealed only when a second, separate Google account arrives at the same hash. Firestore Rules enforce this. Rules check that the two accounts differ, not that two different people hold them: one person with two Google accounts could agree with themselves and lock a wrong meaning. Even then the alert text and its values never leave any phone, and an admin purge removes the template.
- **Agree what it means, on the device.** Nano proposes one kind token (debit, credit, reversal and so on) from a set that code has already narrowed, and a literal-evidence check in code must accept it. Code composes the spoken steps and decides fee treatment; when an alert shows a fee but not whether it was added or included, Marra says "not confirmed" instead of guessing.
- **Read with no model.** Any phone, including one with no model, downloads the confirmed library and reads matching alerts aloud offline with deterministic matching. Balances and one-time codes are never spoken.
- **Protect.** A look-alike message from an unknown number gets a warning, not trust. A one-time-code alert shows the fixed message "Secret code. Tell no one." and the code is not spoken.
- **Refuse, never leak.** A phone with no usable model says so in plain words and refuses to teach. It never sends the message to a cloud model instead.
- **Evidence in the app.** A proof screen shows the model source and the outbound bytes this session, and a "What leaves this phone" sheet appears before any write.

Money alerts only today. The teach-once mechanism is not bank-specific; each new kind needs its own phrases and device gate. Health messages are refused by design.

## How we use Firebase AI Logic

- **A private alert:** `ONLY_ON_DEVICE`. Marra checks the model's status before creating a model and checks the source the SDK reports on every call. An answer that did not come from the device is thrown away. Where there is no on-device model, Marra refuses. It never falls back to the cloud with a message.
- **A request with blank markers only:** `PREFER_ON_DEVICE` with a cloud fallback. Built, measured live (0 of 25, 0 leaked name or number tokens) and shipped off.
- **A public sample (web desk):** `PREFER_IN_CLOUD` with `gemini-3.5-flash-lite` as the cloud model, for invented public samples only. This is the working lane in Try it in one minute, and it is not the disabled untaught-alert experiment above. Live receipt, 30 Nov 2026, 21:21 to 21:26 UTC, desktop Chrome with Gemini Nano available, hosted build `51fead2`: 6 of 6 runs (3 credit, 3 debit) produced a draft, and all 45 calls reported the cloud source. Each set gave the same template hash every time (credit `EF3C2B39…CC7A`, debit `126EA162…13FC`). The copied-value veto rejected 3 of 9 cloud answers, and the retry recovered each one.
- **Reading an alert:** no model.

All model inference goes through Firebase AI Logic: `firebase-ai` with `firebase-ai-ondevice` on Android (Firebase BoM 35.2.0, on-device 16.0.0-beta08), and the Firebase JS SDK 13.4.0 with Chrome's built-in model on the web. Each job has its own model instance and its own inference mode.

So the capable phone runs the model once, and the cheap phone never needs one. What travels between them through Firebase is a wording with blanks, confirmed by two accounts. No private alert is ever sent to a cloud model; the only cloud model calls are the public-sample teaching lane in the web desk (made-up samples) and the build-time voice tool.

**Privacy of the web reader, plainly:** the web reader's content security policy now also allows `firebasevertexai.googleapis.com`, so the cloud lane can reach Firebase AI Logic; private alerts stay protected by the code check that the mode is `ONLY_ON_DEVICE` and that the reply came from the device, not by the browser policy.

### Hybrid mode table

| Feature | Platform | Inference mode | What the model sees | Status in the submitted build |
| --- | --- | --- | --- | --- |
| Teach a template (category, blank typing, field copy) | Android, web desk | `ONLY_ON_DEVICE` (Gemini Nano; Chrome built-in model on web) | The helper's own alerts, on their device only | On. Pixel teaching gate passed 5/6 on the clean `96f7ef6` build, 28 to 29 Nov 2026 (receipt `FFF1DF38…BB72`) |
| Propose a reading (kind token; model and code must agree) | Android | `ONLY_ON_DEVICE`, two fresh sessions that must agree | The value-free public template and its locked typing | Gate passed on the Pixel, 29 Nov 2026 (receipt `B18A95AB…9D6B`); model manifest seeded |
| Read a confirmed alert aloud | Android, web | No model | Nothing | On |
| Explain an unknown alert | Android, web | `PREFER_ON_DEVICE`; cloud model `gemini-3.5-flash-lite` when no Nano | Blank markers only, after spoken consent | Off, as a measured result: 0/25 live, 0 leaked name or number tokens. A blanks-only request cannot carry the kind (at most 21/25 for any answer rule, 17/25 for a constant answer) |
| Teach a public sample (web desk) | Web | `PREFER_IN_CLOUD`; cloud model `gemini-3.5-flash-lite`, Nano only if the cloud is unreachable | Made-up public sample alerts only | On. Shown under "What the cloud received" |
| Generate public voice review audio | Separate build-time tool | Cloud Firebase AI Logic, audio output | Fixed synthetic phrases and amounts, never reader alerts | Successful live WAV call recorded; human pronunciation review remains required |

The hybrid split is the product. The expensive, private work (learning a shape from real alerts) needs Nano and never leaves the phone. The everyday work (hearing an alert) needs no model, so a phone with no AI can be served by the work of a phone that has it.

### What works without each half

- **With no Nano:** a phone still reads every confirmed alert and the practice alert aloud, offline. It cannot teach or propose a reading; both refuse.
- **With no cloud:** a Nano phone still prepares a template on the device, and any phone still reads from its cached library. Nothing new can be shared, confirmed or synced, because the hash, the quorum and the library live in Firestore.

### Other Firebase products

- **Firestore with Security Rules:** commit, then reveal; two separate Google accounts per template; separate votes on what each blank means; blind reading confirmation. Rules source LF SHA-256 `6472DF661A13573C90EBE4B519524DDF0DFB229C01139AC939267EBF653D2822` was deployed Rules-only to `marra-aad9c` on 29 Nov 2026 at about 09:03 UTC. [Test record](https://github.com/Ridwannurudeen/marra/blob/main/firebase/RESULTS.md).
- **Authentication:** Google sign-in for helpers, so that two confirmations come from two separate accounts.
- **App Check:** Play Integrity on Android, reCAPTCHA Enterprise on the web. Enforcement is off; production Android App Check is not verified. [Hosted report](https://github.com/Ridwannurudeen/marra/blob/main/docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026).
- **Remote Config:** a contributions kill switch and a blocked-sender list.
- **Hosting:** the web reader and teaching desk at https://marra-aad9c.web.app.

## How we built it

- **One engine, two languages, in exact parity.** The template engine exists in TypeScript (web) and Kotlin (Android). Shared vectors and a seeded differential cross-check keep them identical: 190,751 paired cases across 91 APIs, plus 2,028 compact-JSON cases, with 0 differences on their common domain (29 Nov 2026, commit `0d0b92c`).
- **The model never decides privacy.** An early design asked Nano to audit which words were personal. On the device it over-flagged, contradicted itself and missed names, so we removed every model audit and made the public-word decision deterministic code.
- **The model never writes wording.** Readings are composed by code from a single kind token, and fee treatment is code-decided.
- **Evidence before claims.** Every device gate writes a receipt with the SDK's reported source per call, the model version and the exact sampling settings. Release builds take reviewed receipts, and a feature with no passing receipt ships closed.
- **Tests (29 Nov 2026):** engine TS 13,420 pass; engine Kotlin 16,966 pass; web 1,445 pass with 13 private-corpus skips; Rules source checks 11 pass; seed source checks 224 pass; Android JVM app 573 tests (1 skipped), protocol 80 passed. On a public clone the private-source checks skip by design. [Test table](https://github.com/Ridwannurudeen/marra/blob/main/README.md#tests-29-nov-2026).

## Challenges we ran into

- **The opening run missed the bar, and we kept the record.** On 25 Nov 2026 the development set scored English 316/422 (74.9%) and French 168/206 (81.6%). Four code-only changes, with prompts byte-identical, took it to English 376/422 and French 187/206, and a fresh device run on `96f7ef6` matched exactly. On the sealed blind set of 65 alerts, scored once, field copy reached English 287/354 (81.1%) and French 140/174 (80.5%), below our 90% bar. We claim the bar for neither language.
- **On-device structured output has sharp edges.** A root array schema throws on the device, and a schema built at runtime fails with a class-not-found error; only an object root from a compile-time `@Generable` class works.
- **The model was wrong about fees.** On one reading run, Nano chose the right kind but the wrong fee treatment. We stopped asking it: code now decides.
- **AICore BUSY.** Two reading gate runs completed all 130 readings, then an entropy probe was refused with BUSY, so both receipts are kept as fails. We added a bounded retry for the probes only, declared in the receipt before the run, and the next run passed all 130 readings and 20 probes.
- **We tested the cloud fallback live, and the test told us to keep it off.** One `PREFER_ON_DEVICE` request per case from Chrome with no on-device model, on the judged project (29 Nov 2026, commit `7336731`, private capture harness): 24 valid answers observed `IN_CLOUD`, one failed validation, 0 leaked name or number tokens. All 24 were `unknown`, so it scored 0/25 against a gate of 20. The cause is measured: an untaught alert leaves the phone only as blanks, so "money out" and "money in" can become the same bytes, and 4 of the 10 distinct requests carry both labels. We did not send more of the alert to make the model pass.

## Accomplishments that we're proud of

- **Teaching on a real phone, privately:** 5 of 6 alert sets taught on the Pixel, with every passing template clear of the fixture's personal values; the sixth set (a Vezqari debit) is refused during typing each time, so its privacy result is unmeasured.
- **Reading gate:** 13 cases × 10 fresh sessions, all 130 readings `ON_DEVICE` with one identical digest per case, plus 20 entropy probes. Pass on 29 Nov 2026.
- **A cheap phone, offline, locked:** the signed `sideloadRelease` APK completed the teaching-to-real-SMS chain on 29 Nov 2026 (v0.1.0), and the offline locked read was repeated on 30 Nov with v0.1.1, v0.1.2 and v0.1.3 on the same Redmi (22101316UG). Reading and sender warnings ran with no model on that phone. [Device record](https://github.com/Ridwannurudeen/marra/blob/main/android/DEVICE-GATES.md).
- **A failure ledger in the open:** every gate that failed or stayed closed is recorded with its build and date.

## Testing instructions for judges

No account, password or test credential is needed. All alert data is invented.

1. **Web, any Chrome:** start with Try it in one minute above. Then open https://marra-aad9c.web.app, choose the offline practice alert and listen. To try on-device teaching in the web desk, use a Chrome build and device that support the built-in model, and turn on "Gemma 4 for Built-in AI" in `chrome://flags`. Automated headless walks were refused by App Check (HTTP 403) and passed only with a temporary, disclosed IP allowlist since removed; ordinary desktop Chrome passed without it ([hosted report](https://github.com/Ridwannurudeen/marra/blob/main/docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026)).
2. **Android:** download the signed `sideloadRelease` APK from the [latest GitHub release](https://github.com/Ridwannurudeen/marra/releases/latest) and install it outside Play. It is a sideload build because Google Play restricts `RECEIVE_SMS`, and a real SMS keeps its originating address. In Setup, use **Allow alerts, SMS and speech** and **Open alert access**; notification access must be on. On a fresh install Marra speaks on arrival, including while locked. Open Practice to hear the practice alert. On many brands (Xiaomi, Redmi, Poco, Tecno, Infinix, itel, Oppo, realme, OnePlus, vivo, iQOO, Huawei, Honor) follow Setup step 5, Keep Marra awake. Teaching needs a phone where Gemini Nano reports available, and a Google sign-in. Version line (edit if needed): v0.1.3, SHA-256 `fe4100f76e95ebb1d68a0a7be6a6d973e6c4a2f1cc2d8a05ec2ebab1339de68a`.
3. **Switched off on purpose:** the cloud "explain an unknown alert" step (0/25 live). An unknown alert shows only its local marker preview.

Source: https://github.com/Ridwannurudeen/marra. The full walk is in the [judge guide](https://github.com/Ridwannurudeen/marra/blob/main/docs/JUDGE-RUN.md). Demo film: https://youtu.be/YVc0eM-HqnE.

## Limits

- The public library is one curated sample entry, for an invented bank. The contest rules bar third-party logos and trademarks from the video; an invented bank keeps them out of the whole submission. A real bank's shape should be confirmed by two of its own customers.
- The real SMS came from the owner's own second phone, paired by hand on the reader. A bank sender ID path is not yet shown on a device.
- Teaching used labelled test notifications, not bank messages.
- Both confirming accounts were the owner's, and both ran on one Pixel. This does not show two independent people.
- The 29 Nov locked offline read was observed by the owner; recording that segment failed, and screen recordings carry no audio.
- The one-time-code message and zero model calls on the reader are covered by tests and the app's proof screen; they are not a counted device gate.
- Field copy missed our 90% bar on the blind set (English 81.1%, French 80.5%).
- Spoken output is English only. French is taught and matched; its voice waits for a native reviewer. Native pronunciation of the English voice has not been reviewed.
- After a restart, Marra reads alerts offline only once the phone has been unlocked once; until then Android does not let it run.
- Not verified: production Android App Check (enforcement is off).
- Each part of Marra has prior art: spoken payment alerts, sender-aware fake-credit warnings, on-phone template discovery and multi-user release thresholds. We claim the combination.

## What we learned

- On-device models are good at meaning and unreliable at exact characters. A good split gives the model a tiny, closed choice and lets code own every character.
- Determinism has to be measured, not assumed: fresh sessions, identical digests and an entropy probe that proves the settings matter.
- Honest gates are a design tool. Fixing the accuracy bar before the run told us exactly where code should take over.

## Feedback for the Firebase AI Logic team

- **`ONLY_ON_DEVICE` on the web may reach the cloud (from source reading).** Read in the @firebase/ai 3.1.0 source, not reproduced live: without the LanguageModel API there is no on-device adapter and the request goes to the cloud whatever the mode. Marra works around it by checking the model's status before creating a model and the reported inference source on every call, throwing away any answer that did not come from the device. We would like `ONLY_ON_DEVICE` to fail closed in the SDK itself.
- **On-device structured output on Android.** A root array schema throws, and a runtime-built schema fails with a class-not-found error. A clear error or a documented limit would help.
- **AICore BUSY (code 9).** Long device runs met BUSY refusals. A documented retry policy, or a way to query load before a call, would help anyone running gates.

## What's next

- Repeat teaching and reading confirmation with two independent people, and verify production Android App Check.
- Lift field-copy accuracy on unseen alerts, starting with the on-device error that cost most blind-test misses.
- Use the cloud model as a second check on templates two accounts have already revealed, measured on a sealed set before it is trusted.
- Accept mixed-case and spaced sender IDs, so more real banks' senders can be bound publicly.
- Give the cloud half real input that breaks no privacy rule: a template that Nano taught on the phone from the helper's own SMS, and that a second account confirmed, holds no private values. The cloud model would turn its confirmed reading into spoken phrases in Hausa, Yoruba and Pidgin, cached for every phone, with a pass line set before measuring and a native speaker's review. Today speech is English only.
- Spoken French after a native speaker's review.
- Field trials with a partner who works with people who cannot read their alerts.

## Known issues

- After a signed APK replaced an earlier build, the Redmi had lost notification access and Marra's notifications were off. The owner re-enabled them from Setup.
- The lock-screen notification title shows an internal format id ("kopa") rather than the display name.

## Images and video for the submission (production notes)

Every alert in the repository, the tests and the film is invented. The contest rules bar third-party logos and trademarks from the video; an invented bank keeps them out of the whole submission.

Image captions, in gallery order:

1. The failure ledger: every gate that failed or stayed closed, with its build and date, beside the gates that passed.
2. Setup at a glance: the numbered Setup steps on one screen, including the New sender card and the Keep Marra awake row.
3. The reader slip, money came in, with the amount in large type and the balance kept off the locked screen.
4. The secret-code slip: "Secret code. Tell no one."
5. "What leaves this phone": the hash sheet that replaces an alert's wording and values before anything is shared.
6. One diagram: teach on the device, publish a hash, a second account confirms, the library syncs, and a phone with no model reads offline.
7. The evidence card, with each device-gate result named against its build and date.

YouTube title: "Marra: a locked, offline phone reads a money alert aloud (#BuildHybridAI)"

YouTube description: "A locked, offline phone reads a bank alert aloud, because a different phone learned its shape privately, once. Site: https://marra-aad9c.web.app. Source and signed APK: https://github.com/Ridwannurudeen/marra. All alert data is invented."

## Built during the submission period

The submission period opened on 11 Nov 2026. Marra's development began on 21 Nov 2026 in a private repository with 92 commits; its earliest commit was at 2026-11-21 13:21 +0100, so all product code was written inside the period. Commit hashes cited in these documents refer to that private history, which the owner can make available to the organisers on request. This public repository is a single snapshot of the private history, plus later documentation commits. What was built: the TypeScript and Kotlin engines, the Android app, the web desk and reader, Firestore Rules, the device-gate harnesses, tests and public-safe device records.

## Pre-existing code and third-party work

No Marra product code existed before 21 Nov 2026. Spike code (a benchmark of Nano against code-only baselines, and Rules experiments, including the source cases and scorer used to derive the P1 fixtures) was written in the same period before the product code and is held privately by the owner. Third-party work is package-managed libraries, bundled Unicode 15.1 data, Andika fonts and Gradle wrapper files, listed in the [third-party notices](https://github.com/Ridwannurudeen/marra/blob/main/THIRD_PARTY_NOTICES.md). Related prior work we build on, not claim: Li et al. 2018 (arXiv 1808.02013) and Google patent US9785705B1 on message templates.
