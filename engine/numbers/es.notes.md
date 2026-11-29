# Mexican Spanish (`es`) number rules

Status: **needs native-speaker review**. The demo is `MXN_DOT`: peso/pesos and
centavo/centavos. Domestic currency names omit the redundant mexicano qualifier.

<!-- Rule: 0–29 atoms, tens plus y, irregular hundred stems, cien versus
ciento, bare mil and millón/millones; long scale through mil millones.
Primary authority: RAE/ASALE Diccionario panhispánico de dudas, cardinales,
table and sections 2–4, 6:
https://www.rae.es/dpd/cardinales
It explicitly gives 16–29 compound spellings, setecientos/novecientos,
1000 mil, 10^9 mil millones and 10^12 un billón. Plain spaces, not y,
separate hundred/thousand/million groups. The 0–100 direct array plus nine
hundred heads encode the irregular lexical material without grammar code. -->

<!-- Rule: masculine apocope of uno and its compounds, including veintiún,
before mil, millón/millones, pesos and centavos, while standalone uno stays
full. Primary authority: RAE/ASALE DPD uno, sections 2.2–2.3:
https://www.rae.es/dpd/uno
The first matching suffix transformation handles veintiuno before the generic
uno suffix; a naive uno→un would incorrectly produce veintiun without accent.
The same first-match list applies separately to major and minor amounts. -->

<!-- Rule: de before a currency noun after an exact nonzero million multiple.
Primary authority: RAE/ASALE DPD cardinales, section 6, noun status of millón
and its multiples, including its example millón de pesos:
https://www.rae.es/dpd/cardinales
Thus un millón de pesos for an exact million, but no de when a lower
number follows the million group; final-one apocope still applies.
The noun remains plural for every amount except exactly one peso/centavo. -->

<!-- Rule: MXN unit names and 100 centavos per peso. Primary issuer source:
Banco de México, decree creating the currency unit, article 1:
https://www.banxico.org.mx/billetes-y-monedas/d/%7BBC672DAE-4644-C05B-57E2-2ECFF669A152%7D.pdf
The denomination spellings were cross-checked against Banco de México's
current banknote/coin list:
https://www.banxico.org.mx/banknotes-and-coins/currently-banknotes-and-coins.html
Using y between major and minor components and omitting a zero minor component
follow this engine's two-component amount contract; native review must confirm
the preferred Mexican banking/radio phrasing. -->

The official ICU source was inspected as an additional lexical reference:
https://raw.githubusercontent.com/unicode-org/icu/main/icu4c/source/data/rbnf/es.txt
Its masculine hundreds contain U+00AD discretionary hyphens in some scale
coefficients. Marra spells those normal words without discretionary hyphens.
Every actual pinned ICU4J 79.1 difference belongs in the generated report with
that orthographic reason or another explicitly sourced reason.

Native questions and 20 generated amounts are in `engine/NUMBERS-REVIEW.md`:
approve mil/millón/mil millones, limited y use, un/veintiún in both components,
de pesos, centavo/centavos, and dropping the zero minor component.
