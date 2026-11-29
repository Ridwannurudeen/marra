import { describe, expect, it } from 'vitest';
import { preparePractice } from '../../../engine/ts/src/index';
import { composePractice } from '../../src/data/practice';

const member = '48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70';
const salt = '000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F';
const session = 'practiceownershipaaaaa';
const state = { uid: member, used: 0, tagSalt: salt, now: 'request-time' };

describe('Revision 6.1 practice ownership', () => {
  it('creates the owner and ER3 credit template with one salted charge, in Android order', async () => {
    const template = await preparePractice('credit');
    const operations = await composePractice(session, template.anchors, state);
    expect(operations).toEqual([
      { path: `practice/${session}`, data: { ownerMember: member } },
      { path: `practice/${session}/templates/${template.hash}`, data: {
        canonical: template.canonical, anchors: template.anchors, practice: true, createdAt: state.now,
      } },
      { path: `usage/${member}`, data: {
        used: 1, updatedAt: state.now, action: 'practice',
        target: `practice/${session}/templates/${template.hash}`, tagSalt: salt,
      } },
    ]);
  });
  it('adds a template only to the exact immutable owner record', async () => {
    const template = await preparePractice('credit');
    expect(await composePractice(session, template.anchors, state, { ownerMember: member })).toHaveLength(2);
    for (const owner of [{ ownerMember: 'F'.repeat(64) }, { ownerMember: member, extra: true }, {}]) {
      await expect(composePractice(session, template.anchors, state, owner)).rejects.toThrow('owner');
    }
  });
});
