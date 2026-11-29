import type { UnknownFirebaseConfig } from '../src/unknown/firebase';
import type { UnknownRelease } from '../src/unknown/release';

export interface UnknownCompanionRelease extends UnknownRelease {
  readonly firebase: UnknownFirebaseConfig;
}

const release: UnknownCompanionRelease | null = import.meta.env.MARRA_UNKNOWN_COMPANION ?? null;
if (release && location.href === release.companionUrl && window.parent !== window && !window.opener && !window.name && !document.referrer) {
  const { acceptUnknownExplanation } = await import('../src/unknown/channel');
  if (location.href === release.companionUrl && document.visibilityState === 'visible') acceptUnknownExplanation(release.parentOrigin, async (request, signal) => {
    // Importing Firebase registers SDK components. Defer even this until the validated port has received start.
    const { createUnknownGenerator } = await import('../src/unknown/firebase');
    signal.throwIfAborted();
    return createUnknownGenerator(release.firebase)(request, signal);
  });
}
