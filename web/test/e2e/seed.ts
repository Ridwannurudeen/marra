import { deleteApp } from 'firebase/app';
import { Timestamp, terminate } from 'firebase/firestore';
import { initializeDataFirebase } from '../../src/data';
import { syntheticSnapshot } from '../reader/fixture';
import { google, seedDocuments } from '../emulator/seed';
import readingKinds from '../emulator/reading-kinds.json' with { type: 'json' };

// Synthetic test data, with real protocol steps against the current Rules.
// These attestations are fixtures, never evidence of Nano or production security.
export async function seedScreens() {
  const first = initializeDataFirebase({ persistentCache: false, appName: 'screens-first' });
  const second = initializeDataFirebase({ persistentCache: false, appName: 'screens-second' });
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-marra-web/databases/(default)/documents', { method: 'DELETE' });
  await Promise.all([google(first.auth, 'screens-first'), google(second.auth, 'screens-second')]);
  await seedDocuments({ 'settings/security': { version: 'security-a', writesEnabled: true },
    'settings/contracts': { version: 'contracts-a', canonicalVersion: 'MARRA-A', unicodeVersion: 'UNICODE-FIFTEEN-ONE',
    lexiconVersion: 'LEXICON-A', typingVersion: 'TYPING-A', promptVersion: 'explain-a', phrasebookVersion: 'PHRASEBOOK-A',
    libraryRevision: 'library-a', us: '\u001f', rs: '\u001e', languages: ['en', 'ha', 'sw', 'hi', 'fr'], modelKey: 'fixture-model',
    verifiedSenderNames: { 'app:com.kite.bank': ['Kite Bank'] }, readingKinds },
    'models/fixture-model': { provider: 'google-ai', modelName: 'fixture-model', modelVersion: 'fixture-v-one',
    requestedTemperature: 0, temperatureZeroVerified: true, enabled: true, checkedAt: Timestamp.now(), gateDigest: 'A'.repeat(64) } });
  const snapshot = await syntheticSnapshot();
  const frame = snapshot.templates[0];
  const anchors = ['Kite Bank posted debit ', ' to ', ' balance ', ' end'];
  await first.client.startTemplate({ hash: frame.hash, source: 'listener', onDeviceAudit: true });
  await second.client.commitTemplate({ hash: frame.hash, source: 'listener', anchors, onDeviceAudit: true });
  await first.client.castTypeVote(frame.hash, frame.typing);
  await second.client.castTypeVote(frame.hash, frame.typing);
  const reading = frame.readings[0].payload;
  await first.client.proposeReading(frame.hash, reading, frame.context);
  await second.client.commitBlindReading(frame.hash, reading, frame.context);
  const tag = (await second.client.listProposalTags(frame.hash)).items[0].id;
  await second.client.revealReading(frame.hash, tag, reading, frame.context);
  await first.client.castSenderVote(frame.hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
  await second.client.castSenderVote(frame.hash, 'app:com.kite.bank', snapshot.bindings[0].plan);
  return { hash: frame.hash, first, second, snapshot, cleanup: async () => {
    await Promise.all([first, second].map(async runtime => { await terminate(runtime.db); await deleteApp(runtime.app); }));
  } };
}
