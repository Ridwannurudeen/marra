import { admit, exactKeys, serialize, skeletonHash, validateVerifiedNames } from '../../../engine/ts/src/index';
import { CLOSED_SPELLINGS } from './closed-spellings';
import { requireSession, usageOperation, type DataDocument, type Operation, type ProtocolState } from './protocol';
export const PRACTICE_BANKS = ['Marra Practice Bank', 'Kite Practice Bank', 'Cedar Practice Bank'] as const;
const punctuation = new Set(['|', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}']);
export function validateClosedAnchors(anchors: readonly string[], names: readonly string[]): void {
  admit(anchors);
  if (names.length) validateVerifiedNames(names);
  const phrases = names.map(name => name.split(' '));
  for (const anchor of anchors) {
    const tokens = anchor.trim().split(' ').filter(Boolean);
    for (let index = 0; index < tokens.length;) {
      const name = phrases.find(words => words.every((word, offset) => tokens[index + offset] === word));
      if (name) index += name.length;
      else if (CLOSED_SPELLINGS.has(tokens[index]) || punctuation.has(tokens[index])) index++;
      else throw new Error('Literal is outside the closed public vocabulary');
    }
  }
}
export async function composePractice(session: string, anchors: readonly string[], state: Pick<ProtocolState, 'uid' | 'used' | 'now' | 'tagSalt'>, owner?: DataDocument | null): Promise<Operation[]> {
  requireSession(session);
  if (!PRACTICE_BANKS.some(name => anchors[0]?.startsWith(name + ' '))) throw new Error('Practice bank prefix required');
  validateClosedAnchors(anchors, PRACTICE_BANKS);
  const hash = await skeletonHash(anchors);
  const target = `practice/${session}/templates/${hash}`;
  if (owner != null && (!exactKeys(owner, ['ownerMember']) || owner.ownerMember !== state.uid)) throw new Error('Practice owner mismatch');
  return [...(owner == null ? [{ path: `practice/${session}`, data: { ownerMember: state.uid } }] : []),
    { path: target, data: { canonical: serialize(anchors), anchors: [...anchors], practice: true, createdAt: state.now } },
    usageOperation(state.uid, state.used, 'practice', target, state.now, state.tagSalt)];
}
export function createPracticeSession(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
