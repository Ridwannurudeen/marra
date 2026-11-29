# Removal review

The design requirements authorize these local changes for individual review. No approval is
assumed for publication. The owner approved every row on 22 Nov. The before captures linked below are preserved unchanged in
`screenshots/before/`. Each linked pair shows the full screen, including what
was retained or relocated. Old captures used their original viewport heights;
new phone captures use 360x640 (and separately 320x568).

| ID | Removed or replaced element | Before | After | Retained behavior / replacement |
|---|---|---|---|---|
| R1 | Visible Replay word on the disc | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Accessible Hear it / Hear it again remains; one playback action. |
| R2 | 36px sentence headline on the reader | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Short localized kind phrase replaces it; the full sentence remains spoken. |
| R3 | Private display label | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Local-only explanation moves to the proof sheet. |
| R4a | Amber practice badge on the reader | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Neutral Practice data tag. |
| R4b | Amber emulator notice on Library | [Before](screenshots/before/library-360.png) | [After](screenshots/library-360.png) | Neutral outlined emulator test-data tag. |
| R4c | Amber emulator notice on Proof | [Before](screenshots/before/proof-360.png) | [After](screenshots/proof-360.png) | Neutral outlined emulator test-data tag. |
| R4d | Amber emulator notice beside setup QR | [Before](screenshots/before/setup-360.png) | [After](screenshots/setup-360.png) | Neutral outlined test-data tag and full-screen QR. |
| R4e | Amber practice badge on Practice | [Before](screenshots/before/practice-360.png) | [After](screenshots/practice-360.png) | Neutral outlined Practice data tag. |
| R4f | Amber notices on practice-created screen | [Before](screenshots/before/practice-created-360.png) | [After](screenshots/practice-created-360.png) | Neutral tags; QR retained. |
| R4g | Amber practice notice on setup preview | [Before](screenshots/before/setup-preview-360.png) | [After](screenshots/setup-preview-360.png) | Neutral Practice data tag. |
| R5 | Solid Refresh library button | [Before](screenshots/before/library-360.png) | [After](screenshots/library-360.png) | Load on open, updated time and small outlined refresh control. |
| R6 | Redundant Open reader toolbar button on Teach | [Before](screenshots/before/teacher-ready-360.png) | [After](screenshots/teacher-ready-360.png) | Footer reader link and no-Nano primary route remain. |
| R7a | Teach tagline heading | [Before](screenshots/before/teacher-360.png) | [After](screenshots/teacher-360.png) | Task title Teach an alert. |
| R7b | Library tagline heading | [Before](screenshots/before/library-360.png) | [After](screenshots/library-360.png) | Task title Library. |
| R7c | Proof tagline heading | [Before](screenshots/before/proof-360.png) | [After](screenshots/proof-360.png) | Task title Proof. |
| R7d | Practice tagline heading | [Before](screenshots/before/practice-360.png) | [After](screenshots/practice-360.png) | Task title Practice. |
| R7e | Setup tagline heading | [Before](screenshots/before/setup-360.png) | [After](screenshots/setup-360.png) | Task title Set up a phone. |
| R7f | Scan tagline heading | [Before](screenshots/before/qr-360.png) | [After](screenshots/qr-360.png) | Task title Scan the helper's code. |
| R7g | Alert-intake tagline heading | [Before](screenshots/before/reader-input-360.png) | [After](screenshots/reader-input-360.png) | Task title Paste an alert. |
| R8 | Visible Reader language select | [Before](screenshots/before/setup-360.png) | [After](screenshots/setup-360.png) | Replaced by spoken language tiles; hidden select retains form state. Extra-language checkboxes remain in a disclosure. |
| R9 | Scan setup link at the bottom of helper setup | [Before](screenshots/before/setup-360.png) | [After](screenshots/setup-360.png) | Moved off the helper task; receiving route /qr remains. |
| R10 | Currency row in private teacher fields | [Before](screenshots/before/teacher-private-360.png) | [After](screenshots/teacher-private-360.png) | Currency is carried by the localized money sign; no money value removed. |
| R11 | Original alert and sync footer below reader result | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Relocated, not deleted: open the proof seal. Every original except secret/invalid content remains local and direction-aware. |
| R12 | Atkinson font and plum app icon | [Before](screenshots/before/reader-360.png) | [After](screenshots/reader-360.png) | Replaced by gated Andika/Noto Sans Devanagari and the ink speaker disc. |

The seven removal groups are R1 through R7. R4 and R7 are expanded
screen by screen, so no badge or heading is hidden inside a group approval.
R8 through R12 document the additional replacements and relocations explicitly
required by the design requirements.

**No motion was removed.** Replay still uses its 500ms scale .96 to 1 response; the global
reduced-motion override and button press response remain. Band, coin, underline
and stamp motion are additions. The optional tear animation was not added.

Paste-only security cleanup also removes manifest share_target and the SW POST
handoff; these are protocol surfaces rather than visible screen elements.
The offline reader remains reachable through its manifest start URL.
