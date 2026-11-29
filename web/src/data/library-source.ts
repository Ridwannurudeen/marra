// Only the Firebase initializer records transport provenance. QR/snapshot JSON cannot.
const sources = new WeakMap<object, 'emulator-shape-only' | 'firestore-rules'>();
export function recordLibrarySource(client: object, useEmulators: boolean): void {
  sources.set(client, useEmulators ? 'emulator-shape-only' : 'firestore-rules');
}
export function librarySource(client: object): 'emulator-shape-only' | 'firestore-rules' | 'unverified-client' {
  return sources.get(client) ?? 'unverified-client';
}
