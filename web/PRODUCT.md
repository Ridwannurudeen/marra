# Product

## Platform

web

## Stack

Vite, strict TypeScript, Firebase JS SDK 13.4.0, reviewed repository engine.

## Users

Low-literacy adults, older readers, and people receiving money alerts in an unfamiliar language. A helper performs setup once. Teachers use Chrome with Gemini Nano. Judges inspect public protocol evidence.

## Product Purpose

Learn an alert's shape privately, release it after two accounts agree, and read matching alerts offline without a model.

## Capabilities and Constraints

The reader's only playback control is a large speaker disc. Paste-only intake
lives on its own input surface. Production setup transfers selected languages
and template hashes by QR, then independently loads public knowledge and sender
bindings. Practice setup stays isolated. English, Hausa, Swahili, Hindi and
French are selectable; every non-English string needs a native check.
Arabic-script content uses the system face and automatic direction. Amounts
remain left to right.

Status, 29 Nov 2026: the reader and inert companion from `71257d4` are deployed on the judged project. Three unallowlisted signed-out hosted walks failed at `desk`, 5/9 each, with an HTTP 403 Enterprise exchange; with a temporary, disclosed IP allowlist the unchanged walk passed 9/9 on the same build. The override was removed. Ordinary signed-in desktop Chrome exchanged with HTTP 200 without it. The `7336731` 9/9 is historical. The allowlisted pass does not establish a real judge's browser score. [Walk record](../docs/HOSTED-JUDGE-REPORT.md#allowlisted-walk-29-nov-2026). Rules are deployed. Actual web teaching, full P5, Android production App Check and native-speaker review remain separate checks. Cloud explanation stays off after B2 failed 0/25 with 0 leaks.

## Evidence on Hand

The [template specification](../docs/SPEC-template.md) and
[Firestore specification](../docs/SPEC-firestore.md) define protocol contracts;
[DESIGN.md](DESIGN.md) records the visual system. `engine/ts` supplies the scanner, privacy, speech policy and ER1
paste-confirmation entry point. Synthetic examples must say so and never appear
as real account confirmation or live Nano evidence.

## Product Principles

- Zero learning and one obvious action per screen.
- Keep original messages and personal values on the device.
- Show exact outbound payloads before contribution.
- Report observed evidence and unavailable evidence distinctly.

## Accessibility & Inclusion

360x640 and 320x568 phone layouts, 1280px desktop, generous targets, icon-led
minimal text, keyboard operation, high contrast, reduced motion, reduced sound
and automatic direction for user content. Pinned Andika and Noto Sans Devanagari
pass the shipped font gate.

## Design and Open Gates

The owner selected Counterfoil and explicitly authorized this local pass,
including the listed removals for individual review in `REMOVALS.md`.
`DESIGN.md` records the resulting tokens. No further identity choice is pending.
Native-speaker/P3 checks, QR device tests, actual web teaching and full P5 remain
release gates. The signed APK completed the P4 real-SMS chain on 29 Nov with
synthetic teaching notifications, two owner-held accounts on one Pixel and an
owner number paired by hand on the Redmi. Locked offline speech was observed by
the owner; its screen recording failed and screen recordings carry no audio.
This does not show a real bank sender or two independent people. Reading before the first unlock after a restart
remains unverified. [P4 record](../android/DEVICE-GATES.md#p4-teaching-to-real-sms-chain-29-nov-2026). Reader Enterprise exchange and deployed Rules are recorded in the
[hosted report](../docs/HOSTED-JUDGE-REPORT.md) and [Rules results](../firebase/RESULTS.md).
Balance mismatch is Android-listener-only. Practice and paste provenance are
specified in the [engine guide](../engine/README.md#synthetic-practice-and-pasted-message-speech).
