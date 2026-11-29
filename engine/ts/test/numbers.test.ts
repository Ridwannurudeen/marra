import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { EngineError } from "../src/errors.js";
import { NUMBER_RULES } from "../src/number-rules.js";
import { parse, spell, spellAmount } from "../src/numbers.js";
import { MONEY_PROFILES } from "../src/typing.js";
import type { MoneyProfile } from "../src/typing.js";
import { assertSpokenDistinct, spoken } from "./number-properties.js";

const languages = ["en", "fr", "sw", "hi", "ha", "ny"] as const;
const fixture = JSON.parse(await readFile(new URL("../../vectors/numbers.json", import.meta.url), "utf8")) as {
  sampling: { seed: string; mandatoryCount: number; numbers: number[] };
};

function rejected(stage: string): (error: unknown) => boolean {
  return error => error instanceof EngineError && error.stage === stage;
}

const scaleCombinations = [...new Set([...fixture.sampling.numbers, ...[1_000_000, 1_000_000_000].flatMap(scale =>
  [1, 2, 5, 6, 9, 10, 11, 19, 20, 21, 99, 100, 101, 200, 203, 999].flatMap(coefficient =>
    [0, 1, 2, 5, 6, 9, 10, 11, 19, 20, 21, 99, 100, 101, 200, 203, 999, 1000, 1001, 1999,
      20_001, 21_000, 200_003, 203_000, 999_999, 1_000_001, 1_001_000, 20_001_000, 21_000_000,
      200_003_000, 203_000_000, 999_999_999].filter(remainder => remainder < scale)
      .map(remainder => coefficient * scale + remainder)))])].sort((a, b) => a - b);
const denseCollisionValues = Array.from({ length: 1_200_001 }, (_, n) => n);
const integerCollisionValues = [...denseCollisionValues, ...scaleCombinations.filter(n => n > 1_200_000)];
const amountCollisionValues = [...denseCollisionValues, ...scaleCombinations.flatMap(major =>
  Array.from({ length: 100 }, (_, minor) => major * 100 + minor)).filter(n => n > 1_200_000)];

const localProfiles = { en: "USD_DOT", fr: "EUR_COMMA", sw: "KES_DOT", hi: "INR_DOT", ha: "NGN_DOT", ny: "ZMW_DOT" } as const;
for (const lang of languages) {
  test(`${lang} punctuation-free integer forms are distinct (${integerCollisionValues.length} values)`, () => {
    assertSpokenDistinct(integerCollisionValues, n => spell(lang, n));
  });
  test(`${lang} punctuation-free minor-unit forms are distinct (${amountCollisionValues.length} values)`, () => {
    assertSpokenDistinct(amountCollisionValues, n => spellAmount(lang, localProfiles[lang], String(n)));
  });
  test(`${lang} every profile distinguishes all minor remainders at scale combinations`, () => {
    for (const profile of Object.keys(MONEY_PROFILES) as MoneyProfile[]) {
      if (profile === "NONE") continue;
      const divisor = 10 ** MONEY_PROFILES[profile].minorDigits;
      const values = scaleCombinations.flatMap(major => Array.from({ length: divisor }, (_, minor) => major * divisor + minor));
      assertSpokenDistinct(values, n => spellAmount(lang, profile, String(n)));
    }
  });
}

test("spoken high-group boundaries survive punctuation removal", () => {
  for (const lang of languages) {
    for (const [left, right] of [[20_001, 21_000], [200_003, 203_000],
      [5_001_000, 6_000_000], [20_001_000_000, 21_000_000_000]]) {
      assert.notEqual(spoken(spell(lang, left)), spoken(spell(lang, right)), `${lang}: ${left}/${right}`);
    }
  }
});

test("whole currency amounts omit the zero minor component", () => {
  for (const lang of languages) for (const profile of Object.keys(MONEY_PROFILES) as MoneyProfile[]) {
    if (profile === "NONE" || MONEY_PROFILES[profile].minorDigits === 0) continue;
    const data = NUMBER_RULES[lang];
    const labels = data.currencies[MONEY_PROFILES[profile].currency];
    for (const major of [0, 1, 84, 8400, 20_001, 21_000, 1_000_000]) {
      const words = spellAmount(lang, profile, String(major * 100));
      const withMinor = spellAmount(lang, profile, String(major * 100 + 1));
      const minorLabel = labels.minor[0];
      const oneMinor = data.amount.order === "number-first" ? `${spell(lang, 1)} ${minorLabel}` : `${minorLabel} ${spell(lang, 1)}`;
      assert.equal(withMinor, words + data.amount.join + oneMinor);
    }
  }
});

test("compiled browser rules match canonical UTF-8 JSON and every monetary profile", async () => {
  assert.deepEqual(Object.keys(NUMBER_RULES).slice(0, languages.length), languages);
  for (const lang of languages) {
    const data = NUMBER_RULES[lang];
    const canonical = JSON.parse(await readFile(new URL(`../../numbers/${lang}.json`, import.meta.url), "utf8")) as unknown;
    assert.deepEqual(data, canonical);
    assert.equal(data.version, "NUMBERS-A");
    assert.equal(data.language, lang);
    assert.equal(data.review.status, "needs-native-speaker");
    assert.deepEqual(data.amount.singularValues, lang === "fr" || lang === "hi" ? [0, 1] : [1]);
    assert(data.review.sources.length > 0);
    const words = [...data.units, ...data.tens.map(tens => tens.words), ...data.scales.flatMap(scale => [scale.singular, scale.plural]),
      ...Object.values(data.currencies).flatMap(currency => [...currency.major, ...currency.minor])];
    assert(words.every(word => !word.includes("?") && !word.includes("\ufffd")));
    assert(data.scales.every((scale, index) => index === 0 || scale.value < data.scales[index - 1].value));
    assert(data.tens.every((tens, index) => index === 0 || tens.value < data.tens[index - 1].value));
    for (const profile of Object.values(MONEY_PROFILES)) {
      if (profile.currency !== null) assert(Object.hasOwn(data.currencies, profile.currency));
    }
  }
  assert.equal(spell("fr", 0), "zéro");
  assert.equal(spell("ha", 1), "ɗaya");
  assert.equal(spell("ha", 4), "huɗu");
  assert.equal(spell("hi", 0), "शून्य");
  assert.equal(spell("hi", 1000), "एक हज़ार");
});

test("fixed corpus retains required boundaries and a reproducible seed", () => {
  assert.equal(fixture.sampling.seed, "0x4D415252");
  assert.equal(fixture.sampling.mandatoryCount, 98);
  assert.equal(fixture.sampling.numbers.length, 200);
  assert.equal(new Set(fixture.sampling.numbers).size, 200);
  for (const n of [...Array.from({ length: 22 }, (_, n) => n), ...Array.from({ length: 9 }, (_, n) => (n + 1) * 10),
    99, 100, 101, 999, 1000, 1001, 100_000, 10_000_000, 1_000_000_000, 999_999_999_999]) {
    assert(fixture.sampling.numbers.includes(n), `${n} is missing`);
  }
});

for (const lang of languages) {
  for (const n of fixture.sampling.numbers) {
    test(`${lang} fixed round-trip ${n}`, () => {
      assert.equal(parse(lang, spell(lang, n)), n);
    });
  }
  test(`${lang} all sub-thousand forms are distinct and invertible`, () => {
    const forms = new Set<string>();
    for (let n = 0; n < 1000; n++) {
      const words = spell(lang, n);
      assert(!forms.has(words), `${n} collides with an earlier spelling`);
      forms.add(words);
      assert.equal(parse(lang, words), n);
    }
  });
  test(`${lang} scale boundaries preserve compound coefficients and remainders`, () => {
    for (const n of [20_001, 21_000, 200_003, 203_000, 800_000, 999_000, 1_000_001, 1_001_000, 100_000_000,
      1_000_000_001, 20_001_000_000, 21_000_000_000, 200_003_000_000, 203_000_000_000]) {
      assert.equal(parse(lang, spell(lang, n)), n);
    }
    assert.notEqual(spell(lang, 20_001), spell(lang, 21_000));
    assert.notEqual(spell(lang, 200_003), spell(lang, 203_000));
    assert.notEqual(spell(lang, 51), spell(lang, 60));
  });
}

test("French terminal agreement and traditional et grammar remain explicit", () => {
  for (const [n, words] of [[21, "vingt et un"], [71, "soixante et onze"], [80, "quatre-vingts"], [81, "quatre-vingt-un"],
    [91, "quatre-vingt-onze"], [100, "cent"], [200, "deux cents"], [201, "deux cent un"], [80_000, "quatre-vingt mille"],
    [200_000, "deux cent mille"], [80_000_000, "quatre-vingts millions"], [200_000_000, "deux cents millions"]] as const) {
    assert.equal(spell("fr", n), words);
    assert.equal(parse("fr", words), n);
  }
  for (const words of ["vingt-et-un", "deux cents un", "quatre-vingts mille", "deux cents mille"]) {
    assert.throws(() => parse("fr", words), rejected("number-words"));
  }
  assert.equal(spellAmount("fr", "GBP_DOT", "2101"), "vingt et une livres sterling et un penny");
  assert.equal(spellAmount("fr", "GBP_DOT", "100000000"), "un million de livres sterling");
});

test("Hindi uses hazaar, lakh and crore across the entire supported range", () => {
  assert.equal(spell("hi", 100_000), "एक लाख");
  assert.equal(spell("hi", 10_000_000), "एक करोड़");
  assert.equal(spell("hi", 1_000_000_000), "एक सौ करोड़");
  assert.equal(spell("hi", 999_999_999_999), "निन्यानबे हज़ार नौ सौ निन्यानबे करोड़ निन्यानबे लाख निन्यानबे हज़ार नौ सौ निन्यानबे");
});

test("amounts preserve exact major/minor arithmetic and currency order", () => {
  assert.equal(spellAmount("en", "USD_DOT", "101"), "one US dollar and one cent");
  assert.equal(spellAmount("en", "USD_DOT", "0"), "zero US dollars");
  assert.equal(spellAmount("en", "USD_DOT", "100"), "one US dollar");
  assert.equal(spellAmount("en", "GBP_DOT", "201"), "two British pounds and one penny");
  assert.equal(spellAmount("en", "GBP_DOT", "202"), "two British pounds and two pence");
  assert.equal(spellAmount("fr", "XOF_COMMA", "101"), "cent un francs CFA");
  assert.equal(spellAmount("sw", "KES_DOT", "101"), "shilingi moja na senti moja");
  assert.equal(spellAmount("ha", "NGN_DOT", "101"), "naira ɗaya da kobo ɗaya");
  assert.equal(spellAmount("hi", "INR_DOT", "101"), "एक रुपया और एक पैसा");
  assert.equal(spellAmount("hi", "INR_DOT", "202"), "दो रुपए और दो पैसे");
  assert.equal(spellAmount("ny", "ZMW_DOT", "101"), "kwacha imodzi ndi ngwee imodzi");
  for (const lang of languages) for (const profile of Object.keys(MONEY_PROFILES) as MoneyProfile[]) {
    if (profile === "NONE") continue;
    const digits = MONEY_PROFILES[profile].minorDigits;
    const maximum = (999_999_999_999n * 10n ** BigInt(digits) + 10n ** BigInt(digits) - 1n).toString();
    assert(spellAmount(lang, profile, maximum).length > 0);
    assert.throws(() => spellAmount(lang, profile, (BigInt(maximum) + 1n).toString()), rejected("number-range"));
  }
});

for (const [lang, profile, minor, words] of [
  ["fr", "EUR_DOT", "0", "zéro euro"],
  ["fr", "GBP_DOT", "100", "une livre sterling"],
  ["hi", "INR_DOT", "0", "शून्य रुपया"],
] as const) {
  test(`${lang} ${profile} zero noun agreement`, () => {
    assert.equal(spellAmount(lang, profile, minor), words);
  });
}

test("public number boundaries reject unsupported languages, profiles and invalid values", () => {
  for (const lang of ["und", "en-US", "EN", "__proto__", ""]) {
    assert.throws(() => spell(lang, 1), rejected("number-language"));
    assert.throws(() => parse(lang, "one"), rejected("number-language"));
    assert.throws(() => spellAmount(lang, "USD_DOT", "1"), rejected("number-language"));
  }
  assert.equal(spell("en", -0), spell("en", 0));
  for (const n of [-1, 0.1, NaN, Infinity, -Infinity, 1_000_000_000_000, Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => spell("en", n), rejected("number-range"));
  }
  for (const minor of ["", "00", "01", "-0", "-1", "+1", "1.0", "1e2", " 1", "1 ", "١", "100000000000000"]) {
    assert.throws(() => spellAmount("en", "USD_DOT", minor), rejected("number-range"));
  }
  for (const profile of ["NONE", "UNKNOWN", "__proto__"] as MoneyProfile[]) {
    assert.throws(() => spellAmount("en", profile, "1"), rejected("number-profile"));
  }
});

test("parser rejects malformed, repeated and oversized phrases", () => {
  for (const words of ["", "ONE", " one", "one ", "one  hundred", "one hundred and one", "zero one", "one thousand thousand",
    "one million one billion", "one hundred ".repeat(300).trim(), "one ".repeat(1025)]) {
    assert.throws(() => parse("en", words), rejected("number-words"));
  }
});
