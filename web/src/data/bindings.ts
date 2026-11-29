import type { SenderPlan } from '../../../engine/ts/src/index';
import type { TemplateDocument } from './protocol';

export function selectSenderPlans(template: Pick<TemplateDocument, 'senderSupport' | 'senderPlans'>): {
  active: { senderHash: string; plan: SenderPlan }[];
  conflicts: string[];
} {
  const quorums = new Map<string, string[]>();
  for (const [pair, count] of Object.entries(template.senderSupport ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (!Number.isInteger(count) || count < 2) continue;
    const senderHash = pair.slice(0, 64);
    quorums.set(senderHash, [...(quorums.get(senderHash) ?? []), pair]);
  }
  const active: { senderHash: string; plan: SenderPlan }[] = [], conflicts: string[] = [];
  for (const [senderHash, pairs] of quorums) {
    if (pairs.length > 1) conflicts.push(senderHash);
    else {
      const plan = template.senderPlans?.[pairs[0]];
      if (plan) active.push({ senderHash, plan });
    }
  }
  return { active, conflicts };
}
