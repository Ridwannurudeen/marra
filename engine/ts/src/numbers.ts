import { NUMBER_AMOUNT_PROFILES, NUMBER_RULES } from "./number-rules.js";
import { reject } from "./errors.js";
import { MONEY_PROFILES } from "./typing.js";
import type { MoneyProfile } from "./typing.js";

type Endings = readonly (readonly [string, string])[];
interface CountedNoun {
  context?: string;
  one: string;
  two: string;
  singular: string;
  plural: string;
  accusative: string;
}
interface TensRule {
  value: number;
  base: number;
  words: string;
  join: string;
  unitJoins?: Readonly<Record<string, string>>;
  exactWords?: string;
}
interface ScaleRule {
  value: number;
  singular: string;
  plural: string;
  exactPlural?: string;
  order: "coefficient-first" | "scale-first";
  omitOne: boolean;
  omitOneAtStart?: boolean;
  join: string;
  remainderJoin: string;
  remainderJoins?: readonly { below?: number; divisibleBy?: number; join: string }[];
  remainderOrder?: "remainder-first";
  coefficientTerminal: boolean;
  coefficientWords?: Readonly<Record<string, string>>;
  headWords?: Readonly<Record<string, string>>;
  coefficientContext?: string;
  remainderContext?: string;
  counted?: CountedNoun;
}
interface CurrencyRule {
  major: readonly [string, string];
  minor: readonly [string, string];
  majorWords?: Readonly<Record<string, string>>;
  minorParts?: readonly { value: number; labels: readonly [string, string] }[];
  minorZeroJoin?: string;
  omitZeroMajor?: boolean;
  ending?: readonly [string, string];
  endings?: Endings;
  minorEndings?: Endings;
  majorContext?: string;
  minorContext?: string;
  majorCounts?: CountedNoun;
  minorCounts?: CountedNoun;
}
interface NumberRule {
  units: readonly string[];
  tens: readonly TensRule[];
  scales: readonly ScaleRule[];
  nonterminalEndings?: Endings;
  contexts?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  counted?: {
    modulus: number;
    pluralFrom: number;
    pluralTo: number;
    accusativeFrom: number;
    tailJoin: string;
    constructEndings: Endings;
  };
  amount: {
    join: string;
    order: "number-first" | "currency-first";
    singularValues: readonly number[];
    ofScale?: number;
    ofJoin?: string;
    unitJoin?: string;
    numberFirstValues?: readonly number[];
    numberFirstFrom?: number;
    componentWords?: Readonly<Record<string, string>>;
  };
  currencies: Readonly<Record<string, CurrencyRule>>;
}

export type NumberMoneyProfile = MoneyProfile | keyof typeof NUMBER_AMOUNT_PROFILES;
const MAXIMUM = 999_999_999_999;
const maximumWordLengths = new WeakMap<NumberRule, number>();

function rules(lang: string): NumberRule {
  if (typeof lang !== "string" || !Object.hasOwn(NUMBER_RULES, lang)) reject("number-language");
  return NUMBER_RULES[lang as keyof typeof NUMBER_RULES] as NumberRule;
}

function replaceEnding(words: string, endings: Endings = []): string {
  for (const [from, to] of endings) if (words.endsWith(from)) return words.slice(0, -from.length) + to;
  return words;
}

function contextWords(data: NumberRule, words: string, context?: string): string {
  for (const [from, to] of Object.entries(data.contexts?.[context ?? ""] ?? {})) {
    if (words.startsWith(from)) return to + words.slice(from.length);
  }
  return words;
}

function countedWords(data: NumberRule, n: number, noun: CountedNoun): string {
  if (n === 1) return noun.one;
  if (n === 2) return noun.two;
  const counted = data.counted!;
  const tail = n % counted.modulus;
  if (n > counted.modulus && (tail === 1 || tail === 2)) {
    return countedWords(data, n - tail, noun) + counted.tailJoin + countedWords(data, tail, noun);
  }
  const words = replaceEnding(contextWords(data, render(data, n, true), noun.context), counted.constructEndings);
  const label = tail >= counted.pluralFrom && tail <= counted.pluralTo ? noun.plural
    : tail >= counted.accusativeFrom ? noun.accusative : noun.singular;
  return words + " " + label;
}

function render(data: NumberRule, n: number, terminal: boolean, initial = true): string {
  let words: string;
  if (n < data.units.length) words = data.units[n];
  else {
    const scale = data.scales.find(entry => n >= entry.value);
    if (scale) {
      const coefficient = Math.floor(n / scale.value);
      const remainder = n % scale.value;
      const label = coefficient === 1 ? scale.singular
        : remainder === 0 && terminal && scale.exactPlural !== undefined ? scale.exactPlural : scale.plural;
      const count = contextWords(data, scale.coefficientWords?.[coefficient]
        ?? render(data, coefficient, scale.coefficientTerminal), scale.coefficientContext);
      const head = scale.counted ? countedWords(data, coefficient, scale.counted)
        : scale.headWords?.[coefficient] ?? (coefficient === 1 && (scale.omitOne || scale.omitOneAtStart && initial) ? label
          : scale.order === "coefficient-first" ? count + scale.join + label : label + scale.join + count);
      if (remainder === 0) words = head;
      else {
        const join = scale.remainderJoins?.find(entry => (entry.below === undefined || remainder < entry.below)
          && (entry.divisibleBy === undefined || remainder % entry.divisibleBy === 0))?.join ?? scale.remainderJoin;
        const tail = contextWords(data, render(data, remainder, terminal, false), scale.remainderContext);
        words = scale.remainderOrder === "remainder-first" ? tail + join + head : head + join + tail;
      }
    } else {
      const tens = data.tens.find(entry => n >= entry.value)!;
      const remainder = n - tens.base;
      words = remainder === 0 ? terminal ? tens.exactWords ?? tens.words : tens.words
        : tens.words + (tens.unitJoins?.[remainder] ?? tens.join) + render(data, remainder, terminal, false);
    }
  }
  return terminal ? words : replaceEnding(words, data.nonterminalEndings);
}

function maximumWordLength(data: NumberRule): number {
  const cached = maximumWordLengths.get(data);
  if (cached !== undefined) return cached;
  const memo = new Map<number, number>();
  const longest = (words: readonly (string | undefined)[]): number => Math.max(0, ...words.map(word => word?.length ?? 0));
  const growth = (endings: Endings = []): number => Math.max(0, ...endings.map(([from, to]) => to.length - from.length));
  const contextGrowth = (context?: string): number => growth(Object.entries(data.contexts?.[context ?? ""] ?? {}));
  const bound = (limit: number): number => {
    const cached = memo.get(limit);
    if (cached !== undefined) return cached;
    let length = longest(data.units.slice(0, limit + 1));
    for (let i = 0; i < data.tens.length; i++) {
      const tens = data.tens[i];
      const upper = Math.min(limit, i === 0 ? 99 : data.tens[i - 1].value - 1);
      if (upper < tens.value) continue;
      length = Math.max(length, longest([tens.words, tens.exactWords]));
      if (upper > tens.base) length = Math.max(length, tens.words.length
        + longest([tens.join, ...Object.values(tens.unitJoins ?? {})]) + bound(upper - tens.base));
    }
    for (let i = 0; i < data.scales.length; i++) {
      const scale = data.scales[i];
      const upper = Math.min(limit, i === 0 ? MAXIMUM : data.scales[i - 1].value - 1);
      if (upper < scale.value) continue;
      const coefficient = Math.floor(upper / scale.value);
      const overrides = (words: Readonly<Record<string, string>> = {}): string[] =>
        Object.entries(words).filter(([n]) => Number(n) <= coefficient).map(([, word]) => word);
      const count = Math.max(bound(coefficient), longest(overrides(scale.coefficientWords))) + contextGrowth(scale.coefficientContext);
      const noun = scale.counted;
      // Counted forms can add one final 1/2 clause; all optional joins overestimate the bound.
      const head = noun ? Math.max(noun.one.length, noun.two.length, bound(coefficient)
        + growth(data.counted!.constructEndings) + 1 + longest([noun.singular, noun.plural, noun.accusative])
        + data.counted!.tailJoin.length + longest([noun.one, noun.two]))
        : Math.max(count + scale.join.length + longest([scale.singular, scale.plural, scale.exactPlural]), longest(overrides(scale.headWords)));
      length = Math.max(length, head + longest([scale.remainderJoin, ...scale.remainderJoins?.map(entry => entry.join) ?? []])
        + bound(scale.value - 1) + contextGrowth(scale.remainderContext));
    }
    length += growth(data.nonterminalEndings);
    memo.set(limit, length);
    return length;
  };
  const length = bound(MAXIMUM);
  maximumWordLengths.set(data, length);
  return length;
}

export function spell(lang: string, n: number): string {
  const data = rules(lang);
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0 || n > MAXIMUM) reject("number-range");
  return render(data, n, true);
}

export function spellAmount(lang: string, profile: NumberMoneyProfile, minorUnits: string): string {
  const data = rules(lang);
  if (typeof profile !== "string" || profile === "NONE") reject("number-profile");
  const money = Object.hasOwn(MONEY_PROFILES, profile) ? MONEY_PROFILES[profile as MoneyProfile]
    : Object.hasOwn(NUMBER_AMOUNT_PROFILES, profile) ? NUMBER_AMOUNT_PROFILES[profile as keyof typeof NUMBER_AMOUNT_PROFILES] : null;
  if (!money || money.currency === null || !Object.hasOwn(data.currencies, money.currency)) reject("number-profile");
  if (typeof minorUnits !== "string" || minorUnits.length === 0 || minorUnits.length > 14 ||
      (minorUnits.length > 1 && minorUnits[0] === "0") || [...minorUnits].some(scalar => scalar < "0" || scalar > "9")) reject("number-range");
  const divisor = 10n ** BigInt(money.minorDigits);
  const minor = BigInt(minorUnits);
  const major = minor / divisor;
  if (major > BigInt(MAXIMUM)) reject("number-range");
  const currency = data.currencies[money.currency];
  const component = (n: number, key: "major" | "minor", labels = currency[key]): string => {
    const noun = key === "major" ? currency.majorCounts : currency.minorCounts;
    if (noun) return countedWords(data, n, noun);
    let words = (key === "major" ? currency.majorWords?.[n] : undefined)
      ?? data.amount.componentWords?.[n] ?? render(data, n, true);
    words = contextWords(data, words, key === "major" ? currency.majorContext : currency.minorContext);
    const endings = key === "major" ? currency.endings ?? (currency.ending ? [currency.ending] : []) : currency.minorEndings;
    words = replaceEnding(words, endings);
    const label = labels[data.amount.singularValues.includes(n) ? 0 : 1];
    const join = data.amount.ofScale !== undefined && n !== 0 && n % data.amount.ofScale === 0 ? data.amount.ofJoin! : data.amount.unitJoin ?? " ";
    const numberFirst = data.amount.order === "number-first" || data.amount.numberFirstValues?.includes(n)
      || data.amount.numberFirstFrom !== undefined && n >= data.amount.numberFirstFrom;
    return numberFirst ? words + join + label : label + (data.amount.unitJoin ?? " ") + words;
  };
  const majorWords = component(Number(major), "major");
  const remainder = Number(minor % divisor);
  if (remainder === 0) return majorWords;
  if (currency.minorParts) {
    let remaining = remainder;
    const parts: string[] = [];
    for (const part of currency.minorParts) {
      const n = Math.floor(remaining / part.value);
      remaining %= part.value;
      if (n !== 0) parts.push(component(n, "minor", part.labels));
    }
    const minorWords = parts.join(data.amount.join);
    if (currency.omitZeroMajor && major === 0n) return minorWords;
    const join = remainder < currency.minorParts[0].value ? currency.minorZeroJoin ?? data.amount.join : data.amount.join;
    return majorWords + join + minorWords;
  }
  return majorWords + data.amount.join + component(remainder, "minor");
}

export function parse(lang: string, words: string): number {
  const data = rules(lang);
  if (typeof words !== "string" || words.length === 0 || words.length > 4096 || words.length > maximumWordLength(data)) reject("number-words");
  const memo = new Map<string, Set<number>>();
  const readEndings = (text: string, endings: Endings = []): Set<number> => {
    const result = new Set(read(text));
    for (const [from, to] of endings) if (text.endsWith(to)) {
      for (const n of read(text.slice(0, -to.length) + from)) result.add(n);
    }
    return result;
  };
  const readContext = (text: string, context?: string): Set<number> => {
    const result = new Set(readEndings(text, data.nonterminalEndings));
    for (const [from, to] of Object.entries(data.contexts?.[context ?? ""] ?? {})) {
      if (text.startsWith(to)) for (const n of readEndings(from + text.slice(to.length), data.nonterminalEndings)) result.add(n);
    }
    return result;
  };
  const readCounted = (text: string, noun: CountedNoun): Set<number> => {
    const result = new Set<number>();
    if (text === noun.one) result.add(1);
    if (text === noun.two) result.add(2);
    for (const label of new Set([noun.singular, noun.plural, noun.accusative])) {
      if (!text.endsWith(" " + label)) continue;
      for (const n of readEndings(text.slice(0, -label.length - 1), data.counted!.constructEndings)) result.add(n);
    }
    for (const [tail, label] of [[1, noun.one], [2, noun.two]] as const) {
      const marker = data.counted!.tailJoin + label;
      if (text.endsWith(marker)) for (const n of readCounted(text.slice(0, -marker.length), noun)) result.add(n + tail);
    }
    return new Set([...result].filter(n => n <= MAXIMUM && countedWords(data, n, noun) === text));
  };
  function read(text: string): Set<number> {
    const cached = memo.get(text);
    if (cached) return cached;
    const values = new Set<number>();
    memo.set(text, values);
    for (let n = 0; n < data.units.length; n++) if (text === data.units[n]) values.add(n);
    for (let i = 0; i < data.tens.length; i++) {
      const tens = data.tens[i];
      const maximum = i === 0 ? 100 : data.tens[i - 1].value;
      if (text === tens.words || text === tens.exactWords) values.add(tens.base);
      for (let remainder = 1; remainder < data.units.length; remainder++) {
        const n = tens.base + remainder;
        if (n < tens.value || n >= maximum) continue;
        if (text === tens.words + (tens.unitJoins?.[remainder] ?? tens.join) + data.units[remainder]) values.add(n);
      }
    }
    for (const scale of data.scales) {
      const heads = (head: string): Set<number> => {
        if (scale.counted) return readCounted(head, scale.counted);
        const result = new Set<number>();
        for (const [n, label] of Object.entries(scale.headWords ?? {})) if (head === label) result.add(Number(n));
        for (const label of new Set([scale.singular, scale.plural, scale.exactPlural].filter((label): label is string => label !== undefined))) {
          if ((scale.omitOne || scale.omitOneAtStart) && head === label) result.add(1);
          const marker = scale.order === "coefficient-first" ? scale.join + label : label + scale.join;
          if (!(scale.order === "coefficient-first" ? head.endsWith(marker) : head.startsWith(marker))) continue;
          const count = scale.order === "coefficient-first" ? head.slice(0, -marker.length) : head.slice(marker.length);
          for (const n of readContext(count, scale.coefficientContext)) result.add(n);
          for (const [n, label] of Object.entries(scale.coefficientWords ?? {})) if (count === label) result.add(Number(n));
        }
        return result;
      };
      const combine = (counts: Set<number>, tail: string): void => {
        if (counts.size === 0) return;
        const remainders = tail === "" ? new Set([0]) : readContext(tail, scale.remainderContext);
        for (const count of counts) for (const remainder of remainders) {
          if (count <= 0 || remainder >= scale.value || count > Math.floor((MAXIMUM - remainder) / scale.value)) continue;
          const n = count * scale.value + remainder;
          if (data.scales.find(entry => n >= entry.value) === scale) values.add(n);
        }
      };
      combine(heads(text), "");
      for (const join of new Set([scale.remainderJoin, ...scale.remainderJoins?.map(entry => entry.join) ?? []])) {
        for (let offset = text.indexOf(join); offset >= 0 && offset <= text.length; offset = text.indexOf(join, offset + 1)) {
          const left = text.slice(0, offset);
          const right = text.slice(offset + join.length);
          if (left !== "" && right !== "") {
            if (scale.remainderOrder === "remainder-first") combine(heads(right), left);
            else combine(heads(left), right);
          }
          if (offset === text.length) break;
        }
      }
    }
    return values;
  }
  const values = [...read(words)].filter(n => render(data, n, true) === words);
  if (values.length !== 1) reject("number-words");
  return values[0];
}
