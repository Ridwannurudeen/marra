from pathlib import Path

from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
required = (0x0253, 0x0257, 0x0199, 0x01B4, 0x0181, 0x018A, 0x0198, 0x01B3, 0x20A6, 0x20B9)
for weight in (400, 700):
    fonts = [
        TTFont(root / f"node_modules/@fontsource/andika/files/andika-{subset}-{weight}-normal.woff2")
        for subset in ("latin", "latin-ext")
    ]
    cmap = {codepoint for font in fonts for codepoint in font.getBestCmap()}
    missing = [f"U+{codepoint:04X}" for codepoint in required if codepoint not in cmap]
    assert not missing, f"Andika {weight}: missing {missing}"
    zero = fonts[0]["glyf"][fonts[0].getBestCmap()[0x30]]
    assert zero.numberOfContours == 2, f"Andika {weight}: zero must have only the outer and inner contour"
    print(f"PASS Andika {weight}: all 10 required letters/currency glyphs; plain zero (2 contours)")

for weight in (400, 700):
    font = TTFont(root / f"node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-{weight}-normal.woff2")
    assert all(codepoint in font.getBestCmap() for codepoint in (0x092A, 0x0948, 0x0938, 0x0947, 0x20B9))
    print(f"PASS Noto Sans Devanagari {weight}: Hindi specimen and rupee sign")
