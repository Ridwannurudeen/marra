import { initializeDataFirebase, signInReader } from './data';
import { browserDataOptions } from './data/browser-config';
import { LibraryInventoryError, loadAudioClip, loadLibrarySnapshot, loadPhrasebookClipIds } from './data/library';
import { cachePublicAudio, invalidateStoredKnowledge, loadSetup, markStoredUnchecked, saveSetup, suspendStoredKnowledge } from './storage';
import type { LibraryHealth } from './storage';
import { issueVerifiedLibrary, matchesVerifiedLibrary } from './reader/provenance';
import { validateProductionSelection } from './setup';
import type { ProductionSelection, ProductionSetup } from './setup';

const runtime = initializeDataFirebase({ ...browserDataOptions, appName: 'reader-setup' });

export async function syncProductionSetup(requested: ProductionSelection, options: { fullSync?: boolean } = {}) {
  requested = validateProductionSelection(requested);
  const fullSync = options.fullSync ?? (requested.hashes.length === 0);
  const previous = await loadSetup();
  const prior = previous?.setup.namespace === 'production' ? previous : null;
  const priorSnapshot = prior?.setup.namespace === 'production' ? prior.setup.snapshot : null;
  const cachedHashes = [...new Set([...priorSnapshot?.templates.map(template => template.hash) ?? [],
    ...prior?.health.suspended.map(entry => entry.hash) ?? [], ...prior?.health.quarantined.map(entry => entry.hash) ?? [],
    ...Object.keys(prior?.health.skipCounts ?? {})])];
  let libraryChecked = false;
  try {
    await signInReader(runtime.auth);
    const loaded = await loadLibrarySnapshot(runtime.client, fullSync ? { languages: requested.languages, cachedHashes } :
      { hashes: requested.hashes, languages: requested.languages });
    libraryChecked = true;
    const cached = new Set(priorSnapshot?.templates.map(template => template.hash));
    const suspended = new Set(prior?.health.suspended.map(entry => entry.hash));
    const checked = new Set(loaded.checks.filter(check => check.status === 'checked').map(check => check.hash));
    const invalid = loaded.checks.filter(check => check.status === 'invalid').filter(check => loaded.source === 'firestore-rules' ||
      loaded.source === 'emulator-shape-only' && (check.reason === 'retired' || check.reason === 'missing-template'));
    const candidates = invalid.filter(check => cached.has(check.hash) && !suspended.has(check.hash) && check.reason !== 'retired' && check.reason !== 'missing-template');
    const newlySuspended = new Set(candidates.length > Math.max(2, cached.size * 0.25) ? candidates.map(check => check.hash) : []);
    const quarantined = invalid.filter(check => !newlySuspended.has(check.hash));
    const replaced = new Set([...checked, ...quarantined.map(check => check.hash)]);
    const evaluated = new Set([...checked, ...invalid.map(check => check.hash)]);
    const skipped = loaded.checks.filter(check => check.status === 'unchecked' || check.status === 'invalid' && !evaluated.has(check.hash)).map(check => check.hash);
    const skipCounts = fullSync ? Object.fromEntries(skipped.map(hash => [hash, Math.min(3, (prior?.health.skipCounts?.[hash] ?? 0) + 1)])) :
      Object.fromEntries(Object.entries(prior?.health.skipCounts ?? {}).filter(([hash]) => !evaluated.has(hash)));
    const requestedHashes = new Set(fullSync ? [] : requested.hashes);
    const unchanged = priorSnapshot?.templates.filter(template => !replaced.has(template.hash)) ?? [];
    let templateRoom = 100 - loaded.snapshot.templates.length;
    let bindingRoom = 400 - loaded.snapshot.bindings.length;
    let conflictRoom = 400 - loaded.snapshot.bindingConflicts.length;
    const retained: typeof unchanged = [];
    for (const template of [...unchanged.filter(item => requestedHashes.has(item.hash)), ...unchanged.filter(item => !requestedHashes.has(item.hash))]) {
      const bindings = priorSnapshot!.bindings.filter(binding => binding.hash === template.hash).length;
      const conflicts = priorSnapshot!.bindingConflicts.filter(conflict => conflict.hash === template.hash).length;
      if (!requestedHashes.has(template.hash) && (templateRoom < 1 || bindings > bindingRoom || conflicts > conflictRoom)) continue;
      retained.push(template);
      templateRoom--; bindingRoom -= bindings; conflictRoom -= conflicts;
    }
    const retainedHashes = new Set(retained.map(template => template.hash));
    const skipSuspensions = Object.entries(skipCounts).filter(([hash, count]) => count >= 3 && !suspended.has(hash))
      .map(([hash]) => ({ hash, reason: 'consecutive-skips' }));
    const snapshot = { ...loaded.snapshot, languages: [...new Set([...loaded.snapshot.languages, ...priorSnapshot?.languages ?? []])],
      templates: [...retained, ...loaded.snapshot.templates],
      bindings: [...priorSnapshot?.bindings.filter(binding => retainedHashes.has(binding.hash)) ?? [], ...loaded.snapshot.bindings],
      bindingConflicts: [...priorSnapshot?.bindingConflicts.filter(conflict => retainedHashes.has(conflict.hash)) ?? [], ...loaded.snapshot.bindingConflicts] };
    const health: LibraryHealth = {
      quarantined: [...prior?.health.quarantined.filter(entry => !replaced.has(entry.hash)) ?? [],
        ...quarantined.map(check => ({ hash: check.hash, reason: check.reason }))],
      suspended: [...prior?.health.suspended.filter(entry => !replaced.has(entry.hash) &&
        (retainedHashes.has(entry.hash) || skipCounts[entry.hash] === 3)) ?? [],
        ...candidates.filter(check => newlySuspended.has(check.hash) && retainedHashes.has(check.hash)).map(check => ({ hash: check.hash, reason: check.reason })), ...skipSuspensions],
      unchecked: [...new Set([...prior?.health.unchecked.filter(hash => !evaluated.has(hash)) ?? [],
        ...skipped])],
      ...(Object.keys(skipCounts).length ? { skipCounts } : {}),
    };
    const verified = (retained.length === 0 || matchesVerifiedLibrary(prior?.provenance, priorSnapshot)) &&
      (loaded.snapshot.templates.length === 0 || matchesVerifiedLibrary(loaded.provenance, loaded.snapshot));
    const setup: ProductionSetup = { version: 'MARRA-SETUP-B', namespace: 'production', language: requested.language, snapshot };
    // Persist speech restrictions first, so a later setup/audio failure cannot undo them.
    if (newlySuspended.size) await suspendStoredKnowledge(candidates.map(check => ({ hash: check.hash, reason: check.reason })));
    if (skipSuspensions.length) await suspendStoredKnowledge(skipSuspensions, skipCounts);
    if (quarantined.length) await invalidateStoredKnowledge(quarantined.map(check => check.hash), Object.fromEntries(quarantined.map(check => [check.hash, check.reason])));
    const result = await saveSetup(setup, verified ? issueVerifiedLibrary(snapshot) : undefined, health,
      checked.size || invalid.length ? undefined : prior?.savedAt);
    const audio = await Promise.allSettled(requested.languages.map(async language => {
      const book = await loadPhrasebookClipIds(runtime.client, language);
      const clips = await Promise.allSettled(book.clipIds.map(id => loadAudioClip(runtime.client, language, id)));
      let unavailable = false;
      for (const [index, clip] of clips.entries()) {
        if (clip.status === 'rejected') { unavailable = true; continue; }
        try { await cachePublicAudio(language, book.clipIds[index], clip.value); }
        catch { unavailable = true; }
      }
      return unavailable;
    }));
    return { stored: result, source: loaded.source, audioUnavailable: audio.some(item => item.status === 'rejected' || item.value) };
  } catch (error) {
    if (!libraryChecked) {
      try {
        const confirmed = error instanceof LibraryInventoryError && error.source !== 'unverified-client' ? error.checks : [];
        if (confirmed.length) await invalidateStoredKnowledge(confirmed.map(check => check.hash), Object.fromEntries(confirmed.map(check => [check.hash, check.reason])));
        const unchecked = fullSync ? [...new Set([...requested.hashes, ...cachedHashes])] : requested.hashes;
        await markStoredUnchecked(unchecked.filter(hash => !confirmed.some(check => check.hash === hash)));
      }
      catch (cacheError) {
        if (error instanceof Error) Object.defineProperty(error, 'cause', { value: cacheError, configurable: true });
      }
    }
    throw error;
  }
}
