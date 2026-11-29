export interface UnknownRelease {
  readonly parentOrigin: string;
  readonly companionUrl: string;
}

// Replaced by the reader build after the B2 evidence is checked. Vite/Vitest otherwise provide no value.
const release: UnknownRelease | null = import.meta.env.MARRA_UNKNOWN_READER ?? null;

export function getUnknownRelease(): UnknownRelease | null {
  return release && window.top === window && window.location.origin === release.parentOrigin ? Object.freeze(release) : null;
}
