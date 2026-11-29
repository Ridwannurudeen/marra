import type { ReaderSnapshot } from './index';

const provenanceBrand: unique symbol = Symbol('verified-library');
export interface VerifiedLibrary { readonly [provenanceBrand]: true }
const issued = new WeakMap<VerifiedLibrary, string>();

/** Privileged boundary: call only after Rules-backed library reads, or trusted internal cache recovery. */
export function issueVerifiedLibrary(snapshot: ReaderSnapshot): VerifiedLibrary {
  const capability: VerifiedLibrary = Object.freeze({ [provenanceBrand]: true as const });
  issued.set(capability, JSON.stringify(snapshot));
  return capability;
}

export function matchesVerifiedLibrary(capability: unknown, snapshot: unknown): boolean {
  return typeof capability === 'object' && capability !== null &&
    issued.has(capability as VerifiedLibrary) && issued.get(capability as VerifiedLibrary) === JSON.stringify(snapshot);
}
