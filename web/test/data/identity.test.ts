import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountTag, behaviourDigest, composeCommit, createTagSalt, googleMember, memberFromClaims, senderDigest, storedTagSalt, teacherPath, usageOperation } from '../../src/data/protocol';

const member = '48B6D8883A6400FE69A06831A0BC7720F839570538E7A432EA5307585B806B70';
const hash = '953AB57234CF3B726EFF089AA1212D945C12D4C7006E9D27D357A5847666C0C2';
const salt = '000102030405060708090A0B0C0D0E0F101112131415161718191A1B1C1D1E1F';
const claims = (subjects: unknown = ['synthetic-teacher-a']) => ({ email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': subjects } } });
afterEach(() => vi.restoreAllMocks());
describe('Revision 6.1 identity and salted SPEC vectors', () => {
  it('matches the exact Google member vector and ignores Firebase UID re-minting', async () => {
    expect(await googleMember('synthetic-teacher-a')).toBe(member);
    expect(await memberFromClaims({ ...claims(), user_id: 'first-uid' })).toBe(member);
    expect(await memberFromClaims({ ...claims(), user_id: 'second-uid' })).toBe(member);
    expect(await memberFromClaims(claims(['synthetic-teacher-b']))).not.toBe(member);
  });
  it.each([undefined, null, [], [''], ['a', 'b'], [1], 'synthetic-teacher-a'])('rejects absent or ambiguous subject claims %j', async subjects => {
    const token = claims(); token.firebase.identities['google.com'] = subjects;
    await expect(memberFromClaims(token)).rejects.toThrow('identity');
  });
  it.each([{ ...claims(), email_verified: false }, { firebase: claims().firebase }, { ...claims(), firebase: { ...claims().firebase, sign_in_provider: 'anonymous' } }, {}])('rejects ineligible contributor claims', async token => {
    await expect(memberFromClaims(token)).rejects.toThrow('Google');
  });
  it('preserves exact subject bytes and rejects invalid UTF-16', async () => {
    expect(await googleMember('Subject')).not.toBe(await googleMember('subject'));
    expect(await googleMember('\u00e9')).not.toBe(await googleMember('e\u0301'));
    await expect(googleMember('\ud800')).rejects.toThrow();
  });
  it('matches sender, salted account and behavioural digest vectors', async () => {
    const sender = await senderDigest('app:com.kite.bank');
    expect(sender).toBe('BF1BC49636CB2F4386CA5A11D149D5E3ABC8B8B2C24B58CF697CD7BB983A237D');
    expect(await accountTag(hash, member, salt)).toBe('5BEDCB5A0A0F445F1B1FFCBE1A9ABB9DF6966C70EC82A8A42EE47FF1864164B5');
    expect(await behaviourDigest(sender, hash, member, salt)).toBe('36B80BB95BB0B1D5CDBFA7AC6DC93889160621457DA75FEDEA4D27D00BD5BBCB');
  });
  it.each([undefined, '', 'a'.repeat(64), 'A'.repeat(63), 'G'.repeat(64)])('never accepts an absent or invalid salt %s', async tagSalt => {
    await expect(accountTag(hash, member, tagSalt)).rejects.toThrow('salt');
    expect(() => usageOperation(member, 0, 'lock', `templates/${hash}`, 1, tagSalt)).toThrow('salt');
    expect(() => storedTagSalt({ used: 1, tagSalt })).toThrow('administrative salt migration');
  });
  it('refuses raw UID in private paths and digest inputs', async () => {
    expect(() => teacherPath(hash, 'synthetic-uid')).toThrow('hash');
    await expect(accountTag(hash, 'synthetic-uid', salt)).rejects.toThrow('hash');
  });
  it('generates exactly 32 cryptographic bytes encoded uppercase and reuses stored salts', () => {
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation(array => {
      const bytes = array as Uint8Array;
      expect(bytes).toHaveLength(32);
      bytes.set(Array.from({ length: 32 }, (_, index) => index));
      return array;
    });
    expect(createTagSalt()).toBe(salt);
    expect(random).toHaveBeenCalledOnce();
    expect(storedTagSalt({ tagSalt: salt })).toBe(salt);
    expect(random).toHaveBeenCalledOnce();
  });
  it('matches the Android first-commit wire fixture including Rev 6.1 salt', async () => {
    const fixture = await import('./fixtures/rev61-first-commit.json');
    expect(await composeCommit(hash, 'listener', undefined, true, { uid: member, tagSalt: salt, used: 0, now: fixture.default.now, parent: null, teacher: null })).toEqual(fixture.default.operations);
  });
});
