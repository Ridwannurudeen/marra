---
name: Marra Counterfoil
description: Private values stay on the stub; the blank template leaves.
colors:
  slip: "#ffffff"
  paper: "#f1ece0"
  ink: "#121a2f"
  print: "#5c5346"
  rule: "#b9ae9c"
  edge: "#7a6f60"
  in: "#0b6b3a"
  in-soft: "#ddf0e3"
  caution: "#ffc533"
  leaves: "#2447c6"
  leaves-soft: "#e3e9fb"
typography:
  display: {fontFamily: "Andika, sans-serif", fontSize: "44px", fontWeight: 700, lineHeight: "48px", letterSpacing: "-0.01em"}
  title: {fontFamily: "Andika, sans-serif", fontSize: "26px", fontWeight: 700, lineHeight: "31px"}
  body: {fontFamily: "Andika, sans-serif", fontSize: "18px", fontWeight: 400, lineHeight: "27px"}
  meta: {fontFamily: "Andika, sans-serif", fontSize: "15px", fontWeight: 400, lineHeight: "21px"}
  amount: {fontFamily: "Andika, sans-serif", fontSize: "112px", fontWeight: 700, lineHeight: 1, letterSpacing: "0"}
  phrase: {fontFamily: "Andika, sans-serif", fontSize: "22px", fontWeight: 700, lineHeight: "26px"}
  stamp: {fontFamily: "ui-monospace, monospace", fontSize: "20px", fontWeight: 700, lineHeight: 1.3, letterSpacing: "0.04em"}
rounded:
  control: "6px"
  chip: "4px"
  notch: "8px"
  disc: "50%"
  slip: "0"
spacing:
  one: "4px"
  two: "8px"
  three: "12px"
  four: "16px"
  five: "20px"
  six: "24px"
  eight: "32px"
  eleven: "44px"
  sixteen: "64px"
components:
  button-primary: {backgroundColor: "{colors.ink}", textColor: "{colors.slip}", rounded: "{rounded.control}", padding: "12px 20px"}
  button-plain: {backgroundColor: "transparent", textColor: "{colors.ink}", rounded: "{rounded.control}", padding: "12px 20px"}
  send: {backgroundColor: "transparent", textColor: "{colors.leaves}", rounded: "{rounded.control}"}
  replay: {backgroundColor: "{colors.ink}", textColor: "{colors.slip}", rounded: "{rounded.disc}", width: "clamp(108px, 22dvh, 152px)"}
  secret-replay: {backgroundColor: "{colors.slip}", textColor: "{colors.ink}", rounded: "{rounded.disc}"}
  blank-chip: {textColor: "{colors.ink}", rounded: "{rounded.chip}"}
---

# Design System: Marra

## Overview

**Counterfoil** is the chosen visual direction. A template is a printed form;
values fill its blanks. The private stub stays; only the blank form leaves.
Two accounts agreeing are stamps. One alert is one slip. The implementation is
flat, precise and readable in daylight. This document records the local build;
removal decisions remain itemized in [REMOVALS.md](REMOVALS.md), and the hosted build is recorded in [the hosted report](../docs/HOSTED-JUDGE-REPORT.md).

## Colors

Numbers first. Loud doubt, quiet trust. Ink stays; blue leaves. The reader never
uses blue. Green belongs only to money in; caution yellow belongs only to doubt
or unavailable speech. Practice and emulator notices are neutral outlined tags.
White is the reader ground, paper the desk ground. Print carries fixed words;
ink carries private values. Rule is decorative only; edge bounds controls.
The hazard stripe is the one deliberate stripe: it communicates caution.
No red, decorative gradients, shadows, paper texture or handwriting faces.

## Typography

Pinned Fontsource Andika 5.3.0 at 400/700 carries Latin, Hausa and amounts.
Pinned Noto Sans Devanagari 5.3.0 at 400/700 carries Hindi. Arabic-script content
uses the system face, zero tracking and 1.7 line height. Hindi headings use zero
tracking and 1.4 line height. [scripts/font-gate.py](scripts/font-gate.py) checks
the ten required hooked letters/currency signs and an unslashed zero at both
Andika weights, plus the Hindi specimen. The gate passes; Noto Sans fallback
was not needed.

Amount layout uses `Intl.NumberFormat(...).formatToParts()`, regional grouping,
exact BigInt whole units and exact decimal tails. Currency signs and nonzero
fractions sit at half size; zero fractional tails disappear. All money is LTR.
Speech retains the engine's separate exact-minor-unit path.

## Layout

The reader is one viewport, minimum height 480px, max width 560px. The strip is
44px; the band is 19dvh clamped from 84 to 132px; Replay is 22dvh clamped from 108 to 152px and
stays 16px above the bottom safe inset. Sender, fitted amount and party fill the
space between. A single measurement fits the number, with a 112px cap or 56px
on an unconfirmed caution or pasted amount; it never wraps. Original text and sync disclosure are retained in
the proof sheet so no essential result sits below the fold.

The desk uses divided rows and task headings, with two columns only when the
second holds a privacy ledger, result or QR. At 720px it stacks. Reader tests
cover 360x640, 320x568 and 1280x900 in English, Hausa and Hindi. Setup uses spoken
language tiles; English remains included. QRs use the largest integer module
scale that fits, comparing M/L with M winning ties, and refuse below 3px/module.

## Elevation & Depth

Flat surfaces, 1.5px boundaries and an ink backdrop for dialogs. The dashed
perforation with end notches appears only at a stays/leaves boundary. No shadow
system. Speaking uses a functional six-pixel ring and underline.

## Shapes

Controls 6px; chips 4px; perforation end notches 8px; slips square; Replay,
monograms and the app icon circular.
Pictograms use a 48 grid and 4.5 stroke. Desk geometry uses a 24 grid and 2.25
stroke. A sender seal is Marra's own monogram, never a bank logo. Unknown senders
have a dashed question ring. Money arrows have a coin as their subject.

## Components

- The normal slip uses a short kind phrase, sender, one-line amount and party.
  Unknown live sender and balance doubt use the caution slip with no green/tick.
  Balance doubt is Android-listener-only; captures are labeled design previews.
  Pasted results use a neutral envelope and provenance caveat. Secret codes are
  an ink slip, padlock and six dots, never original digits. Ready is playable.
- Replay keeps its original `replay-response 500ms ease-out`, scale .96 to 1.
  The global reduced-motion override is retained. Added band/coin/underline/
  stamp motion is short and one-shot; nothing idles or loops. Reduced motion
  removes travel. New cues are local Web Audio mallet tones, with kind-specific
  tapped haptics. Reduced sound disables tones, reduced motion disables haptics.
- A reader opened without prior activation gets one 700ms invitation ring.
  The ring finishes once or clears on the first play; it never loops. Its
  reduced-motion override is the same global rule. Replay's SVG box is 46% of
  the disc, with a full-width grid track rather than a content-sized track.
- Read-along follows actual local playback parts: sender, amount, party. The
  speaking ring and underline clear on finish/cancel. Automatic playback needs
  a prior user gesture. No voice becomes a caution slip with a crossed speaker.
- SDK source values become ON_DEVICE/IN_CLOUD stamps. NO MODEL is a hollow
  policy stamp. The proof table places modes and actual browser measurements
  before raw hashes. Missing lineage and language confirmation are explicit.
- A contribution dialog separates what stays from what leaves, shows exact
  JSON and measured bytes, focuses solid Keep private, and outlines Send in
  leaves blue. Approval is outside transaction retries; changed bytes refuse.
- Teacher download uses labeled progress and Cancel only during download.
  Both numbered teaching sections stay open. Local values are annotated and
  the value-free template is a sentence with blank chips and exact record access.

## Do's and Don'ts

Keep every motion and its reduced-motion override. Preserve original text,
exact bytes, sync limitations, OTP quarantine and explicit evidence labels.
Do not infer sender trust from paste, model availability from an inference mode,
lineage from a count, or language quorum from a supported-language list.
Never put samples, copied values, audit flags or balance checkpoints in QR or
Firestore payloads. All non-English strings require native review before release.
