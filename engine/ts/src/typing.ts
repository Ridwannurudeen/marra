import { reject } from "./errors.js";
import { category, decimal, normalize, validateCapture } from "./unicode.js";
import { detectDiscriminators } from "./lexicon.js";
import { arbitrateTypedSpans, copiedIdentifierOccurs, isMaskedPhone } from "./typed-spans.js";

export const SLOT_IDS = [
  "amount", "currency", "direction", "counterparty", "balance", "date",
  "reference", "account", "holderName", "time", "fee", "availableBalance",
  "phone", "branch", "other",
] as const;

export type Slot = typeof SLOT_IDS[number];
export type CapturableSlot = Exclude<Slot, "direction">;
export type TypingSlot = CapturableSlot | "redacted";
export type Direction = "debit" | "credit" | "none";

export const MONEY_PROFILES = {
  NGN_DOT: { currency: "NGN", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["₦", "N"] },
  KES_DOT: { currency: "KES", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["Kshs", "KSH", "Ksh", "KSh"] },
  TZS_DOT: { currency: "TZS", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["Tshs", "TSH", "TSh", "Tsh"] },
  INR_DOT: { currency: "INR", decimal: ".", group: ",", indian: true, minorDigits: 2, symbols: ["₹", "Rs.", "Rs"] },
  USD_DOT: { currency: "USD", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["US$", "$"] },
  EUR_DOT: { currency: "EUR", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["€"] },
  EUR_COMMA: { currency: "EUR", decimal: ",", group: " ", indian: false, minorDigits: 2, symbols: ["€"] },
  GBP_DOT: { currency: "GBP", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["UK£", "£"] },
  ZMW_DOT: { currency: "ZMW", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["K"] },
  XOF_COMMA: { currency: "XOF", decimal: ",", group: " ", indian: false, minorDigits: 0, symbols: ["FCFA", "F CFA", "CFA"] },
  MZN_COMMA: { currency: "MZN", decimal: ",", group: " ", indian: false, minorDigits: 2, symbols: ["MT"] },
  IDR_COMMA: { currency: "IDR", decimal: ",", group: ".", indian: false, minorDigits: 2, symbols: ["Rp"] },
  SAR_ARABIC: { currency: "SAR", decimal: "٫", group: "٬", indian: false, minorDigits: 2, symbols: ["ر.س."] },
  GHS_DOT: { currency: "GHS", decimal: ".", group: ",", indian: false, minorDigits: 2, symbols: ["GH₵", "₵", "GH¢"] },
  NONE: { currency: null, decimal: "", group: "", indian: false, minorDigits: 0, symbols: [] },
} as const;

export type MoneyProfile = keyof typeof MONEY_PROFILES;
export interface TypingPlan {
  version: "TYPING-A";
  direction: Direction;
  moneyProfile: MoneyProfile;
  slots: TypingSlot[];
}

export type Fields = Record<Exclude<Slot, "other" | "direction">, string | null> & {
  direction: Direction;
  other: string[] | null;
};

export function exactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

export function validateTyping(plan: unknown, blankCount?: number): asserts plan is TypingPlan {
  if (!exactKeys(plan, ["version", "direction", "moneyProfile", "slots"]) ||
      plan.version !== "TYPING-A" || typeof plan.direction !== "string" || !["debit", "credit", "none"].includes(plan.direction) ||
      typeof plan.moneyProfile !== "string" || !Object.hasOwn(MONEY_PROFILES, plan.moneyProfile) ||
      !Array.isArray(plan.slots)) {
    reject("typing", "typing:plan-shape");
  }
  if (plan.slots.length < 1 || plan.slots.length > 15 ||
      (blankCount !== undefined && plan.slots.length !== blankCount)) reject("typing", "typing:blank-count");
  if (!plan.slots.every(slot => slot === "redacted" || typeof slot === "string" && slot !== "direction" &&
      SLOT_IDS.includes(slot as Slot))) reject("typing", "typing:slot");
  if (plan.moneyProfile === "NONE" && plan.slots.some(slot =>
    ["amount", "fee", "balance", "availableBalance", "currency"].includes(slot))) reject("typing", "typing:money-profile-required");
}

function digits(text: string, uniform: boolean): string {
  let result = "";
  let block: number | undefined;
  for (const scalar of text) {
    const cp = scalar.codePointAt(0)!;
    const value = decimal(cp);
    if (value === null) reject("typing", "typing:digit");
    const currentBlock = cp - value;
    if (uniform && block !== undefined && block !== currentBlock) reject("typing", "typing:mixed-digits");
    block = currentBlock;
    result += String(value);
  }
  return result;
}

export function parseMoney(surface: string, profileName: MoneyProfile, signed = false): { minor: string; currency: string } {
  validateCapture(surface);
  const profile = MONEY_PROFILES[profileName];
  if (!profile || profile.currency === null) reject("typing", "typing:money-profile");
  let text = surface;
  const markers = [profile.currency, ...profile.symbols];
  const punctuation = text.slice(-1);
  const body = text.slice(0, -1);
  const prefix = markers.find(marker => body.startsWith(marker));
  const numberBody = prefix === undefined ? body : body.slice(prefix.length);
  // A decimal/group separator needs a currency suffix or an existing fraction to prove it is outside the number.
  if (".,;:!?؛؟".includes(punctuation) && !markers.some(marker => text.endsWith(marker)) &&
      (punctuation !== profile.decimal && punctuation !== profile.group ||
       markers.some(marker => body.endsWith(marker)) ||
       profile.minorDigits > 0 && numberBody.includes(profile.decimal) &&
       !numberBody.endsWith(profile.decimal) && !numberBody.endsWith(profile.group))) text = body;
  for (const marker of markers) {
    if (text.startsWith(marker)) {
      text = text.slice(marker.length);
      if (text.startsWith(" ")) text = text.slice(1);
      break;
    }
    if (text.endsWith(marker)) {
      text = text.slice(0, -marker.length);
      if (text.endsWith(" ")) text = text.slice(0, -1);
      break;
    }
  }
  let negative = false;
  if (text.startsWith("-")) {
    if (!signed) reject("typing", "typing:money-sign");
    negative = true;
    text = text.slice(1);
  }
  const parts = text.split(profile.decimal);
  if (parts.length > 2 || (parts.length === 2 && profile.minorDigits === 0)) reject("typing", "typing:money-decimal");
  const integer = parts[0];
  const fraction = parts.length === 2 ? parts[1] : "";
  if (integer.length === 0 || (parts.length === 2 && (fraction.length === 0 || [...fraction].length > profile.minorDigits))) reject("typing", "typing:money-fraction");
  const groups = integer.split(profile.group);
  if (groups.length > 1) {
    const lengths = groups.map(group => [...group].length);
    if (profile.indian) {
      if (lengths[0] < 1 || lengths[0] > 2 || lengths[lengths.length - 1] !== 3 ||
          lengths.slice(1, -1).some(length => length !== 2)) reject("typing", "typing:money-indian-grouping");
    } else if (lengths[0] < 1 || lengths[0] > 3 || lengths.slice(1).some(length => length !== 3)) reject("typing", "typing:money-grouping");
  }
  const allDigits = groups.join("") + fraction;
  const mapped = digits(allDigits, true);
  const fractionLength = [...fraction].length;
  const padded = mapped + "0".repeat(profile.minorDigits - fractionLength);
  const minor = BigInt(padded).toString();
  return { minor: negative && minor !== "0" ? `-${minor}` : minor, currency: profile.currency };
}

export function parseTime(surface: string): string {
  validateCapture(surface);
  const twelveHour = / ?([ap])(?:m|\.m\.)$/i.exec(surface);
  if (twelveHour !== null) {
    const parts = surface.slice(0, twelveHour.index).split(":");
    if (parts.length !== 2 || [...parts[0]].length < 1 || [...parts[0]].length > 2 || [...parts[1]].length !== 2) reject("typing", "typing:time12-shape");
    const hour = Number(digits(parts[0], false));
    const minute = digits(parts[1], false);
    if (hour < 1 || hour > 12 || Number(minute) > 59) reject("typing", "typing:time12-range");
    const mappedHour = hour % 12 + (twelveHour[1].toLowerCase() === "p" ? 12 : 0);
    return `${String(mappedHour).padStart(2, "0")}:${minute}`;
  }
  const parts = surface.split(":");
  if ((parts.length !== 2 && parts.length !== 3) || parts.some(part => [...part].length !== 2)) reject("typing", "typing:time24-shape");
  const mapped = parts.map(part => digits(part, false));
  if (Number(mapped[0]) > 23 || mapped.slice(1).some(part => Number(part) > 59)) reject("typing", "typing:time24-range");
  return mapped.join(":");
}

export function parseSlot(surface: string, slot: CapturableSlot, profile: MoneyProfile): string {
  validateCapture(surface);
  const length = [...surface].length;
  if (["amount", "balance", "fee", "availableBalance"].includes(slot)) {
    return parseMoney(surface, profile, slot === "balance" || slot === "availableBalance").minor;
  }
  if (slot === "currency") {
    const money = MONEY_PROFILES[profile];
    if (!money || money.currency === null || (surface !== money.currency && !(money.symbols as readonly string[]).includes(surface))) reject("typing", "typing:currency-shape");
    return money.currency;
  }
  if (slot === "time") return parseTime(surface);
  if (slot === "date") {
    if (length > 64 || ![...surface].some(scalar => decimal(scalar.codePointAt(0)!) !== null) ||
        [...surface].some(scalar => {
          const cat = category(scalar.codePointAt(0)!);
          return !cat.startsWith("L") && !cat.startsWith("M") && cat !== "Nd" && !" /-.,:".includes(scalar);
        })) reject("typing", "typing:date-shape");
  } else if (slot === "reference" || slot === "account") {
    if (length > 128) reject("typing", "typing:identifier-length");
  } else if (slot === "phone") {
    if (isMaskedPhone(surface)) return surface;
    const body = surface.startsWith("+") ? surface.slice(1) : surface;
    let count = 0;
    for (const scalar of body) {
      if (decimal(scalar.codePointAt(0)!) !== null) count++;
      else if (!" -()".includes(scalar)) reject("typing", "typing:phone-shape");
    }
    if (count < 3 || count > 15) reject("typing", "typing:phone-length");
  } else if (length > 256) reject("typing", "typing:text-length");
  return surface;
}

export function emptyFields(direction: Direction): Fields {
  return { amount: null, currency: null, direction, counterparty: null, balance: null,
    date: null, reference: null, account: null, holderName: null, time: null, fee: null,
    availableBalance: null, phone: null, branch: null, other: null };
}

export function extract(captures: readonly string[], plan: TypingPlan, anchors: readonly string[] = []): Fields {
  validateTyping(plan, captures.length);
  const copied = emptyFields(plan.direction);
  const visible = captures.map((capture, i) => {
    validateCapture(capture);
    if (detectDiscriminators(capture).roles.length > 0) reject("discriminator");
    const slot = plan.slots[i];
    if (slot === "redacted") return " | ";
    if (slot === "other") (copied.other ??= []).push(capture);
    else if (copied[slot] === null) copied[slot] = capture;
    return capture;
  });
  const anchored = anchors.length === captures.length + 1;
  const text = anchored ? anchors[0] + visible.map((capture, i) => capture + anchors[i + 1]).join("") : visible.join(" | ");
  const direction = anchors.some(anchor => detectDiscriminators(anchor).roles.includes("failed"))
    ? arbitrateTypedSpans(text, copied, plan.moneyProfile).direction : plan.direction;
  const result = emptyFields(direction);
  let nextStart = anchored ? anchors[0].length : 0;
  for (const [i, capture] of captures.entries()) {
    const start = nextStart;
    nextStart += visible[i].length + (anchored ? anchors[i + 1].length : " | ".length);
    const slot = plan.slots[i];
    if (slot === "redacted") continue;
    let core = capture;
    if (["counterparty", "holderName", "branch", "reference", "date", "time", "other"].includes(slot)) {
      const frame = anchored ? anchors[i] + capture + anchors[i + 1] : capture;
      const local = { ...emptyFields(direction), [slot]: slot === "other" ? [capture] : capture };
      const projection = arbitrateTypedSpans(frame, local, plan.moneyProfile)[slot];
      const value = Array.isArray(projection) ? (projection.length === 1 ? projection[0] : null) : projection;
      if (typeof value === "string" && value && capture.includes(value)) core = value;
    }
    if (slot === "phone" && isMaskedPhone(core) && !copiedIdentifierOccurs(text, core, start)) reject("typing", "typing:phone-shape");
    const value = parseSlot(core, slot, plan.moneyProfile);
    if (slot === "other") (result.other ??= []).push(value);
    else {
      if (result[slot] !== null && result[slot] !== value) reject("typing", "typing:duplicate-slot");
      result[slot] = value;
    }
    if (["amount", "balance", "fee", "availableBalance"].includes(slot)) result.currency = MONEY_PROFILES[plan.moneyProfile].currency;
  }
  const currency = MONEY_PROFILES[plan.moneyProfile].currency;
  const publicCurrencies = new Set<string | null>(Object.values(MONEY_PROFILES).map(profile => profile.currency));
  for (const anchor of anchors) {
    if (anchor === "") continue;
    for (const token of normalize(anchor).split(" ")) {
      if (!publicCurrencies.has(token)) continue;
      if (token !== currency || (result.currency !== null && result.currency !== token)) reject("currency");
      result.currency = token;
    }
  }
  return result;
}
