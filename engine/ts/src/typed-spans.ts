import { EngineError, reject } from "./errors.js";
import { detectDiscriminators, DISCRIMINATORS } from "./lexicon.js";
import { category, decimal } from "./unicode.js";
import { MONEY_PROFILES, parseMoney, parseTime } from "./typing.js";
import type { Fields, MoneyProfile } from "./typing.js";

interface Span { start: number; end: number; value: string }
interface IdentifierOwner { start: number; account: boolean }
interface MaskFrame { mask: Span; open: number; bare: boolean; inside?: IdentifierOwner; labelledPhone: boolean; whole: boolean; outerPhone: boolean }
interface PartyMask { mask: Span; nameStart: number; nameEnd: number; blocked: boolean; account: boolean; infer: boolean }
interface MoneySpan extends Span { number: string; core: string; marker: string }
const freeSlots = ["counterparty", "holderName", "branch", "reference"] as const;
const privateSlots = [...freeSlots, "phone", "account", "other"] as const;
const maskChar = /[Xx*•]/u;
const partyGap = "[^\\S\\r\\n\\u2028\\u2029]";
const phoneCue = /(?:phone|mobile|telephone|téléphone|tél|tel|contact|msisdn)[\s.:=#-]*$/iu;
const accountCue = /(?:account|acct|a\/c|compte|cpte)(?: (?:ending|no|num|number|n°))?[\s.:=#-]*$/iu;
const otherIdCue = /(?:ref|reference|référence|id|card|carte|visa|invoice|facture|order|commande|terminal|otp|pin|code)(?: (?:ending|no|num|number|n°))?[\s.:=#-]*$/iu;
const referenceCue = /(?:ref|reference|référence|id)(?: (?:ending|no|num|number|n°))?[\s.:=#-]*$/iu;
const fieldLabel = "(?:available balance|ledger balance|solde disponible|solde comptable|solde|balance|bal|fee|fees|charge|frais|total|amount|amt|montant|account|acct|compte|date|time|reference|référence|ref|phone|branch|agence|action)";
const labelEdge = new RegExp(fieldLabel + "\\s*[:=]", "giu");
const labelBeforeValue = new RegExp(fieldLabel + "[ .:=]*$", "iu");
const moneyCue = /(?:amount|amt|balance|bal|fee|fees|charge|frais|solde|montant|total|paid|sent|received|debit|debited|credit|credited|payé|reçu|débité|crédité)[ .:=#-]*$/iu;

function escaped(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function digitCharacters(text: string): string {
  return "0-9" + [...new Set([...text].filter(c => c.codePointAt(0)! > 127 && decimal(c.codePointAt(0)!) !== null))].join("");
}

function wordEdge(text: string, index: number, before: boolean, extra = ""): boolean {
  if (before ? index <= 0 : index >= text.length) return false;
  const last = text.charCodeAt(index - 1);
  const previous = text.charCodeAt(index - 2);
  const pair = previous >= 0xd800 && previous <= 0xdbff && last >= 0xdc00 && last <= 0xdfff;
  const at = before ? index - (pair ? 2 : 1) : index;
  const cp = text.codePointAt(at)!;
  return cp === 95 || "LMN".includes(category(cp)[0]) || extra.includes(String.fromCodePoint(cp));
}

// Keep source UTF-16 positions while checking both neighbours as pinned Unicode scalars.
function wordMatches(text: string, pattern: RegExp, left: string | null, right: string | null): RegExpExecArray[] {
  const re = new RegExp(pattern, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  const result: RegExpExecArray[] = [];
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if ((left === null || !wordEdge(text, m.index, true, left)) && (right === null || !wordEdge(text, re.lastIndex, false, right))) result.push(m);
    else re.lastIndex = m.index + (text.codePointAt(m.index)! > 0xffff ? 2 : 1);
  }
  return result;
}

function endsWithLabel(text: string, pattern: RegExp): boolean {
  return wordMatches(text, pattern, "", null).length > 0;
}

function sourceCue(left: string, label: RegExp, personal: Span[]): boolean {
  const match = wordMatches(left, label, "", null)[0];
  return !!match && (!/[\r\n\u2028\u2029]/u.test(match[0]) || !personal.some(p => p.start < match.index && match.index < p.end &&
    p.end <= left.length && wholeCopy(left, p)));
}

function occurrences(text: string, value: string): Span[] {
  const spans: Span[] = [];
  if (value) for (let start = text.indexOf(value); start >= 0; start = text.indexOf(value, start + 1))
    spans.push({ start, end: start + value.length, value });
  return spans;
}

function wholeCopy(text: string, span: Span): boolean {
  return !(wordEdge(span.value, 0, false) && wordEdge(text, span.start, true)) &&
    !(wordEdge(span.value, span.value.length, true) && wordEdge(text, span.end, false));
}

export function isMaskedPhone(surface: string): boolean {
  const digits = [...surface].filter(c => decimal(c.codePointAt(0)!) !== null).length;
  const count = digits + [...surface].filter(c => maskChar.test(c)).length;
  const parts = surface.replace(/^\+/u, "").split(/[ -]/u);
  return count >= 7 && count <= 15 && digits >= 2 && /[Xx*•]{2}/u.test(surface) &&
    parts.every(part => part && [...part].every(c => maskChar.test(c) || decimal(c.codePointAt(0)!) !== null));
}

function joinedIdentifier(text: string, start: number, end: number, owningLabel?: RegExp): boolean {
  const left = text.slice(0, start), right = text.slice(end);
  return /[./#:+-]$/u.test(left) && wordEdge(text, start - 1, true, "*•") && !endsWithLabel(left, phoneCue) && !endsWithLabel(left, accountCue) &&
    !(owningLabel && endsWithLabel(left, owningLabel)) ||
    /^[./#:+-]/u.test(right) && wordEdge(text, end + 1, false, "*•");
}

function groupedMasks(text: string): Span[] {
  const digits = digitCharacters(text);
  const part = "[Xx*•" + digits + "]+";
  const grouped = new RegExp("\\+?" + part + "(?:[ -]" + part + ")+", "gu");
  return wordMatches(text, grouped, "*•+-", null).filter(m => /[Xx*•]{2}/u.test(m[0]) && [...m[0]].some(c => decimal(c.codePointAt(0)!) !== null))
    .map(m => ({ start: m.index, end: m.index + m[0].length, value: m[0] }));
}

function partialGroup(groups: Span[], start: number, end: number): boolean {
  return groups.some(g => start < g.end && g.start < end && (start !== g.start || end !== g.end));
}

function wholeIdentifier(text: string, s: Span, groups: Span[], owningLabel?: RegExp): boolean {
  return !wordEdge(text, s.start, true, "*•+-") && !wordEdge(text, s.end, false, "*•+-") &&
    !joinedIdentifier(text, s.start, s.end, owningLabel) && !partialGroup(groups, s.start, s.end);
}

export function copiedIdentifierOccurs(text: string, surface: string, at?: number): boolean {
  if (/[\uD800-\uDFFF]/u.test(text) || /[\uD800-\uDFFF]/u.test(surface)) reject("decode");
  if (!surface) return false;
  const groups = groupedMasks(text);
  return occurrences(text, surface).some(s => (at === undefined || s.start === at) && wholeIdentifier(text, s, groups));
}

function privateCopies(fields: Fields): string[] {
  return privateSlots.flatMap(slot => {
    const value = fields[slot];
    return typeof value === "string" ? [value] : Array.isArray(value) ? value : [];
  });
}

function numberCopy(m: MoneySpan, raw: string | null): boolean {
  const core = raw?.replace(/[.,;:!?؛؟]$/u, "");
  return [m.number, m.core, m.value].some(value => raw === value || core === value);
}

function namedParties(text: string, value: string | null): Span[] {
  if (typeof value !== "string" || !value.split(/[ '’-]/u).every(part => part && [...part].every(c => "LM".includes(category(c.codePointAt(0)!)[0])))) return [];
  return occurrences(text, value).filter(span => wholeCopy(text, span));
}

function identifierOwner(text: string): IdentifierOwner | undefined {
  const prefix = text.trimEnd();
  const account = wordMatches(prefix, accountCue, "", null).find(m => m.index + m[0].length === prefix.length);
  if (account) return { start: account.index, account: true };
  const other = wordMatches(prefix, otherIdCue, "", null).find(m => m.index + m[0].length === prefix.length);
  if (other) return { start: other.index, account: false };
}

function enclosedOwner(text: string): IdentifierOwner | undefined {
  for (let end = 0; end < text.length;) {
    end += text.codePointAt(end)! > 0xffff ? 2 : 1;
    if (!wordEdge(text, end, true) || wordEdge(text, end, false)) continue;
    const owner = identifierOwner(text.slice(0, end));
    if (owner) return owner;
  }
}

function wholeOwnerStart(text: string, start: number): boolean {
  const left = text.slice(0, start);
  return !wordEdge(text, start, true, "*•+-") && (!/[./#:+-]$/u.test(left) || !wordEdge(text, start - 1, true, "*•") ||
    !!identifierOwner(left) || endsWithLabel(left, phoneCue) || endsWithLabel(left, partyLeadAtEnd));
}

function wholeFrameEnd(text: string, end: number): boolean {
  const right = text.slice(end);
  if (wordEdge(text, end, false, "*•+-()") || /^[./#:+-]/u.test(right) && wordEdge(text, end + 1, false, "*•")) return false;
  const gap = new RegExp("^" + partyGap + "+", "u").exec(right);
  if (!gap) return true;
  const start = end + gap[0].length;
  let next = start;
  while (next < text.length) {
    const cp = text.codePointAt(next)!;
    if (decimal(cp) === null && !maskChar.test(String.fromCodePoint(cp))) break;
    next += cp > 0xffff ? 2 : 1;
  }
  return next === start || wordEdge(text, next, false);
}

function maskFrames(text: string, groups: Span[], personal: Span[]): MaskFrame[] {
  if (!groups.length) return [];
  const result: MaskFrame[] = [];
  const openings: number[] = [];
  function collect(open: number, close: number, complete: boolean): void {
    const enclosed = groups.filter(s => open < s.start && s.end <= close);
    if (enclosed.length !== 1) return;
    const mask = enclosed[0];
    const before = text.slice(open + 1, mask.start), after = text.slice(mask.end, close);
    if (/[()]/u.test(before + after) || !wholeIdentifier(text, mask, groups, otherIdCue)) return;
    const bare = !before.trim() && !after.trim();
    const inside = enclosedOwner(before) ?? enclosedOwner(after);
    const labelledPhone = endsWithLabel(before.trim(), phoneCue) && !after.trim();
    if (!bare && !inside && !labelledPhone) return;
    const prefix = text.slice(0, open).replace(new RegExp(partyGap + "+(?![\\s\\S])", "u"), "");
    const label = sourceCue(prefix, phoneCue, personal) ? wordMatches(prefix, phoneCue, "", null)[0] : undefined;
    const whole = complete && wholeFrameEnd(text, close + 1) &&
      (!label || wholeOwnerStart(text, label.index) && !identifierOwner(text.slice(0, label.index)));
    result.push({ mask, open, bare, inside, labelledPhone, whole, outerPhone: bare && !!label && whole });
  }
  for (let pos = 0; pos < text.length; pos++) {
    if (text[pos] === "(") openings.push(pos);
    else if (text[pos] === ")" && openings.length) {
      const open = openings.pop()!;
      collect(open, pos, !openings.length);
    }
  }
  for (const open of openings) collect(open, text.length, false);
  return result;
}

function partyMasks(text: string, frames: MaskFrame[], copies: Span[]): PartyMask[] {
  if (copies.length !== 1) return [];
  const copy = copies[0];
  const result: PartyMask[] = [];
  for (const { mask, open, bare, inside, labelledPhone, whole } of frames) {
    const outside = identifierOwner(text.slice(0, open));
    const end = text.slice(0, outside?.start ?? open).replace(new RegExp(
      (outside ? "(?:" + partyGap + "|[,:;|=-])+" : partyGap + "+") + "(?![\\s\\S])", "u"), "").length;
    if (copy.start >= end || copy.end < end) continue;
    const name = text.slice(copy.start, end);
    const letters = [...name];
    if (!letters.some(c => category(c.codePointAt(0)!).startsWith("L")) || copy.end !== end && /[.](?:\s|$)/u.test(name) ||
        !letters.every(c => "LMN".includes(category(c.codePointAt(0)!)[0]) || " '-’&./()".includes(c))) continue;
    const owner = inside ?? outside ?? identifierOwner(text.slice(0, copy.start));
    const widths = mask.value.replace(/^\+/u, "").split(/[ -]/u).map(part => [...part].length);
    const card = widths.every(width => width === 4) || widths.length === 3 && widths[0] === 4 && widths[1] === 6 && [4, 5].includes(widths[2]);
    const dotted = copy.end === end && name.endsWith(".") && wordEdge(name, name.length - 1, true) &&
      new RegExp("^" + partyGap + "+(?![\\s\\S])", "u").test(text.slice(end, open));
    const named = wholeOwnerStart(text, copy.start) && (wordEdge(name, name.length, true) || name.endsWith(")") || dotted);
    if (!owner && !card && (!named || !isMaskedPhone(mask.value))) continue;
    const blocked = !!owner || card || !whole;
    const infer = named && bare && !blocked;
    if (blocked || infer || labelledPhone) result.push({ mask, nameStart: copy.start, nameEnd: end, blocked, account: owner?.account === true, infer });
  }
  return result;
}

function monetaryOperand(text: string, m: MoneySpan, personal: Span[]): boolean {
  const left = text.slice(0, m.start);
  return !personalPrefix(left) && (endsWithLabel(left, moneyCue) || !!m.marker && !personal.some(s => s.start <= m.start && m.end <= s.end));
}

const outwardParty = /^ (?:(?:sent|paid|envoyée?|payée?) )?(?:to|à|au|vers|pour) $/iu;
const inwardParty = /^ (?:(?:received|credited|reçue?|créditée?) )?(?:from|de|du|par|de la part de|en provenance de|depuis) $/iu;
const fundingAccount = /^ (?:(?:sent|paid|envoyée?|payée?) )?(?:from|depuis) $/iu;
const receivingAccount = /^ (?:(?:received|credited|reçue?|créditée?) )?(?:into|to|on|sur|vers) $/iu;
const partyLabel = /(?:merchant|payee|beneficiary|bénéficiaire)[\s.:=#-]*$/iu;
const transferSpaces = new RegExp(partyGap + "+", "gu");
const transferTrailingGap = new RegExp(partyGap + "+(?![\\s\\S])", "u");
const transferStatements = /[;|!?\r\n\u2028\u2029]|\.(?=\s)/u;
const unconfirmed = /(?:if|si|unless|not|never|pas|non)/iu;
type EndpointRole = "account" | "party";

function transferDirection(clause: string): "debit" | "credit" | null {
  if (wordMatches(clause, unconfirmed, "", "").length) return null;
  const roles = detectDiscriminators(clause).roles;
  if (roles.includes("negative") || roles.includes("debit") === roles.includes("credit")) return null;
  return roles.includes("debit") ? "debit" : "credit";
}

function transferLeg(gap: string, debit: boolean): EndpointRole | null {
  let link = gap.replace(transferSpaces, " ");
  const owner = wordMatches(link, accountCue, "", null)[0];
  if (owner) link = link.slice(0, owner.index);
  if ((debit ? outwardParty : inwardParty).test(link)) return owner ? "account" : "party";
  return (debit ? fundingAccount : receivingAccount).test(link) ? "account" : null;
}

function namedTransferRole(gap: string, clause: string): EndpointRole | null {
  if (/[\r\n\u2028\u2029]/u.test(gap)) return null;
  const link = gap.replace(transferSpaces, " ");
  const found: EndpointRole[] = [];
  for (const debit of [true, false]) {
    const party = debit ? outwardParty : inwardParty, account = debit ? fundingAccount : receivingAccount;
    for (const [first, second] of [[party, account], [account, party]]) {
      const before = new RegExp(first.source.slice(0, -1), first.flags).exec(link);
      const after = new RegExp(second.source.slice(1), second.flags).exec(link);
      if (!before || !after || before[0].length >= after.index ||
          transferDirection(clause + " " + before[0]) !== (debit ? "debit" : "credit")) continue;
      const name = link.slice(before[0].length, after.index);
      if (name.includes(" ") || !namedParties(name, name).length ||
          !name.split(/[’'-]/u).every(part => ["Lu", "Lt"].includes(category(part.codePointAt(0)!))) || enclosedOwner(name) ||
          wordMatches(name, new RegExp(fieldLabel, "iu"), "", "").length ||
          wordMatches(name, unconfirmed, "", "").length || wordMatches(name, /(?:and|or|et|ou)/iu, "", "").length ||
          name.split(" ").some(word => transferLeg(" " + word + " ", true) || transferLeg(" " + word + " ", false))) continue;
      found.push(second === party ? "party" : "account");
    }
  }
  return found.length === 1 ? found[0] : null;
}

function transferRoles(text: string, masks: Span[], fields: Fields, money: MoneySpan[], personal: Span[]): Map<number, EndpointRole> {
  const roles = new Map<number, EndpointRole>();
  if (!masks.length) return roles;
  const parties = namedParties(text, fields.counterparty);
  const copiedParties = personal.filter(s => {
    if (s.value !== fields.counterparty || !wholeCopy(text, s) || ![...s.value].every(c =>
        "LMN".includes(category(c.codePointAt(0)!)[0]) || " '-’&./()".includes(c))) return false;
    const name = s.value.replace(transferTrailingGap, "").replace(/['’][sS]$/u, "");
    return !wordMatches(name, partyLabel, "", null).some(m => m.index === 0 && m[0].length === name.length);
  });
  for (const mask of masks) {
    const left = text.slice(0, mask.start);
    const tail = /[\s:=#-]+$/u.exec(left);
    let head = tail && /[\r\n\u2028\u2029]/u.test(tail[0]) && left[tail.index - 1] !== "." &&
      (endsWithLabel(left, accountCue) || endsWithLabel(left, partyLabel)) ? left.slice(0, tail.index) : left;
    const account = wordMatches(left, accountCue, "", null)[0];
    if (account) {
      const before = left.slice(0, account.index);
      for (const label of [partyLabel, otherIdCue, phoneCue, accountCue]) {
        const owner = wordMatches(before, label, "", null)[0];
        if (owner && /[\r\n\u2028\u2029]/u.test(owner[0]) && !/\.\s/u.test(owner[0]) && sourceCue(before, label, personal)) {
          head = left.slice(0, owner.index);
          break;
        }
      }
    }
    const clause = head.split(transferStatements).at(-1)! + left.slice(head.length);
    const clauseStart = left.length - clause.length;
    const localParties = copiedParties.filter(p => {
      if (p.start >= clauseStart) return true;
      if (!endsWithLabel(text.slice(0, p.start), partyLeadAtEnd)) return false;
      const prefix = text.slice(p.start, clauseStart);
      if (!prefix.endsWith(".")) return false;
      return prefix.slice(0, -1).split(/\.\s+/u).every(segment => {
        const word = segment.trim().split(/[ '’-]/u).at(-1)!;
        const chunks = word.split(".");
        return chunks.every(chunk => {
          const chars = [...chunk], letters = chars.filter(c => category(c.codePointAt(0)!).startsWith("L")).length;
          return chars.length > 0 && ["Lu", "Lt"].includes(category(chars[0].codePointAt(0)!)) &&
            letters >= 1 && letters <= (chunks.length > 1 ? 1 : 2) && chars.every(c => "LM".includes(category(c.codePointAt(0)!)[0]));
        });
      });
    });
    const labelled = clause.replace(transferTrailingGap, "");
    for (const [label, role] of [[accountCue, "account"], [partyLabel, "party"]] as const) {
      const match = wordMatches(labelled, label, "", null).find(m => m.index + m[0].length === labelled.length);
      if (!match || !sourceCue(left, label, personal) || role === "party" && localParties.some(p => p.start <= clauseStart + match.index && clauseStart + match.index < p.end &&
          p.end <= mask.start && /^[\s.:=#-]*$/u.test(text.slice(p.end, mask.start)))) continue;
      const prefix = labelled.slice(0, match.index).replace(transferTrailingGap, "").replace(/['’][sS]$/u, "");
      const owner = role === "account" ? wordMatches(prefix, partyLabel, "", null).find(m => m.index + m[0].length === prefix.length) : undefined;
      if (owner && !localParties.some(p => p.start <= clauseStart + owner.index && clauseStart + owner.index < p.end &&
          p.end <= clauseStart + match.index && /^[\s.:=#-]*$/u.test(text.slice(p.end, clauseStart + match.index)))) {
        if (wholeOwnerStart(text, clauseStart + owner.index) && !identifierOwner(prefix.slice(0, owner.index)) &&
            !endsWithLabel(prefix.slice(0, owner.index), phoneCue) && !wordMatches(clause, unconfirmed, "", "").length)
          roles.set(mask.start, "party");
        continue;
      }
      if (wholeOwnerStart(text, clauseStart + match.index) && !identifierOwner(prefix) &&
          !endsWithLabel(prefix, phoneCue) && !wordMatches(clause, unconfirmed, "", "").length)
        roles.set(mask.start, role);
    }
    const before = clause.replace(transferSpaces, " ");
    const lead = wordMatches(before, /(?:sent|paid|received|credited|envoyée?|payée?|reçue?|créditée?)( (?:to|à|au|vers|pour|from|de|du|par|de la part de|en provenance de|depuis|into|on|sur) )$/iu, "", null)[0];
    if (!lead || roles.has(mask.start)) continue;
    if (mask.value !== fields.counterparty && !money.some(m => m.start > mask.end && (m.marker || numberCopy(m, fields.amount)) &&
        /^ (?:(?:amount|amt|montant)[ :=]+)?$/iu.test(text.slice(mask.end, m.start).replace(transferSpaces, " ")))) continue;
    const direction = transferDirection(before);
    const role = direction && transferLeg(lead[1], direction === "debit");
    if (role) roles.set(mask.start, role);
  }
  const endpoints = [...masks, ...parties].sort((a, b) => a.start - b.start);
  for (const m of money) {
    if (!m.marker && !numberCopy(m, fields.amount) || !monetaryOperand(text, m, personal)) continue;
    const index = endpoints.findIndex(s => m.end < s.start);
    if (index < 0) continue;
    const first = endpoints[index], link = text.slice(m.end, first.start);
    const clause = text.slice(0, m.start).split(transferStatements).at(-1)!;
    if (!transferLeg(link, true) && !transferLeg(link, false)) {
      const role = namedTransferRole(link, clause);
      if (role && !roles.has(first.start)) roles.set(first.start, role);
      continue;
    }
    const direction = transferDirection(clause + " " + link);
    if (!direction) continue;
    const debit = direction === "debit", firstRole = transferLeg(link, debit);
    if (!firstRole) continue;
    if (!roles.has(first.start)) roles.set(first.start, firstRole);
    const second = endpoints[index + 1];
    if (!second || second.start <= first.end) continue;
    const secondRole = transferLeg(text.slice(first.end, second.start), debit);
    if (secondRole && secondRole !== firstRole && !roles.has(second.start)) roles.set(second.start, secondRole);
  }
  return roles;
}

function routedAccount(text: string, mask: Span, fields: Fields, money: MoneySpan[], parties: Span[], personal: Span[]): boolean {
  if (fields.reference !== mask.value || [fields.phone, fields.holderName, fields.branch, fields.counterparty].includes(mask.value) ||
      Array.isArray(fields.other) && fields.other.includes(mask.value) || occurrences(text, mask.value).length !== 1) return false;
  return parties.some(p => p.end < mask.start && money.some(m => {
    if (!numberCopy(m, fields.amount) || m.end >= p.start || !monetaryOperand(text, m, personal)) return false;
    const first = text.slice(m.end, p.start), second = text.slice(p.end, mask.start);
    const clause = text.slice(0, m.start).split(/[;|!?\n]|\.(?=\s)/u).at(-1)!;
    if (wordMatches(clause, /(?:if|si|unless|not|never|pas|non)/iu, "", "").length) return false;
    return outwardParty.test(first) && fundingAccount.test(second) || inwardParty.test(first) && receivingAccount.test(second);
  }));
}

function masks(text: string, fields: Fields, money: MoneySpan[], personal: Span[], groups: Span[]): { accounts: Span[]; phones: Span[]; identifiers: Span[] } {
  const phones: Span[] = [];
  const accounts: Span[] = [];
  const identifiers = groups.filter(s => wholeIdentifier(text, s, groups, partyLabel));
  const copies = privateCopies(fields);
  const parties = namedParties(text, fields.counterparty);
  for (const { value, start, end } of groups) {
    const left = text.slice(0, start);
    if (isMaskedPhone(value) && !wordEdge(text, end, false, "*•+-") && !joinedIdentifier(text, start, end) &&
        !sourceCue(left, otherIdCue, personal) && !sourceCue(left, accountCue, personal) &&
        (value.startsWith("+") || sourceCue(left, phoneCue, personal)) &&
        (!copies.includes(value) || fields.phone === value || sourceCue(left, phoneCue, personal)))
      phones.push({ start, end, value });
  }
  const compact = new RegExp("\\+?[Xx*•" + digitCharacters(text) + "-]+", "gu");
  for (const match of wordMatches(text, compact, "*•+-", "*•+-")) {
    const value = match[0], start = match.index, end = start + value.length;
    if (!/[Xx*•]{2}/u.test(value) || partialGroup(groups, start, end)) continue;
    if (!groups.some(s => s.start === start && s.end === end) && [...value].some(c => decimal(c.codePointAt(0)!) !== null) &&
        !joinedIdentifier(text, start, end, partyLabel)) identifiers.push({ start, end, value });
    if (phones.some(p => start < p.end && p.start < end)) continue;
    const left = text.slice(0, start);
    if (sourceCue(left, otherIdCue, personal) || joinedIdentifier(text, start, end)) continue;
    if (sourceCue(left, phoneCue, personal) || value.startsWith("+") && !sourceCue(left, accountCue, personal)) {
      if (isMaskedPhone(value)) phones.push({ start, end, value });
    } else if ([...value].filter(c => decimal(c.codePointAt(0)!) !== null).length >= 3 &&
        (!copies.includes(value) || fields.account === value || sourceCue(left, accountCue, personal) ||
          routedAccount(text, { start, end, value }, fields, money, parties, personal))) accounts.push({ start, end, value });
  }
  return { accounts, phones, identifiers };
}

function monetarySpans(text: string, profile: MoneyProfile): MoneySpan[] {
  const kind = MONEY_PROFILES[profile];
  if (kind.currency === null) return [];
  const markers = [kind.currency, ...kind.symbols].sort((a, b) => b.length - a.length).map(escaped).join("|");
  const digit = "[" + digitCharacters(text) + "]";
  const number = digit + "+(?:(?:[.,٫٬]" + digit + "+)|(?: " + digit + "{3}(?!" + digit + ")))*";
  const pattern = new RegExp("(?:(" + markers + ")( ?))?(" + number +
    ")(?: ?(" + markers + "))?(?![.,٫٬]" + digit + ")", "gu");
  const decimalTail = new RegExp(digit + "[.,٫٬:]$", "u");
  const results: MoneySpan[] = [];
  for (const m of wordMatches(text, pattern, "*•/+-", "*•/")) {
    const left = text.slice(0, m.index), right = text.slice(m.index + m[0].length);
    const tail = right.codePointAt(1);
    if (decimalTail.test(left) || /[./#:+-]$/u.test(left) && wordEdge(text, m.index - 1, true, "*•") && !endsWithLabel(left, moneyCue) ||
        /^[-/#:]/u.test(right) && wordEdge(right, 1, false, "*•") ||
        right.startsWith(".") && tail !== undefined && (tail === 95 || "LM".includes(category(tail)[0]))) continue;
    try { parseMoney(m[0], profile); } catch (error) { if (error instanceof EngineError) continue; throw error; }
    results.push({ start: m.index, end: m.index + m[0].length, value: m[0], number: m[3],
      core: m[1] && m[2] === "" ? m[1] + m[3] : m[3], marker: m[1] || m[4] || "" });
  }
  return results;
}

const totalBefore = /(?:grand total|total général|total general|total)[ :=]*$/iu;
const subtotalPrefix = new RegExp("(?:sub|sous)(?:-|" + partyGap + "+)$", "iu");
const totalAfter = /^ (?:in total|en tout|au total)/iu;
const personalLead = /(?:to|from|at|for|pour|chez|à|merchant|payee|beneficiary|bénéficiaire|holder|branch|agence|reference|référence|ref)[ :=]+/giu;
const partyLeadAtEnd = new RegExp(personalLead.source + "$", "iu");
function personalPrefix(text: string): boolean {
  return wordMatches(text, personalLead, "", null).some(m => [...text.slice(m.index + m[0].length)]
    .every(c => "_'’&() /#-".includes(c) || "LMN".includes(category(c.codePointAt(0)!)[0])));
}
const failure = new RegExp([...DISCRIMINATORS.failed].sort((a, b) => b.length - a.length).map(escaped).join("|"), "giu");
const eventNoun = "(?:transaction|txn|payment|transfer|withdrawal|deposit|purchase|order|debit|credit|operation|paiement|virement|opération|retrait|dépôt|achat|ordre|débit|crédit|malipo|muamala|uhamisho|biyan kuɗi|ma'amala|भुगतान|लेनदेन)";
const subject = "(?:(?:your|this|the|votre|cette|ce|le|la) )?(?:(?:bank|card|cash|mobile|direct|standing|payment) )?" + eventNoun;
const endpoint = "(?: (?:to|from|à|au|vers|de|du|pour|depuis|sur|into) <party>(?: \\(<party>\\))?)";
const predicate = new RegExp("^" + subject + "(?: (?:of |de )?<money>)?" + endpoint + "{0,2}(?: (?:has been|had been|has|was|is|a été|a|est))?$", "iu");
const namedStatus = new RegExp("(?:^|[.!?;|:\\n])\\s*(?:" + subject + " )?(?:status|statut|état|result|résultat)\\s*[:=]\\s*$", "iu");
const statusLabel = "(?:status|statut|state|état|result|résultat|action|operation|opération|transaction|txn|type|ma['’]amala)";
const statementLabel = new RegExp("^(?:" + subject + " )?" + statusLabel + "$", "iu");
const fieldHeading = new RegExp("(?:^| )(?:" + statusLabel + "|notice|notification|description|narration|nau['’]i)$", "iu");
const eventHeading = new RegExp("^\\s+(?:(?:du|de la|de votre|de|the) )?" + eventNoun + "(?=\\s*(?:[.!?;|:,]|$))", "iu");
const statusEnd = /^(?:\s*(?:[.!?;|:,]|$)|\s+(?:due to|because|on|at|en raison de|pour|à)\s+)/iu;

function failedEvent(text: string, personal: Span[], money: MoneySpan[], fields: Fields, identifiers: Span[]): boolean {
  const failures = wordMatches(text, failure, "", "");
  if (!failures.length) return false;
  const roles = detectDiscriminators(text).roles;
  if (!roles.includes("failed") || roles.includes("reversal")) return false;
  const statements = /[;|!?\n]|\.(?=\s)/u;
  const digit = "[" + digitCharacters(text) + "]";
  const fieldBreak = new RegExp("[:=](?!" + digit + ")", "u");
  const sentenceEnd = new RegExp("[!?;|\\n]|\\.(?!" + digit + ")", "u");
  const postedRetry = /^(?:(?:the |a )?(?:retry|second attempt) (?:debited|credited|paid|sent|received)|(?:then )?retried and (?:paid|sent|received|debited|credited))$/iu;
  if (money.some(m => {
    if (!numberCopy(m, fields.amount) || !monetaryOperand(text, m, personal)) return false;
    const parts = text.slice(0, m.start).split(statements).at(-1)!.trim().split(/,\s+/u);
    return postedRetry.test(parts.at(-1)!) && (parts.length === 1 || parts.length === 2 &&
      /^(?:status|statut|result|résultat)\s*[:=]\s*(?:failed|declined|unsuccessful)$/iu.test(parts[0]));
  })) return false;
  if (roles.includes("fee") && text.split(statements).some(statement => {
    const local = detectDiscriminators(statement).roles;
    return local.includes("fee") && (local.includes("debit") || local.includes("credit")) &&
      !local.includes("failed") && !local.includes("negative") && money.some(m => statement.includes(m.value));
  })) return false;
  const phone = fields.phone;
  const typedPhones = typeof phone === "string" && isMaskedPhone(phone) && copiedIdentifierOccurs(text, phone) ? occurrences(text, phone) : [];
  const operands = [
    ...money.filter(m => numberCopy(m, fields.amount) && monetaryOperand(text, m, personal)).map(m => ({ ...m, token: "<money>" })),
    ...[...identifiers, ...typedPhones, ...namedParties(text, fields.counterparty)].map(s => ({ ...s, token: "<party>" })),
  ].sort((a, b) => a.start - b.start || b.end - a.end);
  for (const match of failures) {
    if (personal.some(s => s.start <= match.index && match.index + match[0].length <= s.end)) continue;
    const prefix = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    if (match[0].includes(" ") && !detectDiscriminators(prefix.slice(prefix.lastIndexOf(" ") + 1) + match[0] + after.split(" ")[0]).roles.includes("failed")) continue;
    const statement = prefix.split(statements).at(-1)!;
    const clause = statement.split(fieldBreak).at(-1)!;
    const start = prefix.length - clause.length;
    if (statement !== clause) {
      const header = statement.slice(0, statement.length - clause.length - 1).trim();
      const field = fieldHeading.exec(header);
      const prior = field ? header.slice(0, field.index).trim() : "";
      const previous = [[fields.account, /^(?:account|acct|compte|asusu)\s*[:=]\s*$/iu],
        [fields.phone, /^(?:phone|mobile|telephone|téléphone)\s*[:=]\s*$/iu],
        [fields.reference, /^(?:ref|reference|référence|id)\s*[:=]\s*$/iu]] as const;
      const framed = !!field && (!prior || previous.some(([value, label]) =>
        typeof value === "string" && !!value && prior.endsWith(value) && label.test(prior.slice(0, -value.length))));
      if (!statementLabel.test(header) && !/^(?:bank|banque)$/iu.test(header) && !framed) continue;
    }
    const heading = statement.trim() === "";
    if (sentenceEnd.exec(after)?.[0] === "?") continue;
    if (/^an$/iu.test(clause.trim()) && /^(?:gaza|kasa)$/iu.test(match[0]) &&
        wordMatches(after, /^ (?:aika|biya|karɓa|tura kuɗi)/iu, null, "").length) return true;
    if (heading && eventHeading.test(after)) return true;
    if (!statusEnd.test(after)) continue;
    if (namedStatus.test(prefix) || prefix.trim() === "") return true;
    if (/[<>]/u.test(clause)) continue;
    let frame = "", cursor = start;
    for (const operand of operands) {
      if (operand.start < cursor || operand.end > match.index) continue;
      frame += text.slice(cursor, operand.start) + operand.token;
      cursor = operand.end;
    }
    if (predicate.test((frame + text.slice(cursor, match.index)).trim())) return true;
  }
  return false;
}

// Every change is a contiguous source slice. The teacher retains the original copies for its privacy checks.
export function arbitrateTypedSpans(text: string, fields: Fields, profile: MoneyProfile): Fields {
  if (/[\uD800-\uDFFF]/u.test(text) || Object.values(fields).flat().some(value =>
    typeof value === "string" && /[\uD800-\uDFFF]/u.test(value))) reject("decode");
  const result = { ...fields };
  const money = monetarySpans(text, profile);
  const personal = [...new Set(privateCopies(fields))].flatMap(value => occurrences(text, value));
  const groups = groupedMasks(text);
  const frames = maskFrames(text, groups, personal);
  const qualifiers = partyMasks(text, frames, personal.filter(s => s.value === fields.counterparty && wholeCopy(text, s)));
  const blocked = new Set([...frames.filter(f => !f.whole && (f.bare || f.labelledPhone)).map(f => f.mask.start),
    ...qualifiers.filter(q => q.blocked).map(q => q.mask.start)]);
  const detected = masks(text, fields, money, personal, groups);
  const endpointRoles = transferRoles(text, detected.identifiers, fields, money, personal);
  const partyPhones = qualifiers.filter(q => q.infer).map(q => q.mask);
  const partyValues = new Set([...detected.identifiers.filter(s => endpointRoles.get(s.start) === "party"), ...partyPhones].map(s => s.value));
  const eligibleAccounts = detected.accounts.filter(s => !qualifiers.some(q => q.mask.start === s.start && !q.account));
  const accounts = eligibleAccounts.filter(s => endpointRoles.get(s.start) !== "party" &&
    (!partyValues.has(s.value) || endpointRoles.get(s.start) === "account"));
  const rawAccount = fields.account;
  const rejectedAccount = typeof rawAccount === "string" && partyValues.has(rawAccount) &&
    !detected.identifiers.some(s => s.value === rawAccount && endpointRoles.get(s.start) === "account");
  const croppedPartyAccount = typeof rawAccount === "string" && !!rawAccount && [...partyValues].some(value =>
    value !== rawAccount && value.includes(rawAccount)) && !copiedIdentifierOccurs(text, rawAccount);
  if (rejectedAccount) result.account = null;
  const needsAccountProof = rejectedAccount || new Set(eligibleAccounts.map(s => s.value)).size > 1 &&
    new Set(accounts.map(s => s.value)).size === 1;
  const proposedAccounts = needsAccountProof ? accounts.filter(s => endpointRoles.get(s.start) === "account") : accounts;
  const phones = detected.phones.filter(s => !blocked.has(s.start) && !qualifiers.some(q => q.mask.start === s.start && q.infer));
  if (!phones.length) phones.push(...partyPhones.filter(s => !personal.some(p => p.value === s.value) || fields.phone === s.value ||
    rawAccount === s.value && !freeSlots.some(slot => fields[slot] === s.value) && !fields.other?.includes(s.value)));
  const rejectedPhone = typeof fields.phone === "string" && groups.some(s => blocked.has(s.start) && s.value === fields.phone) &&
    !phones.some(s => s.value === fields.phone) && copiedIdentifierOccurs(text, fields.phone) &&
    !frames.some(f => f.outerPhone && !blocked.has(f.mask.start) && f.mask.value === fields.phone);
  if (rejectedPhone) result.phone = null;
  const named = new Set([...freeSlots.map(slot => fields[slot]), fields.account, fields.phone]);
  const privateTotals: Span[] = [];
  const totals = money.flatMap(m => {
    const before = wordMatches(text.slice(0, m.start), totalBefore, "", null).find(label => {
      const sub = wordMatches(text.slice(0, label.index), subtotalPrefix, "", null)[0];
      return !sub || personal.some(p => p.start < sub.index && sub.index < p.end && p.end <= label.index && wholeCopy(text, p));
    });
    const after = wordMatches(text.slice(m.end), totalAfter, null, "")[0];
    if (!before && !after) return [];
    const start = before?.index ?? m.start, end = m.end + (after?.[0].length ?? 0);
    const label = text.slice(start, end);
    if (personalPrefix(text.slice(0, start)) || personal.some(s => s.start <= start && end <= s.end &&
        (named.has(s.value) || s.value !== label && s.value.replace(/[.,;:!?؛؟]$/u, "") !== label) && !/(?:[;!?|]\s*|\.\s+)$/u.test(text.slice(s.start, start)))) {
      privateTotals.push({ start, end, value: label });
      return [];
    }
    return [{ ...m, label }];
  });
  const boundaries = [...eligibleAccounts, ...phones].map(s => s.start);
  for (const m of money) {
    const preceding = wordMatches(text.slice(0, m.start), labelBeforeValue, "", null)[0];
    const formatted = /[ .,٫٬]/u.test(m.number);
    const strongMarker = !!m.marker && (formatted || [...m.marker].some(c => category(c.codePointAt(0)!) === "Sc") || m.value.includes(" ") && m.marker.length >= 3);
    if (preceding && (/[:=]/u.test(preceding[0]) || formatted || strongMarker)) boundaries.push(preceding.index);
    if (strongMarker) boundaries.push(m.start);
  }
  for (const m of wordMatches(text, labelEdge, "", null)) boundaries.push(m.index);
  const edges = [...boundaries.map(start => ({ start, end: start })),
    ...groups.filter(s => wholeIdentifier(text, s, groups, otherIdCue))]
    .filter(edge => !privateTotals.some(s => s.start <= edge.start && edge.start < s.end));
  for (const slot of freeSlots) {
    const surface = fields[slot];
    if (typeof surface !== "string" || !surface) continue;
    const prints = personal.filter(s => s.value === surface);
    if (!prints.length) continue;
    const whole = prints.find(s => wholeCopy(text, s));
    const at = (whole ?? prints[0]).start;
    if (slot === "holderName" && (surface.length > 120 || wordMatches(surface, labelEdge, "", null).length > 1) &&
        !endsWithLabel(text.slice(0, at), /(?:dear|hello|welcome|bonjour|cher|chère|holder|titulaire)[ :=]+$/iu)) {
      result.holderName = null;
      continue;
    }
    const localEdges = slot === "counterparty" ? [...edges, ...qualifiers.filter(q => q.nameStart === at)
      .map(q => ({ start: q.nameEnd, end: q.mask.end }))] : edges;
    const end = Math.min(surface.length, ...localEdges.filter(edge => edge.start > at && edge.end <= at + surface.length).map(edge => edge.start - at));
    const dot = end < surface.length ? /\.[\s(|;,:\[]*$/u.exec(surface.slice(0, end)) : null;
    const cut = dot && surface.charAt(dot.index - 1) !== "." && /\s/u.test(surface.charAt(dot.index + 1)) ? dot.index : end;
    let core = end === surface.length ? surface : surface.slice(0, cut).replace(/[ (|;,:\[]+$/u, "");
    if (slot === "branch") core = core.replace(/^(?:(?:branch|agence)\s*[:=]\s*|branch of |agence de |agence d['’])/iu, "")
      .replace(/ (?:branch|agence)$/iu, "");
    if (core) result[slot] = core !== surface && !whole ? null : core;
  }
  const date = fields.date;
  if (typeof date === "string" && text.includes(date) && /[.,;!?]$/u.test(date)) {
    const digit = "[" + digitCharacters(date) + "]";
    const core = date.slice(0, -1);
    const wordDate = new RegExp("^" + digit + "{1,2} ([^ ]{2,})(?: " + digit + "{2,4})?$", "u").exec(core);
    if (new RegExp("^" + digit + "{1,4}[./-]" + digit + "{1,2}[./-]" + digit + "{1,4}$", "u").test(core) ||
        wordDate && [...wordDate[1]].every(c => "LM".includes(category(c.codePointAt(0)!)[0])))
      result.date = occurrences(text, date).some(s => wholeCopy(text, s)) ? core : null;
  }
  const time = fields.time;
  if (typeof time === "string" && text.includes(time)) {
    const digit = "[" + digitCharacters(time) + "]";
    const match = new RegExp("^(" + digit + "{1,2}:" + digit + "{2}(?::" + digit + "{2})?(?: ?[ap](?:\\.m\\.|m))?)(.+)$", "iu").exec(time);
    const identifier = match && /^ (?:\/|\|) (.+)$/u.exec(match[2])?.[1];
    if (match && (/^[.,;!?]$/u.test(match[2]) || identifier && [...identifier].every(c =>
      "._/-".includes(c) || "LM".includes(category(c.codePointAt(0)!)[0]) || decimal(c.codePointAt(0)!) !== null) ||
        new RegExp("^ " + fieldLabel + "\\s*[:=]\\s*[^:]+$", "iu").test(match[2]))) {
      try { parseTime(match[1]); result.time = occurrences(text, time).some(s => wholeCopy(text, s)) ? match[1] : null; }
      catch (error) { if (!(error instanceof EngineError)) throw error; }
    }
  }
  for (const [slot, spans] of [["account", proposedAccounts], ["phone", phones]] as const) {
    const distinct = [...new Set(spans.map(s => s.value))];
    if (distinct.length !== 1) continue;
    const raw = (slot === "phone" ? rejectedPhone : rejectedAccount) ? null : fields[slot];
    if (raw !== null && typeof raw !== "string") continue;
    const cue = slot === "account" ? accountCue : phoneCue;
    const explicit = spans.some(s => sourceCue(text.slice(0, s.start), cue, personal));
    if ((raw === null || raw.length > 0 && !(slot === "account" && croppedPartyAccount) && distinct[0].includes(raw) && !copiedIdentifierOccurs(text, raw)) &&
        (profile !== "NONE" || explicit)) result[slot] = distinct[0];
    const differentSlot = slot === "account" ? "phone" : "account";
    const independentlyLabelled = (label: RegExp) => occurrences(text, distinct[0]).some(copy =>
      !spans.some(s => s.start === copy.start) && sourceCue(text.slice(0, copy.start), label, personal) &&
      wholeIdentifier(text, copy, groupedMasks(text), label));
    if (explicit && result[slot] === distinct[0] && fields[differentSlot] === distinct[0] &&
        !independentlyLabelled(differentSlot === "phone" ? phoneCue : accountCue) &&
        !(differentSlot === "phone" && partyPhones.some(p => p.value === distinct[0] && !spans.some(s => s.start === p.start)))) result[differentSlot] = null;
    if (slot === "account" && fields.reference === distinct[0] && result.account === distinct[0] && !independentlyLabelled(referenceCue)) result.reference = null;
  }
  if (totals.length === 1 && (fields.other === null || Array.isArray(fields.other) && fields.other.length && fields.other.every(v => typeof v === "string" && v))) {
    const total = totals[0];
    const assigned = [fields.amount, fields.fee, fields.balance, fields.availableBalance].filter((v): v is string =>
      typeof v === "string" && numberCopy(total, v));
    const separate = money.filter(m => m.start !== total.start && assigned.some(raw => numberCopy(m, raw)) && monetaryOperand(text, m, personal));
    if (separate.length >= assigned.length && assigned.every(raw =>
      separate.filter(m => numberCopy(m, raw)).length >= assigned.filter(value => value === raw).length)) {
      const other = (fields.other ?? []).map(v => text.includes(v) && (v === total.label || v.replace(/[.,;:!?؛؟]$/u, "") === total.label || numberCopy(total, v)) ? total.core : v);
      if (!other.includes(total.core)) {
        const next = other.findIndex(value => text.indexOf(value) > total.start);
        other.splice(next < 0 ? other.length : next, 0, total.core);
      }
      result.other = other;
    }
  }
  if (failedEvent(text, personal, money, result, [...eligibleAccounts, ...phones])) result.direction = "none";
  return result;
}
