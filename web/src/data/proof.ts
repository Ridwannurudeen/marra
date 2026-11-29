import type { ConfirmedDocument, TemplateDocument } from './protocol';
import { admit, installFrame, serialize, skeletonHash, typingCanonical, typingDigest, type TypingPlan } from '../../../engine/ts/src/index';
export async function verifyPublicTemplate(hash: string, template: TemplateDocument): Promise<TypingPlan | null> {
  if (!template.revealed) return null;
  if (!template.anchors) throw new Error('Missing released anchors');
  admit(template.anchors);
  if (serialize(template.anchors) !== template.canonical || await skeletonHash(template.anchors) !== hash) throw new Error('Released skeleton hash mismatch');
  if (!template.typing) return null;
  const locked = template.typing;
  const typing: TypingPlan = { version: locked.version, direction: locked.direction, moneyProfile: locked.moneyProfile, slots: [...locked.slots] };
  if (typingCanonical(typing) !== locked.canonical || await typingDigest(typing) !== locked.digest) throw new Error('Locked typing digest mismatch');
  await installFrame({ hash, canonical: template.canonical!, typing });
  return typing;
}
export function proofSheet(hash: string, template: TemplateDocument, readings: readonly ConfirmedDocument[]) {
  return {
    hash, template, canonical: template.revealed ? template.canonical ?? null : null,
    structuralAccounts: template.teacherCount,
    teacherTrail: null,
    teacherTrailVisibility: 'owner-only' as const,
    readings: readings.map(record => ({
      digest: record.digest, proposedAt: record.createdAt, revealedAt: record.confirmation.confirmedAt,
      accounts: [record.proposerTag, record.confirmation.accountTag],
      independentAccounts: record.proposerTag !== record.confirmation.accountTag,
      inferenceSource: null,
      inferenceEvidence: 'not-stored-in-version-a' as const,
      modelKey: record.payload.modelKey, modelVersion: record.payload.modelVersion,
    })),
    hybrid: readings.map(record => ({ job: 'confirmed-reading' as const,
      modelKey: record.payload.modelKey, inferenceMode: null,
      why: 'protocol-has-no-inference-source-evidence' as const,
    })),
  };
}
export type ProofSheet = ReturnType<typeof proofSheet>;
