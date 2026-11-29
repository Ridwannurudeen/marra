import { describe, expect, it } from 'vitest';
import type { SenderPlan } from '../../../engine/ts/src/index';
import { selectSenderPlans } from '../../src/data/bindings';

const senderHash = 'A'.repeat(64), otherHash = 'B'.repeat(64);
const digest = 'C'.repeat(64), rivalDigest = 'D'.repeat(64);
const pair = `${senderHash}:${digest}`, rivalPair = `${senderHash}:${rivalDigest}`, otherPair = `${otherHash}:${digest}`;
const plan: SenderPlan = { readingDigest: digest, typingDigest: 'E'.repeat(64), kind: 'credit', effect: 'credit', feeMode: 'none' };
const rival = { ...plan, readingDigest: rivalDigest };

describe('shared active sender plan selection', () => {
  it.each([false, true])('keeps the unique quorum with a pending rival, reverse=%s', reverse => {
    const entries = reverse ? [[rivalPair, 1], [pair, 2]] : [[pair, 2], [rivalPair, 1]];
    expect(selectSenderPlans({ senderSupport: Object.fromEntries(entries), senderPlans: { [pair]: plan, [rivalPair]: rival } }))
      .toEqual({ active: [{ senderHash, plan }], conflicts: [] });
  });
  it('keeps pending pairs inactive', () => {
    expect(selectSenderPlans({ senderSupport: { [pair]: 1 }, senderPlans: { [pair]: plan } })).toEqual({ active: [], conflicts: [] });
  });
  it('reports rival quorums while retaining another sender active', () => {
    expect(selectSenderPlans({ senderSupport: { [pair]: 2, [rivalPair]: 3, [otherPair]: 2 }, senderPlans: { [pair]: plan, [rivalPair]: rival, [otherPair]: plan } }))
      .toEqual({ active: [{ senderHash: otherHash, plan }], conflicts: [senderHash] });
  });
  it('does not activate a plan without support or an absent sender map', () => {
    expect(selectSenderPlans({ senderPlans: { [pair]: plan } })).toEqual({ active: [], conflicts: [] });
    expect(selectSenderPlans({})).toEqual({ active: [], conflicts: [] });
  });
});
