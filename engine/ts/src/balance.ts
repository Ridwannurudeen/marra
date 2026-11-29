import { EngineError, reject } from "./errors.js";
import { MONEY_PROFILES, exactKeys } from "./typing.js";
import { compareUtf8, normalize, utf8 } from "./unicode.js";
import type { Direction, MoneyProfile } from "./typing.js";
import type { FeeMode, Kind } from "./reading.js";

export const BALANCE_WARNING = "The balance does not follow from the previous alert.";
export interface BalanceInput {
  previous: string | null;
  kind: Kind;
  effect: Direction;
  feeMode: FeeMode;
  amount: string | null;
  fee: string | null;
  balance: string | null;
  knownSource: boolean;
  pending?: boolean;
}
export interface BalanceOutcome {
  comparison: "follows" | "warning" | "none";
  expected: string | null;
  baseline: string | null;
  warning?: string;
  duplicate?: boolean;
}

function minor(value: string): bigint {
  const body = value.startsWith("-") ? value.slice(1) : value;
  if (body.length === 0 || [...body].some(scalar => !"0123456789".includes(scalar)) ||
      (body.length > 1 && body.startsWith("0")) || value === "-0") reject("balance");
  return BigInt(value);
}

export function checkBalance(input: BalanceInput): BalanceOutcome {
  const none: BalanceOutcome = { comparison: "none", expected: null, baseline: input.previous };
  if (!input.knownSource || (input.pending != null && input.pending !== false) || ["failed", "loan_due", "token", "otp"].includes(input.kind) ||
      input.balance === null ||
      (input.kind === "reversal" && input.effect === "none")) return none;
  const reported = minor(input.balance);
  let delta: bigint;
  if (input.kind === "fee") {
    if (input.feeMode !== "none" || input.fee === null || input.effect !== "debit") return none;
    const fee = minor(input.fee);
    if (fee < 0n) reject("balance");
    delta = -fee;
  } else {
    if (input.amount === null || !["debit", "credit"].includes(input.effect) ||
        ((input.kind === "debit" || input.kind === "credit") && input.kind !== input.effect) ||
        (input.fee === null && input.feeMode !== "none") || (input.fee !== null && input.feeMode === "none")) return none;
    const amount = minor(input.amount);
    if (amount < 0n) reject("balance");
    delta = input.effect === "debit" ? -amount : amount;
    if (input.fee !== null) {
      const fee = minor(input.fee);
      if (fee < 0n) reject("balance");
      // Unknown treatment supports no comparison, but the printed balance is still the latest known one.
      if (input.feeMode === "unknown") return { comparison: "none", expected: null, baseline: reported.toString() };
      if (input.feeMode === "additional") delta -= fee;
    }
  }
  if (input.previous === null) return { comparison: "none", expected: null, baseline: reported.toString() };
  const expected = (minor(input.previous) + delta).toString();
  return expected === reported.toString()
    ? { comparison: "follows", expected, baseline: reported.toString() }
    : { comparison: "warning", expected, baseline: reported.toString(), warning: BALANCE_WARNING };
}

export interface BalanceEvent extends Omit<BalanceInput, "previous"> {
  sender: string;
  currency: string;
  account: string | null;
  profile: MoneyProfile;
  message: string;
  receivedAt: number;
  eventTime: number;
  coverageGap?: boolean;
  outOfOrder?: boolean;
  availableBalance?: string | null;
}
interface Baseline {
  sender: string; account: string; currency: string; value: string;
  eventTime: number; profile: MoneyProfile; receivedAt: number;
}
interface Seen { sender: string; message: string; receivedAt: number }
interface BalanceState { version: "BALANCE-A"; savedAt: number; baselines: Baseline[]; seen: Seen[] }
const ttl = 86400000;
const stateBytes = 262144;

function stateTime(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) reject("balance-state-time");
  return value;
}

function stateText(value: unknown, maxBytes?: number, maxScalars?: number): string {
  if (typeof value !== "string") reject("balance-state");
  try {
    if (value.length === 0 || normalize(value) !== value ||
        (maxBytes !== undefined && utf8(value).length > maxBytes) ||
        (maxScalars !== undefined && [...value].length > maxScalars)) reject("balance-state");
  } catch (error) {
    if (!(error instanceof EngineError)) throw error;
    reject("balance-state");
  }
  return value;
}

function accountKey(sender: string, account: string): string {
  return `${sender.length}:${sender}${account.length}:${account}`;
}

function seenKey(sender: string, message: string): string {
  return `${sender.length}:${sender}${message}`;
}

function stateObject(savedAt: number, baselines: Iterable<Baseline>, seen: Iterable<Seen>): BalanceState {
  const baselineRows = [...baselines].map(row => ({ sender: row.sender, account: row.account,
    currency: row.currency, value: row.value, eventTime: row.eventTime, profile: row.profile, receivedAt: row.receivedAt }));
  const seenRows = [...seen].map(row => ({ sender: row.sender, message: row.message, receivedAt: row.receivedAt }));
  for (const row of baselineRows) { stateText(row.sender, 144); stateText(row.account, undefined, 128); }
  for (const row of seenRows) stateText(row.sender, 144);
  baselineRows.sort((left, right) => compareUtf8(accountKey(left.sender, left.account) + ":" + left.currency,
    accountKey(right.sender, right.account) + ":" + right.currency));
  seenRows.sort((left, right) => compareUtf8(seenKey(left.sender, left.message), seenKey(right.sender, right.message)));
  return { version: "BALANCE-A", savedAt, baselines: baselineRows, seen: seenRows };
}

function validateRows(state: Record<string, unknown> | BalanceState, now: number): { baselines: Baseline[]; seen: Seen[] } {
  const savedAt = stateTime(state.savedAt);
  if (savedAt > now) reject("balance-state-time");
  if (!Array.isArray(state.baselines) || !Array.isArray(state.seen)) reject("balance-state");
  if (state.baselines.length > 1024 || state.seen.length > 1024) reject("balance-state-size");
  let previous: string | undefined;
  const accounts = new Set<string>();
  const baselines = state.baselines.map((element: unknown): Baseline => {
    if (!exactKeys(element, ["sender", "account", "currency", "value", "eventTime", "profile", "receivedAt"])) reject("balance-state");
    const sender = stateText(element.sender, 144);
    const account = stateText(element.account, undefined, 128);
    const profile = element.profile;
    if (typeof profile !== "string" || !Object.hasOwn(MONEY_PROFILES, profile) || profile === "NONE" ||
        MONEY_PROFILES[profile as MoneyProfile].currency !== element.currency) reject("balance-state");
    if (typeof element.value !== "string" || element.value.length > 1024) reject("balance-state");
    try { minor(element.value); } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      reject("balance-state");
    }
    const eventTime = stateTime(element.eventTime);
    const receivedAt = stateTime(element.receivedAt);
    if (eventTime > savedAt || receivedAt > savedAt) reject("balance-state-time");
    const identity = accountKey(sender, account);
    const key = identity + ":" + element.currency;
    if ((previous !== undefined && compareUtf8(previous, key) >= 0) || accounts.has(identity)) reject("balance-state");
    accounts.add(identity);
    previous = key;
    return { sender, account, currency: element.currency as string, value: element.value, eventTime,
      profile: profile as MoneyProfile, receivedAt };
  });
  previous = undefined;
  const seen = state.seen.map((element: unknown): Seen => {
    if (!exactKeys(element, ["sender", "message", "receivedAt"])) reject("balance-state");
    const sender = stateText(element.sender, 144);
    const message = stateText(element.message);
    const receivedAt = stateTime(element.receivedAt);
    if (receivedAt > savedAt) reject("balance-state-time");
    const key = seenKey(sender, message);
    if (previous !== undefined && compareUtf8(previous, key) >= 0) reject("balance-state");
    previous = key;
    return { sender, message, receivedAt };
  });
  return { baselines, seen };
}

export class BalanceTracker {
  private baselines = new Map<string, Baseline>();
  private seen = new Map<string, Seen>();
  private receiptFloor: number | undefined;
  private latestReceivedAt: number | undefined;

  static restoreState(serialized: string, now: number, coverageContinuous = false): BalanceTracker {
    const clock = stateTime(now);
    if (typeof coverageContinuous !== "boolean" || typeof serialized !== "string") reject("balance-state");
    if (serialized.length > stateBytes) reject("balance-state-size");
    let size: number;
    try { size = utf8(serialized).length; } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      reject("balance-state");
    }
    if (size > stateBytes) reject("balance-state-size");
    let depth = 0;
    let quoted = false;
    let escaped = false;
    for (const scalar of serialized) {
      if (quoted) {
        if (escaped) escaped = false;
        else if (scalar === "\\") escaped = true;
        else if (scalar === '"') quoted = false;
      } else if (scalar === '"') quoted = true;
      else if (scalar === "[" || scalar === "{") {
        if (++depth > 3) reject("balance-state");
      } else if (scalar === "]" || scalar === "}") depth--;
    }
    let state: unknown;
    try { state = JSON.parse(serialized) as unknown; } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      reject("balance-state");
    }
    if (!exactKeys(state, ["version", "savedAt", "baselines", "seen"])) reject("balance-state");
    if (state.version !== "BALANCE-A") reject("balance-state-version");
    const { baselines, seen } = validateRows(state, clock);
    if (JSON.stringify(stateObject(stateTime(state.savedAt), baselines, seen)) !== serialized) reject("balance-state");
    if (size + 16 - stateTime(state.savedAt).toString().length > stateBytes) reject("balance-state-size");
    const tracker = new BalanceTracker();
    if (coverageContinuous) for (const row of baselines) {
      if (clock - row.receivedAt < ttl) tracker.baselines.set(accountKey(row.sender, row.account) + ":" + row.currency, row);
    }
    for (const row of seen) if (clock - row.receivedAt < ttl) tracker.seen.set(seenKey(row.sender, row.message), row);
    tracker.receiptFloor = clock;
    tracker.latestReceivedAt = clock;
    return tracker;
  }

  exportState(now: number): string {
    const clock = stateTime(now);
    if ((this.latestReceivedAt !== undefined && clock < this.latestReceivedAt) ||
        (this.receiptFloor !== undefined && clock < this.receiptFloor)) reject("balance-state-time");
    const { baselines, seen } = validateRows(stateObject(clock, this.baselines.values(), this.seen.values()), clock);
    const retainedBaselines = baselines.filter(row => clock - row.receivedAt < ttl);
    const retainedSeen = seen.filter(row => clock - row.receivedAt < ttl);
    const serialized = JSON.stringify(stateObject(clock, retainedBaselines, retainedSeen));
    if (utf8(serialized).length > stateBytes) reject("balance-state-size");
    for (const [key, row] of this.baselines) if (clock - row.receivedAt >= ttl) this.baselines.delete(key);
    for (const [key, row] of this.seen) if (clock - row.receivedAt >= ttl) this.seen.delete(key);
    this.receiptFloor = clock;
    return serialized;
  }

  ingest(event: BalanceEvent): BalanceOutcome {
    if (!Number.isFinite(event.receivedAt) || !Number.isFinite(event.eventTime)) reject("balance");
    const receivedAt = stateTime(event.receivedAt);
    const eventTime = stateTime(event.eventTime);
    if (eventTime > receivedAt) reject("balance-state-time");
    if (this.receiptFloor !== undefined && event.receivedAt < this.receiptFloor) reject("balance-state-time");
    const message = normalize(event.message);
    stateText(event.sender, 144);
    const eventKey = `${event.sender.length}:${event.sender}${message}`;
    const baselines = new Map(this.baselines);
    const seen = new Map(this.seen);
    for (const [key, row] of seen) {
      if (receivedAt - row.receivedAt >= ttl) seen.delete(key);
    }
    for (const [key, row] of baselines) if (receivedAt - row.receivedAt >= ttl) baselines.delete(key);
    let result: BalanceOutcome;
    if (seen.has(eventKey)) {
      if (event.knownSource && event.account && (event.coverageGap || event.outOfOrder)) {
        const prefix = accountKey(event.sender, event.account) + ":";
        for (const key of baselines.keys()) if (key.startsWith(prefix)) baselines.delete(key);
      }
      result = { comparison: "none", expected: null, baseline: null, duplicate: true };
    } else {
      seen.set(eventKey, { sender: event.sender, message, receivedAt });
      if (seen.size > 1024) {
        const oldest = [...seen].sort((left, right) => left[1].receivedAt - right[1].receivedAt || compareUtf8(left[0], right[0]))[0];
        seen.delete(oldest[0]);
      }
      if (!event.knownSource || event.account === null || event.account === "") {
        result = { comparison: "none", expected: null, baseline: null };
      } else {
        const identity = accountKey(event.sender, event.account);
        const key = identity + ":" + event.currency;
        for (const existingKey of baselines.keys()) {
          if (existingKey.startsWith(identity + ":") && (event.coverageGap || existingKey !== key)) baselines.delete(existingKey);
        }
        const prior = baselines.get(key);
        const reset = event.coverageGap || event.outOfOrder || (prior !== undefined && (eventTime < prior.eventTime || event.profile !== prior.profile));
        if (reset) baselines.delete(key);
        result = checkBalance({ ...event, previous: reset ? null : prior?.value ?? null });
        // Store whatever would start a fresh baseline, so an unknown fee re-anchors without a comparison.
        if (result.baseline !== null && checkBalance({ ...event, previous: null }).baseline !== null) {
          const row = { sender: event.sender, account: event.account, currency: event.currency,
            value: result.baseline, eventTime, profile: event.profile, receivedAt };
          validateRows(stateObject(Number.MAX_SAFE_INTEGER, [row], []), Number.MAX_SAFE_INTEGER);
          baselines.set(key, row);
          if (baselines.size > 1024) {
            const oldest = [...baselines].sort((left, right) => left[1].receivedAt - right[1].receivedAt || compareUtf8(left[0], right[0]))[0];
            baselines.delete(oldest[0]);
          }
        }
      }
    }
    const snapshot = stateObject(Number.MAX_SAFE_INTEGER, baselines.values(), seen.values());
    if (utf8(JSON.stringify(snapshot)).length > stateBytes) reject("balance-state-size");
    this.baselines = baselines;
    this.seen = seen;
    this.latestReceivedAt = Math.max(this.latestReceivedAt ?? receivedAt, receivedAt);
    return result;
  }
}
