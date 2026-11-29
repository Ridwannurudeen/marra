import { EngineError } from "./errors.js";
import { MONEY_PROFILES, parseMoney } from "./typing.js";
import type { Fields, MoneyProfile } from "./typing.js";

type Span = { start: number; end: number };
type Copied = Partial<Omit<Fields, "direction">>;
interface PrintedMoney { moneyProfile: MoneyProfile; marker: string | null; originalMarker?: string }

const moneySlots = ["amount", "balance", "fee", "availableBalance"] as const;
const personalSlots = ["counterparty", "holderName", "branch", "account", "phone", "reference", "other"] as const;
// English currency display names from ICU 78.3, frozen for identical Android and web decisions.
const currencyCodes = new Set("ADP AED AFA AFN ALK ALL AMD ANG AOA AOK AON AOR ARA ARL ARM ARP ARS ATS AUD AWG AZM AZN BAD BAM BAN BBD BDT BEC BEF BEL BGL BGM BGN BGO BHD BIF BMD BND BOB BOL BOP BOV BRB BRC BRE BRL BRN BRR BRZ BSD BTN BUK BWP BYB BYN BYR BZD CAD CDF CHE CHF CHW CLE CLF CLP CNH CNX CNY COP COU CRC CSD CSK CUC CUP CVE CYP CZK DDM DEM DJF DKK DOP DZD ECS ECV EEK EGP ERN ESA ESB ESP ETB EUR FIM FJD FKP FRF GBP GEK GEL GHC GHS GIP GMD GNF GNS GQE GRD GTQ GWE GWP GYD HKD HNL HRD HRK HTG HUF IDR IEP ILP ILR ILS INR IQD IRR ISJ ISK ITL JMD JOD JPY KES KGS KHR KMF KPW KRH KRO KRW KWD KYD KZT LAK LBP LKR LRD LSL LTL LTT LUC LUF LUL LVL LVR LYD MAD MAF MCF MDC MDL MGA MGF MKD MKN MLF MMK MNT MOP MRO MRU MTL MTP MUR MVP MVR MWK MXN MXP MXV MYR MZE MZM MZN NAD NGN NIC NIO NLG NOK NPR NZD OMR PAB PEI PEN PES PGK PHP PKR PLN PLZ PTE PYG QAR RHD ROL RON RSD RUB RUR RWF SAR SBD SCR SDD SDG SDP SEK SGD SHP SIT SKK SLE SLL SOS SRD SRG SSP STD STN SUR SVC SYP SZL THB TJR TJS TMM TMT TND TOP TPE TRL TRY TTD TWD TZS UAH UAK UGS UGX USD USN USS UYI UYP UYU UYW UZS VEB VED VEF VES VND VNN VUV WST XAF XAG XAU XBA XBB XBC XBD XCD XCG XDR XEU XFO XFU XOF XPD XPF XPT XRE XSU XTS XUA XXX YDD YER YUD YUM YUN YUR ZAL ZAR ZMK ZMW ZRN ZRZ ZWD ZWG ZWL ZWR".split(" "));
const supported = new Map<string, string>();
for (const profile of Object.values(MONEY_PROFILES)) {
  if (profile.currency !== null) for (const marker of [profile.currency, ...profile.symbols]) supported.set(marker, profile.currency);
}
function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const markers = [...supported.keys()].sort((a, b) => b.length - a.length);
const aliases = markers.map(escapePattern).join("|");
const markerToken = new RegExp("(?<![\\p{L}\\p{M}_])(?:" + aliases + "|Ushs|USh|[A-Z]{3})(?![\\p{L}\\p{M}_])|\\p{Sc}", "gu");
const pairedMarkers = aliases + "|" + [...currencyCodes].join("|") + "|\\p{Sc}";
const precedingMarker = new RegExp("(?<![\\p{L}\\p{M}_])(?:" + pairedMarkers + ")$", "u");
const followingMarker = new RegExp("^(?:" + pairedMarkers + ")(?![\\p{L}\\p{M}_])", "u");
const copyMarker = "(?:Rp\\.|" + aliases + ")";
const moneyShape = new RegExp("^(?:" + copyMarker + " ?)?-?\\p{Nd}[\\p{Nd} .,٫٬]*(?: ?" + copyMarker + ")?[.,;:!?؛؟]?$", "u");
const numeral = "-?\\p{Nd}+(?:[.,٫٬]\\p{Nd}+)*";
const beforeMarker = new RegExp("(" + numeral + ") ?$", "u");
const afterMarker = new RegExp("^\\.? ?(" + numeral + ")", "u");

function maskSpans(text: string): Span[] {
  return [...text.matchAll(/(?<![\p{L}\p{M}_])[Xx*•\p{Nd}-]+(?![\p{L}\p{M}\p{N}_*•-])/gu)]
    .filter(m => /[Xx*•]/u.test(m[0]) && /\p{Nd}/u.test(m[0]))
    .map(m => ({ start: m.index, end: m.index + m[0].length }));
}

function structuredEdge(text: string, start: number, end: number, masks: Span[]): boolean {
  if (masks.some(mask => start < mask.end && mask.start < end)) return true;
  const left = text.slice(0, start);
  const right = text.slice(end);
  const label = /(?:^|[^\p{L}\p{M}\p{N}_])(?:amt|amount|bal|balance|fee|charge|total|montant|solde|frais)[.:-][+-]?$/iu;
  return (/[\p{L}\p{M}\p{N}_][./-]$/u.test(left) && !label.test(left)) || /\p{Nd}:$/u.test(left) ||
    /^[-/:][\p{L}\p{M}\p{N}_]|^\.[\p{L}\p{M}_]/u.test(right);
}

function wholeMoney(text: string, surface: string, spaceGrouped: boolean, masks: Span[]): boolean {
  if (!surface) return false;
  const separators = ".,٫٬" + (spaceGrouped ? " " : "");
  const left = markers.some(marker => surface.startsWith(marker)) ? "" : "(?<!\\p{Nd}[" + separators + "])";
  const right = markers.some(marker => surface.endsWith(marker)) ? "" : "(?![" + separators + "]\\p{Nd})";
  // A copied numeric part may touch a printed currency, never another digit or identifier.
  const pattern = new RegExp("(?<![\\p{L}\\p{M}\\p{N}_])(?:" + copyMarker + ")?" + left + escapePattern(surface) +
    right + "(?:" + copyMarker + ")?(?![\\p{L}\\p{M}\\p{N}_])", "gu");
  return [...text.matchAll(pattern)].some(m => !structuredEdge(text, m.index, m.index + m[0].length, masks));
}

export function copiedMoneyOccurs(text: string, surface: string, profile: MoneyProfile): boolean {
  return wholeMoney(text, surface, MONEY_PROFILES[profile].group === " ", maskSpans(text));
}

function privateSpans(text: string, fields: Copied): (Span & { compact: boolean })[] {
  const spans: (Span & { compact: boolean })[] = [];
  for (const slot of personalSlots) {
    const value = fields[slot];
    for (const surface of typeof value === "string" ? [value] : Array.isArray(value) ? value : []) {
      if (!surface) continue;
      const compact = !surface.includes(" ") && /\p{Nd}/u.test(surface);
      for (let start = text.indexOf(surface); start >= 0; start = text.indexOf(surface, start + 1)) {
        spans.push({ start, end: start + surface.length, compact });
      }
    }
  }
  return spans;
}

function moneyPair(text: string, start: number, end: number, masks: Span[]): Span | null {
  const right = afterMarker.exec(text.slice(end));
  if (right) {
    const pairEnd = end + right[0].length;
    const tail = text.slice(pairEnd);
    if ((!/^[\p{L}\p{M}\p{N}_]/u.test(tail) || followingMarker.test(tail)) && !structuredEdge(text, start, pairEnd, masks))
      return { start, end: pairEnd };
  }
  const left = beforeMarker.exec(text.slice(0, start));
  if (left) {
    const head = text.slice(0, left.index);
    if ((!/[\p{L}\p{M}\p{N}_]$/u.test(head) || precedingMarker.test(head)) && !structuredEdge(text, left.index, end, masks))
      return { start: left.index, end };
  }
  return null;
}

export function resolvePrintedMoney(text: string, fields: Copied, suggested: MoneyProfile): PrintedMoney | null {
  const claimed = fields.currency;
  if (claimed != null && (typeof claimed !== "string" ||
      (!supported.has(claimed) && !currencyCodes.has(claimed) && !Object.hasOwn(MONEY_PROFILES, claimed)))) return null;
  const masks = maskSpans(text);
  const personal = privateSpans(text, fields);
  const printed = new Set<string>();
  const ambiguous = new Set<string>();
  const literal = new Set<string>();
  for (const m of text.matchAll(markerToken)) {
    const marker = m[0];
    const start = m.index;
    const end = start + marker.length;
    literal.add(marker);
    if (marker === "MT" && /\b(?:via|swift) $/i.test(text.slice(0, start)) &&
        /^[0-9]{3}(?![\p{N}]|[.,]\p{Nd})/u.test(text.slice(end))) continue;
    const pair = moneyPair(text, start, end, masks);
    const short = /^[A-Za-z]{1,2}\.?$/.test(marker);
    if (!pair && (short || /\p{Nd}$/u.test(text.slice(0, start)) || /^\p{Nd}/u.test(text.slice(end)))) continue;
    if (pair && /^\p{Sc}$/u.test(marker) && (/[\p{L}\p{M}_]$/u.test(text.slice(0, start)) || /^[\p{L}\p{M}_]/u.test(text.slice(end)))) return null;
    const currency = supported.get(marker);
    if (currency === undefined) {
      if ((pair && (currencyCodes.has(marker) || /\p{Sc}/u.test(marker))) || ["UGX", "USh", "Ushs"].includes(marker)) return null;
      continue;
    }
    if (pair && personal.some(p => p.compact && p.start <= pair.start && p.end >= pair.end)) ambiguous.add(currency);
    else if (pair || !personal.some(p => start < p.end && p.start < end)) printed.add(marker);
  }
  const money = moneySlots.flatMap(slot => {
    const surface = fields[slot];
    return typeof surface === "string" && moneyShape.test(surface) && wholeMoney(text, surface, false, masks) ? [{ slot, surface }] : [];
  });
  const currencies = new Set([...printed].map(marker => supported.get(marker)!));
  if (currencies.size === 0 && ambiguous.size === 0 && money.length === 0 && !claimed) return { moneyProfile: "NONE", marker: null };
  if (currencies.size !== 1) return null;
  const [currency] = currencies;
  if ([...ambiguous].some(other => other !== currency)) return null;
  if (claimed && supported.get(claimed) !== currency && (literal.has(claimed) || (Object.hasOwn(MONEY_PROFILES, claimed) && text.includes(claimed)))) return null;
  const fitting = (Object.keys(MONEY_PROFILES) as MoneyProfile[]).filter(name =>
    MONEY_PROFILES[name].currency === currency && money.every(({ slot, surface }) => {
      try {
        parseMoney(surface, name, slot === "balance" || slot === "availableBalance");
        return true;
      } catch (error) {
        if (!(error instanceof EngineError)) throw error;
        return false;
      }
    }));
  const moneyProfile = fitting.length === 1 ? fitting[0] : fitting.find(name => name === suggested);
  if (moneyProfile === undefined) return null;
  const marker = printed.has(currency) ? currency : markers.find(alias => printed.has(alias))!;
  const result: PrintedMoney = { moneyProfile, marker };
  if (claimed && claimed !== marker && supported.get(claimed) === currency && literal.has(claimed)) result.originalMarker = claimed;
  return result;
}
