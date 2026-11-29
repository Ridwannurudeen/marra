import assert from "node:assert/strict";

export function spoken(words: string): string {
  return words.replace(/[,-]/g, "").replace(/\s+/g, " ").trim();
}

export function assertSpokenDistinct(values: readonly number[], spelling: (n: number) => string): void {
  // Store only a hash and input index for each value; hash matches are checked
  // against the complete normalized strings, so hashing cannot hide a collision.
  const hashes = new BigUint64Array(values.length);
  for (let index = 0; index < values.length; index++) {
    const words = spoken(spelling(values[index]));
    let hash = 0x811c9dc5;
    for (let offset = 0; offset < words.length; offset++) hash = Math.imul(hash ^ words.charCodeAt(offset), 0x01000193);
    hashes[index] = BigInt(hash >>> 0) << 32n | BigInt(index);
  }
  hashes.sort();
  for (let first = 0; first < hashes.length;) {
    let end = first + 1;
    while (end < hashes.length && hashes[end] >> 32n === hashes[first] >> 32n) end++;
    if (end - first > 1) {
      const seen = new Map<string, number>();
      for (let index = first; index < end; index++) {
        const n = values[Number(hashes[index] & 0xffffffffn)];
        const words = spoken(spelling(n));
        assert(!seen.has(words), `${n} and ${seen.get(words)} have the same spoken form: ${words}`);
        seen.set(words, n);
      }
    }
    first = end;
  }
}
