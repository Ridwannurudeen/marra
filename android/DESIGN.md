# Working Counterfoil

The Android reader follows the web desk's Counterfoil identity and reader slip. At the 22 Nov design checkpoint, owner visual approval was pending; no later approval is claimed here. The theme's colors, type, shapes and semantic dimensions are centralized in `app/src/main/kotlin/xyz/marra/android/ui/Theme.kt`.

The reader is an Operate surface: one slip, an incoming/outgoing symbol, large localized numerals, an institution name and one 128 dp replay control. Caution uses a warning symbol and explicit warning text; the code state exposes no digits. A balance is never part of the slip. Helper, original message and proof are available only after unlocking. The only-after-unlock preference applies to speech, notifications and presentation over the lock screen.

Andika regular/bold are bundled under the SIL Open Font License; the source commit and checksums are recorded in the build report. System fallback supplies scripts outside the bundled font's coverage. No remotely loaded font, icon font or asset request is needed to render the reader. There is no new looping motion; platform accessibility and reduced-motion behavior remain native.

Robolectric checks the reader's actual Compose layout/semantics at 320, 375 and 800 dp, including visible replay and absence of balance/code text. The UI source check reported no findings. Native pixel capture on this workstation was blocked by Windows Application Control refusing Robolectric's graphics DLL. No screenshot or visual approval is claimed. Synthetic-data screenshots, large-font/TalkBack checks and owner approval remain real-device gates.
