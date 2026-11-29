import assert from 'node:assert/strict';
import test from 'node:test';
import { doc, serverTimestamp } from 'firebase/firestore';
import { createEnvironment, coverage, loadRules, newFalsePermissions, outcome, productionSource, saveResult, scenarioDatabase, seedDocuments, sha, submitScenario } from './common.mjs';
import { baseSeed, behaviourTag, header, member, oldTime, RS, tagSalt } from './fixtures.mjs';
import { caseCount, generateCases, referenceValue, seed, skeletonOracle, typingOracle } from './differential-data.mjs';

const practiceNames = ['Marra Practice Bank', 'Kite Practice Bank', 'Cedar Practice Bank'];

test('Production whole-join permissions agree with independent per-anchor oracle on 5,000 unique seeded inputs', { timeout: 1800000 }, async () => {
  const source = await productionSource();
  for (const marker of ['/* PAD_CANDIDATE */', '/* PAD_PRACTICE */']) assert.equal(source.split(marker).length, 2, `Missing unique ${marker}`);
  const env = await createEnvironment(source);
  const generated = generateCases();
  const cases = generated.cases;
  assert.equal(cases.length, caseCount);
  assert.equal(new Set(cases.map(({ label, ...input }) => JSON.stringify(input))).size, caseCount);
  const inputHash = sha(cases.map(({ label, ...input }) => JSON.stringify(input)).join('\n'));
  await saveResult('differential-inputs', { seed, inputHash, cases });
  const failures = [];
  const counts = { candidate: { allowed: 0, denied: 0 }, practice: { allowed: 0, denied: 0 } };
  let comparisons = 0;
  const chunks = [];
  try {
    for (let first = 0; first < cases.length; first += 32) {
      const chunk = cases.slice(first, first + 32);
      await env.clearFirestore();
      const chunkSource = `${source}\n// production differential chunk ${first / 32}\n`;
      await loadRules(chunkSource);
      const entries = baseSeed();
      entries['settings/contracts'].verifiedSenderNames = {};
      const scenarios = [];
      for (const [offset, value] of chunk.entries()) {
        const index = first + offset;
        const uid = `differential-${offset}`;
        const db = scenarioDatabase(env, { uid });
        const hydrate = item => {
          if (item === referenceValue) return doc(db, item.firestoreReference);
          if (Array.isArray(item)) return item.map(hydrate);
          if (item && typeof item === 'object') return Object.fromEntries(Object.entries(item).map(([key, child]) => [key, hydrate(child)]));
          return item;
        };
        const key = `app:com.differential.case${String.fromCharCode(97 + Math.floor(offset / 26))}${String.fromCharCode(97 + offset % 26)}`;
        const senderHash = sha('MARRA-SENDER-A' + RS + key);
        entries['settings/contracts'].verifiedSenderNames[key] = hydrate(value.names);
        entries[`senderGroups/${senderHash}/teachers/${member(uid)}`] = { senderKey: key, senderHash, createdAt: oldTime, withdrawn: false };
        const typingDigest=typeof value.typing?.digest === 'string' && /^[0-9A-F]{64}$/.test(value.typing.digest) ? value.typing.digest : sha('invalid-typing-path');
        const target = `senderGroups/${senderHash}/candidates/${value.hash}/typings/${typingDigest}`;
        const expected = skeletonOracle(value, true) && typingOracle(value.typing, Array.isArray(value.anchors) ? value.anchors.length : 0);
        scenarios.push({ mode: 'candidate', index, label: value.label, expected, uid, writes: [
          { path: target, data: { senderHash, canonical: value.canonical, anchors: hydrate(value.anchors), typing: hydrate(value.typing), candidateHash: value.hash, creatorTag: behaviourTag(senderHash, value.hash, uid), status: 'restricted', createdAt: serverTimestamp() } },
          { path: `usage/${member(uid)}`, data: { tagSalt, used: 1, updatedAt: serverTimestamp(), action: 'candidate', target } },
        ] });
        // Prefix a practice name while preserving deliberately corrupt canonical/hash inputs.
        const anchors = Array.isArray(value.anchors) ? value.anchors.map((anchor, position) => position === 0 && typeof anchor === 'string' ? 'Kite Practice Bank ' + anchor : anchor) : value.anchors;
        const canonical = value.canonical.startsWith(header) ? header + 'Kite Practice Bank ' + value.canonical.slice(header.length) : value.canonical;
        const hash = value.hash === sha(value.canonical) ? sha(canonical) : value.hash;
        const practice = { ...value, anchors, canonical, hash, names: practiceNames };
        const session = `DiffSession${String(index).padStart(11, '0')}`;
        assert.equal(session.length, 22);
        const practiceTarget = `practice/${session}/templates/${hash}`;
        entries[`practice/${session}`]={ownerMember:member(uid+'-practice')};
        scenarios.push({ mode: 'practice', index, label: value.label, expected: skeletonOracle(practice, true) && typeof anchors?.[0] === 'string' && practiceNames.some(name => anchors[0].startsWith(name + ' ')), uid: uid + '-practice', writes: [
          { path: practiceTarget, data: { canonical, anchors: hydrate(anchors), practice: true, createdAt: serverTimestamp() } },
          { path: `usage/${member(uid+'-practice')}`, data: { tagSalt, used: 1, updatedAt: serverTimestamp(), action: 'practice', target: practiceTarget } },
        ] });
      }
      await seedDocuments(env, entries);
      const before = await coverage();
      assert.equal(before.errors.length, 0);
      const denied = { candidate: 0, practice: 0 };
      let cursor = 0;
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (cursor < scenarios.length) {
          const scenario = scenarios[cursor++];
          const result = await outcome(() => submitScenario(env, scenario));
          comparisons++;
          counts[scenario.mode][result.allowed ? 'allowed' : 'denied']++;
          if (!result.allowed) denied[scenario.mode]++;
          if (result.allowed !== scenario.expected || !result.allowed && result.code !== 'permission-denied') failures.push({ index: scenario.index, label: scenario.label, mode: scenario.mode, expected: scenario.expected, ...result });
          if (!result.allowed) assert.doesNotMatch(result.message, /1000 expressions|too long|service call error/i, JSON.stringify({ scenario: scenario.label, ...result }));
        }
      }));
      const snapshot = await coverage(`differential-chunk-${String(first / 32).padStart(3, '0')}`);
      assert.equal(sha(snapshot.report.rules.files[0].content), sha(chunkSource));
      assert.equal(snapshot.errors.length, 0, JSON.stringify(snapshot.errors.slice(0, 3)));
      const falseCounts = {};
      for (const [mode, marker] of [['candidate', 'PAD_CANDIDATE'], ['practice', 'PAD_PRACTICE']]) {
        const falseNodes = newFalsePermissions(before.report, snapshot.report, { operations: ['create'], markers: [marker] });
        falseCounts[mode] = falseNodes.reduce((total, node) => {
          const old = before.report.report.find(previous => previous.sourcePosition.currentOffset === node.sourcePosition.currentOffset);
          const count = value => value?.values?.find(entry => entry.value.boolValue === false)?.count ?? 0;
          return total + count(node) - count(old);
        }, 0);
        assert.ok(falseCounts[mode] >= denied[mode], `${mode}: ${denied[mode]} denials require at least that many new false create evaluations, found ${falseCounts[mode]}`);
      }
      chunks.push({ first, cases: chunk.length, denied, falseCounts, errorCauseNodes: 0, sourceHash: sha(chunkSource) });
      assert.equal(failures.length, 0, JSON.stringify(failures.slice(0, 5)));
      if (chunks.length % 16 === 0) console.log('DIFFERENTIAL_PROGRESS', JSON.stringify({ cases: first + chunk.length, comparisons }));
    }
    const summary = { seed, uniqueCases: cases.length, comparisons, inputHash, sourceHash: sha(source), counts, regeneratedDuplicates: generated.duplicates.length, finalRandomState: generated.finalState, mismatches: failures, errorCauseNodes: 0, chunks };
    await saveResult('differential-summary', summary);
    assert.equal(comparisons, caseCount * 2);
    assert.ok(counts.candidate.allowed > 0 && counts.candidate.denied > 0);
    assert.ok(counts.practice.allowed > 0 && counts.practice.denied > 0);
    console.log('DIFFERENTIAL_PASS', JSON.stringify({ cases: cases.length, comparisons, counts, inputHash, errorCauseNodes: 0 }));
  } finally { await loadRules(source); await env.cleanup(); }
});
