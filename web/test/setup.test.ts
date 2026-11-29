import { describe, expect, it } from 'vitest';
import { decodeSetup, encodeSetup, practiceAnchors, validateSetup } from '../src/setup';
import type { PracticeSetup } from '../src/setup';
import { preparePractice, serialize, skeletonHash } from '../../engine/ts/src/index';
import { syntheticSnapshot } from './reader/fixture';

async function practice(): Promise<PracticeSetup> {
  const anchors = practiceAnchors('Marra Practice Bank');
  return { version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en', sessionId: 'abcdefghijklmnopqrstuv',
    anchors, canonical: serialize(anchors), hash: await skeletonHash(anchors) };
}

async function wire(value: unknown): Promise<string> {
  const stream = new Blob([JSON.stringify(value)]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return 'MARRA1-' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

async function unpack(encoded: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(encoded.slice(7).replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text()) as unknown;
}
describe('setup boundary', () => {
  it('decodes the marker transcribed from Android SetupQrTest.decodesWebCompressionStreamFixture', async () => {
    const marker = 'MARRA1-H4sIAAAAAAAACqtWKkstKs7Mz1OyUvJ1DApy1A12DQkN0HVU0lHKS8xNLS5ITE5VslIqKMpPKU0uASnUUcpJzEsvTUwHiWckIvGLlayilVJBKjISlWJBZHEGRNCRQqAUWwsAAjmntqoAAAA';
    expect(await decodeSetup(marker)).toEqual({ version: 'MARRA-SETUP-A', namespace: 'production',
      language: 'ha', languages: ['en', 'ha'], hashes: ['A'.repeat(64)] });
  });
  it('round trips only selected hashes and languages through the production QR', async () => {
    const setup = { version: 'MARRA-SETUP-B' as const, namespace: 'production' as const, language: 'ha' as const, snapshot: await syntheticSnapshot() };
    const encoded = await encodeSetup(setup);
    expect(await decodeSetup('https://reader.example/qr#' + encoded)).toEqual({
      version: 'MARRA-SETUP-A', namespace: setup.namespace, language: setup.language,
      languages: setup.snapshot.languages, hashes: setup.snapshot.templates.map(template => template.hash),
    });
    expect(await unpack(encoded)).toEqual({ version: 'MARRA-SETUP-A', namespace: 'production', language: 'ha',
      languages: setup.snapshot.languages, hashes: setup.snapshot.templates.map(template => template.hash) });
  });
  it('encodes no reading, sender, model, snapshot or provenance payload into production QR bytes', async () => {
    const snapshot = await syntheticSnapshot();
    const encoded = await encodeSetup({ version: 'MARRA-SETUP-B', namespace: 'production', language: 'fr', snapshot });
    const value = await unpack(encoded);
    expect(Object.keys(value as object).sort()).toEqual(['hashes', 'language', 'languages', 'namespace', 'version']);
    const json = JSON.stringify(value);
    for (const forbidden of ['snapshot', 'readings', 'senderKey', 'com.kite.bank', 'fixture-model', 'canonical', 'provenance', 'trusted']) expect(json).not.toContain(forbidden);
  });
  it('rejects an old embedded production snapshot at the untrusted wire boundary', async () => {
    const setup = { version: 'MARRA-SETUP-A', namespace: 'production', language: 'en', snapshot: await syntheticSnapshot() };
    await expect(decodeSetup(await wire(setup))).rejects.toThrow();
  });
  it('keeps full snapshots internal and validates them with the engine before making a selector', async () => {
    const snapshot = await syntheticSnapshot();
    const setup = { version: 'MARRA-SETUP-B' as const, namespace: 'production' as const, language: 'en' as const, snapshot };
    expect(await validateSetup(setup)).toHaveProperty('snapshot.templates');
    snapshot.templates[0].canonical += ' altered';
    await expect(encodeSetup(setup)).rejects.toThrow();
  });
  it.each([
    { languages: ['ha'] }, { languages: ['en', 'en'] }, { languages: ['en', 'ar'] },
    { languages: ['en'], language: 'fr' }, { hashes: ['a'.repeat(64)] }, { hashes: ['A'.repeat(64), 'A'.repeat(64)] },
    { hashes: [123] }, { hashes: Array.from({ length: 101 }, (_, index) => index.toString(16).toUpperCase().padStart(64, '0')) },
    { snapshot: {} }, { trusted: true }, { namespace: 'practice' }, { version: 'MARRA-SETUP-B' }, { version: 'MARRA-SETUP-C' },
  ])('rejects invalid or capability-bearing production selector %#', async change => {
    const value = { version: 'MARRA-SETUP-A', namespace: 'production', language: 'en', languages: ['en'], hashes: ['A'.repeat(64)], ...change };
    await expect(decodeSetup(await wire(value))).rejects.toThrow();
  });
  it('retains the practice namespace', async () => {
    const setup = await practice();
    const selection = { ...setup, version: 'MARRA-SETUP-A' };
    expect(await decodeSetup(await encodeSetup(setup))).toEqual(selection);
    expect(await decodeSetup(await wire(selection))).toEqual(selection);
    await expect(decodeSetup(await wire(setup))).rejects.toThrow();
  });
  it('round trips only the exact engine credit practice shape without adding trust', async () => {
    const credit = await preparePractice('credit');
    const setup: PracticeSetup = { version: 'MARRA-SETUP-B', namespace: 'practice', language: 'en',
      sessionId: 'creditpracticeaaaaaaaa', anchors: credit.anchors, canonical: credit.canonical, hash: credit.hash };
    expect(await decodeSetup(await encodeSetup(setup))).toEqual({ ...setup, version: 'MARRA-SETUP-A' });
    await expect(validateSetup({ ...setup, anchors: [credit.anchors[0].replace('Kite', 'Cedar'), ...credit.anchors.slice(1)] })).rejects.toThrow('shape');
    await expect(validateSetup({ ...setup, typing: credit.typing })).rejects.toThrow('setup');
  });
  it('cannot promote practice to a production snapshot', async () => {
    await expect(validateSetup({ ...await practice(), namespace: 'production' })).rejects.toThrow();
    await expect(decodeSetup(await wire({ ...await practice(), version: 'MARRA-SETUP-A', namespace: 'production' }))).rejects.toThrow();
  });
  it('rejects personal literal text and mismatched hashes', async () => {
    const setup = await practice();
    await expect(validateSetup({ ...setup, anchors: ['Personal Bank debit ', ' to ', ' balance ', ' end'] })).rejects.toThrow();
    await expect(validateSetup({ ...setup, hash: 'A'.repeat(64) })).rejects.toThrow();
  });
  it('rejects unsupported languages, encoded junk and unexpected fields', async () => {
    await expect(validateSetup({ ...await practice(), language: 'ar' })).rejects.toThrow();
    await expect(validateSetup({ ...await practice(), trusted: true })).rejects.toThrow();
    await expect(decodeSetup('MARRA1-__')).rejects.toThrow();
  });
  it('stops a compact gzip payload before unbounded expansion', async () => {
    const stream = new Blob(['A'.repeat(200_000)]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    const encoded = 'MARRA1-' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    await expect(decodeSetup(encoded)).rejects.toThrow('Setup expands beyond limit');
  });
});
