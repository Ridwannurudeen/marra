# Shipped font gate

Pinned packages: `@fontsource/andika@5.3.0` and
`@fontsource/noto-sans-devanagari@5.3.0`. Atkinson was removed.

Run `python scripts/font-gate.py` from `web/` (fontTools 4.63.0 used here).
Both 400/700 weights pass the union of the actual imported Latin/Latin-ext cmap:
U+0253 (ɓ), U+0257 (ɗ), U+0199 (ƙ), U+01B4 (ƴ), U+0181 (Ɓ), U+018A (Ɗ),
U+0198 (Ƙ), U+01B3 (Ƴ), U+20A6 (₦) and U+20B9 (₹).
Both zero glyphs have two contours, the outer and inner
outline, with no diagonal dividing the counter. The specimen capture provides
the visual check: [font-gate-360.png](screenshots/font-gate-360.png).

Noto Sans Devanagari 400/700 passes the Hindi specimen cmap and rupee sign.
Arabic-script content uses the system face. Noto Sans fallback was not needed.
The build self-hosts all font files; no font CDN request is required.
