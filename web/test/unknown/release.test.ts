import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { guardInference } from '../../../engine/ts/src/policy';
import { MONEY_PROFILES, SLOT_IDS } from '../../../engine/ts/src/typing';
import { loadUnknownRelease, unknownReleaseInputs, unknownSourceDigest, verifyUnknownB2 } from '../../scripts/unknown-release';
import cases from '../../scripts/unknown-b2-cases.json';
import { UNKNOWN_DECISION_SCHEMA, validateUnknownRequest } from '../../src/unknown/wire';
import { getUnknownRelease } from '../../src/unknown/release';

const env = { VITE_FIREBASE_MODE: 'production', VITE_FIREBASE_PROJECT_ID: 'marra-dev-r80',
  VITE_FIREBASE_APP_ID: '1:575737209181:web:fixtureReader', VITE_FIREBASE_AUTH_DOMAIN: 'reader.invalid',
  VITE_FIREBASE_API_KEY: 'fixture-reader-key', VITE_APP_CHECK_SITE_KEY: 'fixture-reader-site',
  MARRA_UNKNOWN_PARENT_ORIGIN: 'https://reader.invalid', MARRA_UNKNOWN_COMPANION_ORIGIN: 'https://companion.invalid',
  MARRA_UNKNOWN_APP_ID: '1:575737209181:web:fixtureChild', MARRA_UNKNOWN_API_KEY: 'fixture-child-key', MARRA_UNKNOWN_APP_CHECK_SITE_KEY: 'fixture-site' };
// These bindings exist only in parser tests. No test writes a receipt in the release directory.
const testBindings = { sourceSha256: '1'.repeat(64), configSha256: '2'.repeat(64), corpusSha256: '3'.repeat(64),
  model: 'fixture-only', sdkVersion: 'fixture-only', requestedMode: 'fixture-only' };
function fixture() {
  return { version: 'MARRA-B2-1', evidenceClass: 'live-firebase-ai-logic', ...testBindings, captureSha256: '4'.repeat(64),
    canaries: { nameCases: 20, numberCases: 20, leakedNameTokens: 0, leakedNumberTokens: 0 },
    cases: Object.entries(cases).map(([caseId, expected]) => ({ caseId, shapeSha256: expected.shapeSha256,
      kind: expected.kind, inferenceSource: 'in_cloud', leakedNameTokens: 0 })) };
}

describe('build-only B2 decision', () => {
  it('exposes no release from browser state or public configuration alone', () => {
    expect(getUnknownRelease()).toBeNull();
    expect(loadUnknownRelease({ ...env, VITE_ENABLE_UNKNOWN: 'true', MARRA_UNKNOWN_READER: JSON.stringify(env) })).toBeNull();
    expect(() => loadUnknownRelease({ ...env, MARRA_UNKNOWN_B2_SHA256: 'true' })).toThrow(/receipt SHA-256/);
    expect(() => loadUnknownRelease({ ...env, MARRA_UNKNOWN_B2_SHA256: '0'.repeat(64) })).toThrow();
  });

  it.each(Object.keys(env))('requires the explicit parent and companion setting %s', key => {
    expect(() => unknownReleaseInputs({ ...env, [key]: undefined })).toThrow();
  });

  it.each([
    { VITE_FIREBASE_MODE: 'emulator' }, { VITE_FIREBASE_MODE: 'dev' }, { VITE_APPCHECK_DEBUG_TOKEN: '' },
    { VITE_FIREBASE_PROJECT_ID: 'demo-fake' }, { VITE_FIREBASE_PROJECT_ID: 'marra-aad9c' },
    { MARRA_UNKNOWN_APP_ID: '1:1234567890:web:fixtureOther' }, { MARRA_UNKNOWN_APP_CHECK_SITE_KEY: 'bad key' },
    { MARRA_UNKNOWN_COMPANION_ORIGIN: env.MARRA_UNKNOWN_PARENT_ORIGIN }, { MARRA_UNKNOWN_COMPANION_ORIGIN: 'https://companion.invalid/' },
    { MARRA_UNKNOWN_COMPANION_ORIGIN: 'http://companion.invalid' }, { MARRA_UNKNOWN_PARENT_ORIGIN: 'https://name@reader.invalid' },
    { MARRA_UNKNOWN_PARENT_ORIGIN: 'https://reader.invalid?x=1' }, { MARRA_UNKNOWN_PARENT_ORIGIN: 'https://reader.invalid#part' },
    { MARRA_UNKNOWN_PARENT_ORIGIN: 'https://$host.invalid' }, { MARRA_UNKNOWN_PARENT_ORIGIN: 'https://evil;script-src.invalid' },
  ])('rejects ambiguous or crossed production inputs %j', change => {
    expect(() => unknownReleaseInputs({ ...env, ...change })).toThrow();
  });

  it('binds every target registration, site key and origin, and uses the configured Firebase SDK and model', () => {
    const { target, bindings } = unknownReleaseInputs(env);
    expect(target.firebase.expectedProjectId).toBe(env.VITE_FIREBASE_PROJECT_ID);
    expect(bindings.sdkVersion).toBe('13.4.0');
    expect(bindings.model).toBe('gemini-3.5-flash-lite');
    for (const [key, value] of Object.entries({ VITE_FIREBASE_APP_ID: '1:575737209181:web:different', VITE_FIREBASE_API_KEY: 'different',
      VITE_FIREBASE_AUTH_DOMAIN: 'different.invalid', VITE_APP_CHECK_SITE_KEY: 'different', MARRA_UNKNOWN_APP_ID: '1:575737209181:web:other',
      MARRA_UNKNOWN_API_KEY: 'different', MARRA_UNKNOWN_APP_CHECK_SITE_KEY: 'different', MARRA_UNKNOWN_PARENT_ORIGIN: 'https://other.invalid',
      MARRA_UNKNOWN_COMPANION_ORIGIN: 'https://other.invalid' })) {
      expect(unknownReleaseInputs({ ...env, [key]: value }).bindings.configSha256).not.toBe(bindings.configSha256);
    }
  });

  it('recomputes the 20 of 25 threshold from frozen T1 labels and captured shapes', () => {
    const input = fixture();
    for (const row of input.cases.slice(0, 5)) row.kind = 'unknown';
    expect(() => verifyUnknownB2(input, testBindings)).not.toThrow();
    input.cases[5].kind = 'unknown';
    expect(() => verifyUnknownB2(input, testBindings)).toThrow(/fewer than 20/);
  });

  it.each(['sourceSha256', 'configSha256', 'corpusSha256', 'sdkVersion', 'model', 'requestedMode', 'captureSha256', 'evidenceClass'])('rejects changed or synthetic provenance %s', key => {
    expect(() => verifyUnknownB2({ ...fixture(), [key]: 'synthetic' }, testBindings)).toThrow();
  });

  it.each([
    (r: ReturnType<typeof fixture>) => { r.cases.pop(); },
    (r: ReturnType<typeof fixture>) => { r.cases[1] = r.cases[0]; },
    (r: ReturnType<typeof fixture>) => { r.cases[0].caseId = 'unexpected'; },
    (r: ReturnType<typeof fixture>) => { r.cases[0].kind = 'invalid'; },
    (r: ReturnType<typeof fixture>) => { r.cases[0].shapeSha256 = r.cases[1].shapeSha256; },
    (r: ReturnType<typeof fixture>) => { r.cases[0].inferenceSource = 'on_device'; },
    (r: ReturnType<typeof fixture>) => { r.cases[0].leakedNameTokens = 1; },
    (r: ReturnType<typeof fixture>) => { r.canaries.leakedNameTokens = 1; },
    (r: ReturnType<typeof fixture>) => { r.canaries.leakedNumberTokens = 1; },
    (r: ReturnType<typeof fixture>) => { r.canaries.nameCases = 0; },
    (r: ReturnType<typeof fixture>) => { r.canaries.numberCases = 0; },
    (r: ReturnType<typeof fixture>) => { Object.assign(r.cases[0], { raw: 'private' }); },
    (r: ReturnType<typeof fixture>) => { Object.assign(r, { passed: true }); },
  ])('rejects incomplete, leaking or unrecognized records (%#)', change => {
    const input = fixture();
    change(input);
    expect(() => verifyUnknownB2(input, testBindings)).toThrow();
  });

  it('invalidates a reviewed source digest after model options or consent language changes', () => {
    const repo = fileURLToPath(new URL('../../../', import.meta.url));
    const copy = mkdtempSync(join(tmpdir(), 'marra-b2-source-'));
    try {
      for (const name of ['engine/ts/src', 'web/src', 'web/unknown-companion', 'web/index.html', 'web/service-worker.js', 'web/scripts/sw.mjs',
        'web/package.json', 'web/package-lock.json', 'web/vite.config.ts', 'web/vite.unknown.config.ts', 'web/scripts/unknown-release.ts',
        'web/scripts/unknown-b2-cases.json']) {
        mkdirSync(dirname(join(copy, name)), { recursive: true });
        cpSync(join(repo, name), join(copy, name), { recursive: true });
      }
      const known = unknownSourceDigest(copy);
      const receipt = { ...fixture(), sourceSha256: known };
      for (const name of ['web/src/text-model-options.ts', 'web/src/locales/en.ts', 'web/src/reader/unknown-consent.ts']) {
        const file = join(copy, name);
        const original = readFileSync(file, 'utf8');
        writeFileSync(file, original + '\n// changed for the source binding test\n');
        expect(() => verifyUnknownB2(receipt, { ...testBindings, sourceSha256: unknownSourceDigest(copy) })).toThrow(/binding/);
        writeFileSync(file, original);
        expect(unknownSourceDigest(copy)).toBe(known);
      }
    } finally { rmSync(copy, { recursive: true, force: true }); }
  });
});

describe('value-free wire grammar', () => {
  it('uses the same public slots and money profiles as the reader parser', () => {
    const schema = UNKNOWN_DECISION_SCHEMA.properties;
    expect(schema.moneyProfile.enum).toEqual(Object.keys(MONEY_PROFILES));
    expect(schema.slots.items.enum).toEqual(['none', ...SLOT_IDS.filter(slot => slot !== 'direction')]);
  });

  it('agrees with the canonical engine on valid and malformed boundaries', () => {
    const atoms = ['{WORD}', '{NUM}', '{CAPS}', '', 'value', '{word}', '{NUM }', '\n', '\u00a0', 'é', '\ud800'];
    const shapes = new Set(atoms);
    for (const a of atoms) for (const b of atoms) for (const separator of [' ', '  ', '\t', '\n', '\u00a0', '']) shapes.add(a + separator + b);
    for (const count of [255, 256, 257]) for (const token of ['{NUM}', '{WORD}']) shapes.add(Array(count).fill(token).join(' '));
    for (const shape of shapes) {
      let accepted = false;
      try { accepted = guardInference({ job: 'unknown-shape', consent: true, shape }).calls === 1; }
      catch { /* The engine rejects malformed markers or length limits. */ }
      const read = () => validateUnknownRequest({ version: 'MARRA-UNKNOWN-1', requestId: 'f329753e-082f-4045-a311-61e80290acfe', shape, locale: 'en' });
      if (accepted) expect(read).not.toThrow();
      else expect(read).toThrow();
    }
  });
});
