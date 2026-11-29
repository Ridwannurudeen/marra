import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { EngineError } from "../src/errors.js";
import { NUMBER_AMOUNT_PROFILES, NUMBER_RULES } from "../src/number-rules.js";
import { parse, spell, spellAmount } from "../src/numbers.js";
import type { NumberMoneyProfile } from "../src/numbers.js";
import { MONEY_PROFILES } from "../src/typing.js";
import { assertSpokenDistinct } from "./number-properties.js";

const languages = ["pcm", "ig", "yo", "zh", "ar", "es", "pt", "bn", "id", "am", "so", "ak", "ur", "zu"] as const;
const fixture = JSON.parse(await readFile(new URL("../../vectors/numbers.json", import.meta.url), "utf8")) as {
  sampling: { numbers: number[] };
};
const localProfiles: Record<typeof languages[number], NumberMoneyProfile> = {
  pcm: "NGN_DOT", ig: "NGN_DOT", yo: "NGN_DOT", zh: "CNY_DOT", ar: "EGP_DOT", es: "MXN_DOT",
  pt: "BRL_COMMA", bn: "BDT_DOT", id: "IDR_DOT", am: "ETB_DOT", so: "SOS_DOT", ak: "GHS_DOT",
  ur: "PKR_DOT", zu: "ZAR_DOT",
};
const highValues = [...new Set([...fixture.sampling.numbers,
  ...[100, 1000, 10_000, 20_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 1_000_000_000].flatMap(scale =>
    [1, 2, 3, 9, 10, 11, 20, 21, 99, 101, 102, 200, 999].flatMap(coefficient =>
      [0, 1, 2, 10, 11, 99, 100, 101, 1000, scale - 1].filter(remainder => remainder < scale)
        .map(remainder => coefficient * scale + remainder).filter(n => n <= 999_999_999_999)))
])].sort((a, b) => a - b);
const dense = Array.from({ length: 1_200_001 }, (_, n) => n);
const collisionIntegers = [...dense, ...highValues.filter(n => n > 1_200_000)];
const collisionAmounts = [...dense, ...highValues.flatMap(major =>
  Array.from({ length: 100 }, (_, minor) => major * 100 + minor)).filter(n => n > 1_200_000)];
const rejected = (stage: string) => (error: unknown) => error instanceof EngineError && error.stage === stage;

for (const lang of languages) {
  test(`${lang} round trips every value below 10,000 and sampled scale combinations`, () => {
    const values = [...new Set([...Array.from({ length: 10_000 }, (_, n) => n), ...highValues])];
    const forms = new Set<string>();
    for (const n of values) {
      const text = spell(lang, n);
      assert(!forms.has(text), `${lang}/${n}: duplicate spelling ${text}`);
      forms.add(text);
      assert.equal(parse(lang, text), n, `${lang}/${n}: ${text}`);
    }
  });
  test(`${lang} dense punctuation-free integer forms are distinct (${collisionIntegers.length} values)`, () => {
    assertSpokenDistinct(collisionIntegers, n => spell(lang, n));
  });
  test(`${lang} dense local amounts and every sampled minor remainder are distinct`, () => {
    const profile = localProfiles[lang];
    const whole = profile === "IDR_DOT" || profile === "SOS_DOT";
    assertSpokenDistinct(whole ? collisionIntegers : collisionAmounts, n => spellAmount(lang, profile, String(n)));
  });
  test(`${lang} whole amounts drop minor zero and reject unsupported currencies`, () => {
    const profile = localProfiles[lang];
    const data = NUMBER_RULES[lang];
    const whole = profile === "IDR_DOT" || profile === "SOS_DOT";
    const omitZeroMajor = Object.values(data.currencies).some(currency => "omitZeroMajor" in currency && currency.omitZeroMajor);
    for (const major of [0, 1, 2, 11, 101, 1000, 1_000_000, 999_999_999_999]) {
      const words = spellAmount(lang, profile, String(major * (whole ? 1 : 100)));
      if (whole) assert(words.length > 0);
      else {
        const joined = spellAmount(lang, profile, String(BigInt(major) * 100n + 1n));
        if (major === 0 && omitZeroMajor) assert(!joined.startsWith(words), joined);
        else assert(joined.startsWith(words + data.amount.join), joined);
        assert.notEqual(joined, words);
      }
    }
    assert.throws(() => spellAmount(lang, "NONE", "1"), rejected("number-profile"));
    assert.throws(() => spellAmount(lang, "USD_DOT", "1"), rejected("number-profile"));
    const maximum = 999_999_999_999n * (whole ? 1n : 100n) + (whole ? 0n : 99n);
    assert(spellAmount(lang, profile, String(maximum)).length > 0);
    assert.throws(() => spellAmount(lang, profile, String(maximum + 1n)), rejected("number-range"));
  });
  test(`${lang} parse admits only canonical forms across the supported range`, () => {
    for (const n of [0, 1, 21, 101, 10_001, 20_001, 101_000_001, 999_999_999_999]) {
      const words = spell(lang, n);
      assert.throws(() => parse(lang, " " + words), rejected("number-words"));
      assert.throws(() => parse(lang, words + " "), rejected("number-words"));
    }
    assert.throws(() => spell(lang, 1_000_000_000_000), rejected("number-range"));
  });
}

test("Chinese four-digit gaps and internal tens have independent expected forms", () => {
  for (const [n, words] of [[0, "零"], [10, "十"], [11, "十一"], [101, "一百零一"], [110, "一百一十"],
    [1010, "一千零一十"], [10_001, "一万零一"], [100_010_000, "一亿零一万"],
    [100_100_000, "一亿零十万"], [100_000_001, "一亿零一"]] as const) {
    assert.equal(spell("zh", n), words);
    assert.equal(parse("zh", words), n);
  }
  assert.equal(spellAmount("zh", "CNY_DOT", "1234"), "十二元三角四分");
  for (const words of ["一十", "一百零一十", "一亿一万"]) assert.throws(() => parse("zh", words), rejected("number-words"));
});

test("Chinese uses 两 for standalone scale coefficients and keeps 二 in final digits", () => {
  for (const [n, words] of [[2, "二"], [12, "十二"], [20, "二十"], [22, "二十二"], [102, "一百零二"],
    [200, "二百"], [202, "二百零二"], [2000, "两千"], [2002, "两千零二"], [2012, "两千零一十二"],
    [20_000, "两万"], [22_000, "两万两千"], [220_000, "二十二万"], [2_000_000, "二百万"],
    [200_000_000, "两亿"], [200_020_002, "两亿零两万零二"], [2_200_000_000, "二十二亿"]] as const) {
    assert.equal(spell("zh", n), words);
    assert.equal(parse("zh", words), n);
  }
  for (const words of ["两", "两十", "十两", "一百零两", "两百", "二千", "二万", "二亿", "两千零两", "两十两万"])
    assert.throws(() => parse("zh", words), rejected("number-words"));
});

test("Chinese amounts split 角 and 分, bridge an empty 角 slot and omit zero units", () => {
  for (const [minorUnits, words] of [["0", "零元"], ["1", "一分"], ["2", "二分"], ["5", "五分"],
    ["10", "一角"], ["20", "二角"], ["50", "五角"], ["55", "五角五分"], ["100", "一元"],
    ["102", "一元零二分"], ["200", "两元"], ["202", "两元零二分"], ["205", "两元零五分"],
    ["220", "两元二角"], ["250", "两元五角"], ["1050", "十元五角"], ["1234", "十二元三角四分"],
    ["2002", "二十元零二分"], ["2222", "二十二元二角二分"], ["10202", "一百零二元零二分"],
    ["200000", "两千元"], ["2000000", "两万元"], ["20000000000", "两亿元"]] as const)
    assert.equal(spellAmount("zh", "CNY_DOT", minorUnits), words);
});

test("Arabic counted nouns use dual, plural, accusative and construct forms", () => {
  for (const [minor, words] of [["100", "جنيه واحد"], ["200", "جنيهان"], ["300", "ثلاثة جنيهات"],
    ["1100", "أحد عشر جنيها"], ["20000", "مائتا جنيه"], ["200000", "ألفا جنيه"],
    ["1100000", "أحد عشر ألف جنيه"], ["10100", "مائة جنيه وجنيه واحد"],
    ["202", "جنيهان وقرشان"]] as const) assert.equal(spellAmount("ar", "EGP_DOT", minor), words);
  for (const [n, words] of [[2, "اثنان"], [11, "أحد عشر"], [200, "مائتان"], [2000, "ألفان"],
    [3000, "ثلاثة آلاف"], [11_000, "أحد عشر ألفا"]] as const) assert.equal(spell("ar", n), words);
});

test("Spanish apocope, Portuguese connectors and Zulu concord apply at the noun boundary", () => {
  assert.equal(spell("es", 21), "veintiuno");
  assert.equal(spell("es", 21_000), "veintiún mil");
  assert.equal(spellAmount("es", "MXN_DOT", "2101"), "veintiún pesos y un centavo");
  assert.equal(spell("pt", 100), "cem");
  assert.equal(spell("pt", 101), "cento e um");
  assert.equal(spell("pt", 1001), "mil e um");
  assert.equal(spell("pt", 1101), "mil cento e um");
  assert.equal(spellAmount("zu", "ZAR_DOT", "100"), "irandi elilodwa");
  assert.equal(spellAmount("zu", "ZAR_DOT", "20000"), "amarandi angamakhulu amabili");
  assert.equal(spellAmount("zu", "ZAR_DOT", "100000"), "amarandi ayinkulungwane");
});

test("new canonical data, source comments, review samples and legacy fixtures stay synchronized", async () => {
  assert.deepEqual(Object.keys(NUMBER_RULES), ["en", "fr", "sw", "hi", "ha", "ny", ...languages]);
  assert.deepEqual(Object.keys(MONEY_PROFILES), ["NGN_DOT", "KES_DOT", "TZS_DOT", "INR_DOT", "USD_DOT",
    "EUR_DOT", "EUR_COMMA", "GBP_DOT", "ZMW_DOT", "XOF_COMMA", "MZN_COMMA", "IDR_COMMA", "SAR_ARABIC", "GHS_DOT", "NONE"]);
  assert.deepEqual(NUMBER_AMOUNT_PROFILES, JSON.parse(await readFile(new URL("../../numbers/profiles.json", import.meta.url), "utf8")));
  const review = await readFile(new URL("../../NUMBERS-REVIEW.md", import.meta.url), "utf8");
  for (const lang of languages) {
    const data = NUMBER_RULES[lang];
    assert.deepEqual(data, JSON.parse(await readFile(new URL(`../../numbers/${lang}.json`, import.meta.url), "utf8")));
    assert.equal(data.review.status, "needs-native-speaker");
    assert(data.review.sources.length > 0);
    assert(data.nativeQuestions.length >= 3);
    const notes = await readFile(new URL(`../../numbers/${lang}.notes.md`, import.meta.url), "utf8");
    assert(notes.includes("<!--"), lang + ": source comments");
    const section = review.split(`## ${lang} ·`)[1]?.split("\n## ")[0];
    assert.equal(section?.split("\n").filter(line => /^\| [A-Z]{3} /.test(line)).length, 20, lang);
  }
  assert.equal(createHash("sha256").update(await readFile(new URL("../../vectors/numbers.json", import.meta.url))).digest("hex").toUpperCase(),
    "2E92795C8CA9DF09ECF0ECB3CCEA03C9ECE049CEF7410F762E234310FD9D3AEA");
});

test("Chinese malformed phrases at the public length bound fail as number-words", () => {
  assert.throws(() => parse("zh", "一千".repeat(2048)), rejected("number-words"));
});
