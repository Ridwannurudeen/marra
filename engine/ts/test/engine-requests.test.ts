import assert from "node:assert/strict";
import test from "node:test";
import { BalanceTracker } from "../src/balance.js";
import type { BalanceEvent, BalanceOutcome } from "../src/balance.js";
import { skeletonHash } from "../src/digests.js";
import { prepareConfirmation, prepareTeaching } from "../src/engine.js";
import type { ConfirmationInput, TeachingInput } from "../src/engine.js";
import { EngineError } from "../src/errors.js";
import { identifySource } from "../src/sender.js";
import { emptyFields } from "../src/typing.js";

const ttl = 86400000;
const anchors = ["Public bank posted debit ", " to ", " balance ", " end"];

async function confirmation(): Promise<ConfirmationInput> {
  return {
    existingHash: await skeletonHash(anchors),
    source: { kind: "paste" },
    context: { classificationAvailable: true, categoryAllowed: true, remoteBlocked: false, typingSourceVerified: true },
    samples: [["10", "Ada", "100"], ["20", "Bo", "110"], ["30", "Cy", "120"], ["40", "Eko", "130"]]
      .map(([amount, counterparty, balance]) => ({
        text: `Public bank posted debit ${amount} to ${counterparty} balance ${balance} end`,
        extraction: { sourceVerified: true, unsupportedComposite: false,
          fields: { ...emptyFields("debit"), amount, counterparty, balance } },
      })),
    typing: { version: "TYPING-A", direction: "debit", moneyProfile: "NGN_DOT", slots: ["amount", "counterparty", "balance"] },
  };
}

function event(patch: Partial<BalanceEvent> = {}): BalanceEvent {
  return { sender: "app:com.public.bank", currency: "NGN", account: "ACCT-A", profile: "NGN_DOT",
    message: "First posted alert", receivedAt: 0, eventTime: 0, knownSource: true,
    kind: "debit", effect: "debit", feeMode: "none", amount: "1000", fee: null, balance: "10000", ...patch };
}

test("ER1 confirms identical preimage bytes without granting a listener or sender capability", async () => {
  const input = await confirmation();
  const prepared = await prepareConfirmation(input);
  const listener = await prepareTeaching({ ...input, source: { kind: "app", package: "com.public.bank" } });
  assert.deepEqual(prepared, { ...listener, source: "paste", observedSource: false });
  assert.deepEqual(identifySource(input.source), { status: "unknown" });
  await assert.rejects(prepareTeaching(input), { stage: "source" });
  assert.equal("sender" in prepared || "key" in prepared || "senderVote" in prepared, false);
});

test("ER1 retains every source, sample, extraction, institution-name, typing and admission guard", async () => {
  const changes: [string, (input: ConfirmationInput) => void][] = [
    ["hash", input => { input.existingHash = "a".repeat(64); }],
    ["hash", input => { input.existingHash = "A".repeat(64); }],
    ["source", input => { (input as TeachingInput).source = { kind: "share" }; }],
    ["input", input => { Object.assign(input, { context: null }); }],
    ["category", input => { input.context.categoryAllowed = false; }],
    ["category", input => { input.context.classificationAvailable = false; }],
    ["category", input => { input.context.remoteBlocked = true; }],
    ["source", input => { input.context.typingSourceVerified = false; }],
    ["sample-count", input => { input.samples.pop(); }],
    ["sample-count", input => { input.samples = [input.samples[0], input.samples[0], input.samples[0], input.samples[0]]; }],
    ["otp", input => { input.redacted = true; }],
    ["otp", input => { input.samples[0].text = "otp 123456"; }],
    ["source", input => { input.samples[0].extraction.sourceVerified = false; }],
    ["unsupported-composite", input => { input.samples[0].extraction.unsupportedComposite = true; }],
    ["sender-name", input => { input.verifiedInstitutionNames = ["Invalid7"]; }],
    ["typing", input => { input.samples[0].extraction.fields.amount = "123"; }],
    ["copied-value", input => { input.samples[0].extraction.fields.holderName = "Public"; }],
    ["negative-corpus", input => { input.negativeCorpus = [input.samples[0].text]; }],
  ];
  for (const [stage, change] of changes) {
    const input = await confirmation();
    change(input);
    await assert.rejects(prepareConfirmation(input), { stage });
  }
});

test("ER2 continuous restore preserves arithmetic, duplicate expiry and original state bytes", () => {
  const live = new BalanceTracker();
  live.ingest(event());
  const snapshot = live.exportState(1);
  const restored = BalanceTracker.restoreState(snapshot, 1, true);
  assert.equal(restored.exportState(1), snapshot);
  for (const next of [event({ receivedAt: 2, eventTime: 2 }),
    event({ message: "Second alert", receivedAt: 3, eventTime: 3, balance: "8500" }),
    event({ message: "Third alert", receivedAt: 4, eventTime: 4, balance: "7500" }),
    event({ receivedAt: ttl, eventTime: ttl })]) {
    assert.deepEqual(restored.ingest(next), live.ingest(next));
  }
  assert.equal(restored.exportState(ttl), live.exportState(ttl));
});

test("ER2 unproven coverage drops baselines but keeps duplicate history", () => {
  const live = new BalanceTracker();
  live.ingest(event());
  const snapshot = live.exportState(0);
  for (const continuous of [undefined, false]) {
    const restored = BalanceTracker.restoreState(snapshot, 1, continuous);
    assert.equal(restored.ingest(event({ receivedAt: 1, eventTime: 1 })).duplicate, true);
    assert.deepEqual(restored.ingest(event({ message: "After restart", receivedAt: 2, eventTime: 2, balance: "1" })),
      { comparison: "none", expected: null, baseline: "1" });
  }
});

test("ER2 receipt expiry is exact and cannot be renewed by repeated exports", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  const snapshot = tracker.exportState(ttl - 1);
  const live = BalanceTracker.restoreState(snapshot, ttl - 1, true);
  assert.equal(live.ingest(event({ receivedAt: ttl - 1, eventTime: ttl - 1 })).duplicate, true);
  const expired = BalanceTracker.restoreState(snapshot, ttl, true);
  assert.deepEqual(JSON.parse(expired.exportState(ttl)), { version: "BALANCE-A", savedAt: ttl, baselines: [], seen: [] });
  assert.deepEqual(expired.ingest(event({ message: "After expiry", receivedAt: ttl, eventTime: ttl, balance: "1" })),
    { comparison: "none", expected: null, baseline: "1" });
});

test("ER2 a duplicate with a gap or ordering flag invalidates only that account baseline", () => {
  for (const flag of ["coverageGap", "outOfOrder"] as const) {
    const tracker = new BalanceTracker();
    tracker.ingest(event());
    tracker.ingest(event({ account: "ACCT-B", message: "Other account" }));
    const restored = BalanceTracker.restoreState(tracker.exportState(0), 0, true);
    assert.equal(restored.ingest(event({ receivedAt: 1, eventTime: 1, [flag]: true })).duplicate, true);
    assert.equal(restored.ingest(event({ message: "After interruption", receivedAt: 2, eventTime: 2, balance: "1" })).comparison, "none");
    assert.equal(restored.ingest(event({ account: "ACCT-B", message: "Other resumes", receivedAt: 3, eventTime: 3, balance: "9000" })).comparison, "follows");
  }
});

test("ER2 accounts, sender, currencies, profiles, gaps and ordering stay separated after restore", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  let resumed = BalanceTracker.restoreState(tracker.exportState(0), 0, true);
  assert.equal(resumed.ingest(event({ account: null, message: "No account", receivedAt: 1, eventTime: 1 })).baseline, null);
  assert.equal(resumed.ingest(event({ account: "", message: "Empty account", receivedAt: 2, eventTime: 2 })).baseline, null);
  assert.equal(resumed.ingest(event({ message: "Known account", receivedAt: 3, eventTime: 3, balance: "9000" })).comparison, "follows");
  resumed = BalanceTracker.restoreState(resumed.exportState(3), 3, true);
  for (const [index, patch] of [
    { account: "ACCT-B" }, { sender: "sms-id:OTHER" }, { currency: "USD", profile: "USD_DOT" },
    { coverageGap: true }, { outOfOrder: true }, { eventTime: 0 },
  ].entries()) {
    const restored = BalanceTracker.restoreState(resumed.exportState(3), 3, true);
    assert.equal(restored.ingest(event({ message: `Reset ${index}`, receivedAt: 4, eventTime: 4,
      ...patch } as Partial<BalanceEvent>)).comparison, "none");
  }
});

test("ER2 rejects malformed, incompatible, future, oversized and noncanonical snapshots", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  const snapshot = tracker.exportState(1);
  const mutate = (change: (value: Record<string, unknown>) => void) => {
    const value = JSON.parse(snapshot) as Record<string, unknown>;
    change(value);
    return JSON.stringify(value);
  };
  for (const serialized of ["null", "{}", "[]", "{", snapshot + " ",
    mutate(value => { value.extra = true; }),
    mutate(value => { value.seen = [null]; }),
    mutate(value => { value.baselines = [{ ...((value.baselines as object[])[0]), account: "" }]; }),
    mutate(value => { value.baselines = [{ ...((value.baselines as object[])[0]), profile: "USD_DOT" }]; }),
    mutate(value => { value.seen = [...(value.seen as object[]), ...(value.seen as object[])]; })]) {
    assert.throws(() => BalanceTracker.restoreState(serialized, 1, true), { stage: "balance-state" });
  }
  assert.throws(() => BalanceTracker.restoreState(mutate(value => { value.version = "BALANCE-B"; }), 1, true), { stage: "balance-state-version" });
  assert.throws(() => BalanceTracker.restoreState(snapshot, 0, true), { stage: "balance-state-time" });
  assert.throws(() => BalanceTracker.restoreState("x".repeat(262145), 1), { stage: "balance-state-size" });
  assert.throws(() => BalanceTracker.restoreState(mutate(value => { value.seen = Array.from({ length: 1025 }, () => (value.seen as object[])[0]); }), 1), { stage: "balance-state-size" });
});

test("ER2 successful checkpoints impose a receipt floor and rejected exports leave state intact", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  const snapshot = tracker.exportState(5);
  for (const now of [-1, 4, 0.5, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN]) {
    assert.throws(() => tracker.exportState(now), { stage: "balance-state-time" });
  }
  assert.equal(tracker.exportState(5), snapshot);
  const resumed = BalanceTracker.restoreState(snapshot, 6, true);
  assert.throws(() => resumed.ingest(event({ receivedAt: 5, eventTime: 5 })), { stage: "balance-state-time" });
  assert.equal(resumed.ingest(event({ receivedAt: 6, eventTime: 6 })).duplicate, true);
});

test("ER2 restore bounds JSON nesting while preserving brackets and escaped quotes in message text", () => {
  for (const serialized of ["[".repeat(10000) + "]".repeat(10000),
    '{"version":"BALANCE-A","savedAt":0,"baselines":[],"seen":' + "[".repeat(10000) + "]".repeat(10000) + "}"]) {
    assert.throws(() => BalanceTracker.restoreState(serialized, 0), { stage: "balance-state" });
  }
  const tracker = new BalanceTracker();
  tracker.ingest(event({ message: 'Alert [[[ { "escaped" \\"word\\" } ]]]' }));
  const snapshot = tracker.exportState(0);
  assert.equal(BalanceTracker.restoreState(snapshot, 0, true).exportState(0), snapshot);
  for (const lexeme of ["1e-400", "-0", "0.0", "0e0"]) {
    const malformed = snapshot.replace('"savedAt":0', `"savedAt":${lexeme}`);
    assert.throws(() => BalanceTracker.restoreState(malformed, 0, true), { stage: "balance-state" });
  }
});

test("ER2 ingest enforces row and byte caps without accepting an unexportable state", () => {
  const tracker = new BalanceTracker();
  for (let index = 0; index < 1025; index++) tracker.ingest(event({ account: `ACCT-${index}`, message: `Alert ${index}` }));
  const state = JSON.parse(tracker.exportState(0)) as { baselines: unknown[]; seen: unknown[] };
  assert.equal(state.baselines.length, 1024);
  assert.equal(state.seen.length, 1024);
  const large = new BalanceTracker();
  let accepted = 0;
  for (let index = 0; index < 100; index++) {
    const snapshot = large.exportState(0);
    try {
      large.ingest(event({ knownSource: false, message: `${"A".repeat(3000)} ${index}` }));
      accepted++;
    } catch (error) {
      assert.ok(error instanceof EngineError);
      assert.equal(error.stage, "balance-state-size");
      assert.equal(large.exportState(0), snapshot);
    }
  }
  assert.ok(accepted > 0 && accepted < 100);
  const snapshot = large.exportState(0);
  assert.equal(BalanceTracker.restoreState(snapshot, 0, true).exportState(0), snapshot);
  assert.equal(large.ingest(event({ knownSource: false, message: `${"A".repeat(3000)} 0` })).duplicate, true);
});

test("ER2 rejects nonportable ingests before changing rows or clocks", () => {
  const tracker = new BalanceTracker();
  tracker.ingest(event());
  const snapshot = tracker.exportState(1);
  const invalid: [string, Partial<BalanceEvent>][] = [
    ...[-1, 0.5, Number.MAX_SAFE_INTEGER + 1, Number.MAX_VALUE].flatMap(value => [
      ["balance-state-time", { receivedAt: value }],
      ["balance-state-time", { eventTime: value }],
    ] as [string, Partial<BalanceEvent>][]),
    ["balance-state-time", { eventTime: 3 }],
    ["balance-state-time", { message: "First posted alert", coverageGap: true, eventTime: 3 }],
    ...["", " bad", "a".repeat(145), "é".repeat(73), "e\u0301", "\ud800"].map(sender =>
      ["balance-state", { sender }] as [string, Partial<BalanceEvent>]),
    ...[" bad", "a".repeat(129), "\ud800"].map(account =>
      ["balance-state", { account }] as [string, Partial<BalanceEvent>]),
    ["balance-state", { currency: "USD" }],
    ["balance-state", { profile: "NONE" }],
    ["balance-state", { balance: "1".repeat(1025) }],
    ["balance", { amount: "01" }],
    ["normalized-limit", { message: "" }],
    ["normalized-limit", { message: " \t\r\n" }],
  ];
  for (const [stage, patch] of invalid) {
    assert.throws(() => tracker.ingest(event({ message: "Rejected alert", receivedAt: 2, eventTime: 2, ...patch })), { stage });
    assert.equal(tracker.exportState(1), snapshot);
  }
  assert.equal(tracker.ingest(event({ message: "After rejection", receivedAt: 2, eventTime: 2, balance: "9000" })).comparison, "follows");
});

test("ER2 ingest reserves checkpoint bytes for every later valid clock", () => {
  const tracker = new BalanceTracker();
  const clock = 999999999999999;
  for (let index = 0; index < 64; index++) tracker.ingest(event({ knownSource: false, message: `${"x".repeat(4000)} ${index}`, receivedAt: clock, eventTime: clock }));
  const snapshot = tracker.exportState(clock);
  const candidate = JSON.parse(snapshot) as { savedAt: number; seen: { sender: string; message: string; receivedAt: number }[] };
  candidate.savedAt = Number.MAX_SAFE_INTEGER;
  const last = event({ knownSource: false, message: "tail", receivedAt: clock, eventTime: clock });
  candidate.seen.push({ sender: last.sender, message: last.message, receivedAt: clock });
  const room = 262144 - Buffer.byteLength(JSON.stringify(candidate));
  assert.ok(room >= 0 && room + last.message.length <= 4096);
  last.message += "z".repeat(room);
  assert.throws(() => tracker.ingest({ ...last, message: last.message + "z" }), { stage: "balance-state-size" });
  assert.equal(tracker.exportState(clock), snapshot);
  tracker.ingest(last);
  const unreserved = JSON.parse(tracker.exportState(clock)) as typeof candidate;
  unreserved.seen.find(row => row.message === last.message)!.message += "z";
  assert.equal(Buffer.byteLength(JSON.stringify(unreserved)), 262144);
  assert.throws(() => BalanceTracker.restoreState(JSON.stringify(unreserved), clock, true), { stage: "balance-state-size" });
  const full = tracker.exportState(clock + 1);
  assert.equal(Buffer.byteLength(full), 262144);
  assert.equal(BalanceTracker.restoreState(full, clock + 1, true).exportState(clock + 1), full);
});

test("ER2 accepted-ingest sequence property always exports and restores", () => {
  let seed = 0x4d415252;
  const random = (limit: number) => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) % limit;
  };
  let accepted = 0;
  let rejected = 0;
  for (let sequence = 0; sequence < 64; sequence++) {
    const tracker = new BalanceTracker();
    let clock = 0;
    let snapshot = tracker.exportState(clock);
    let restored = BalanceTracker.restoreState(snapshot, clock, true);
    for (let step = 0; step < 32; step++) {
      const receivedAt = clock + (random(8) === 0 ? ttl : random(4));
      const patch: Partial<BalanceEvent> = {
        sender: ["sms-id:KITE", "app:com.public.bank", "é😀"][random(3)],
        account: ["ACCT-A", "ACCT-B", null, ""][random(4)],
        message: `Alert ${random(8)}`,
        receivedAt, eventTime: Math.max(0, receivedAt - random(4)),
        balance: String(random(20000)), knownSource: random(4) !== 0,
        coverageGap: random(8) === 0, outOfOrder: random(8) === 0,
        pending: random(8) === 0,
      };
      const variants: Partial<BalanceEvent>[] = [{}, {}, {}, {}, { currency: "USD", profile: "USD_DOT" },
        { eventTime: receivedAt + 1 }, { sender: "a".repeat(145) }, { message: "" },
        { knownSource: true, account: "a".repeat(129) }, { receivedAt: receivedAt + 0.5 },
        { knownSource: true, account: "ACCT-A", balance: "1".repeat(1025), pending: false },
        { message: `Large ${"x".repeat(3000)} ${random(4)}` }];
      const next = event({ ...patch, ...variants[random(variants.length)] });
      let outcome: BalanceOutcome;
      try {
        outcome = tracker.ingest(next);
      } catch (error) {
        assert.ok(error instanceof EngineError);
        assert.throws(() => restored.ingest(next), { stage: error.stage });
        assert.equal(tracker.exportState(clock), snapshot);
        rejected++;
        continue;
      }
      accepted++;
      assert.deepEqual(restored.ingest(next), outcome);
      clock = receivedAt;
      snapshot = tracker.exportState(clock);
      restored = BalanceTracker.restoreState(snapshot, clock, true);
      assert.equal(restored.exportState(clock), snapshot);
      assert.doesNotThrow(() => BalanceTracker.restoreState(snapshot, clock).exportState(clock));
    }
  }
  assert.ok(accepted > 0 && rejected > 0);
});
