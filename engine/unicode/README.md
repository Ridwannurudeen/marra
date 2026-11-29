# Pinned Unicode 15.1.0

The six files in `15.1.0/` preserve the exact upstream bytes cited by
`docs/SPEC-template.md` section 2.1 and its Digest check. `manifest.json` records
their source URL, byte lengths and uppercase SHA-256 values. Unicode's copyright
and terms-of-use notices remain in the source files. `LICENSE.txt` preserves the
Unicode data license from <https://www.unicode.org/license.txt>.

From `engine/ts/`, run `npm run unicode:generate` to regenerate
`src/unicode-data.ts`, or `npm run unicode:check` to verify all six source hashes
and compare the generated table without writing. Generation uses no host Unicode
properties or normalization.

The compact runtime table contains merged general-category and combining-class
ranges, decimal digit-block ranges, canonical decompositions, permitted
composition pairs, full default case folds, and White_Space, Bidi_Control and
Noncharacter_Code_Point ranges. Composition pairs exclude the full exclusions
from `DerivedNormalizationProps.txt`; every primary exclusion in
`CompositionExclusions.txt` is checked against that set. Hangul decomposition and
composition are algorithmic in `src/unicode.ts`.

The runtime imports only the generated table and performs no network requests.
It does not call host normalization, case conversion, Unicode regular-expression
properties, locale comparison or host character tables. The Unicode tests check
all NFC invariants for every row of `NormalizationTest.txt`, plus the required
identity check for assigned scalars absent from Part 1.
