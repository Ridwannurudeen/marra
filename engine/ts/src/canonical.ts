import { reject } from "./errors.js";
import { assertCharacters, checkLimit, decode, hasNumber, nfc, normalize, utf8 } from "./unicode.js";
import { scan } from "./scanner.js";
import { EngineError } from "./errors.js";

export const US = "\u001F";
export const RS = "\u001E";
export const HEADER = `MARRA-A${US}UNICODE-FIFTEEN-ONE${US}LEXICON-A${RS}`;
export const NEGATIVE_CORPUS = Object.freeze([
  "Kite Bank offers a loan today",
  "Kite Bank advert: save more now",
  "Your account statement is ready",
  "Maintenance tonight; services resume tomorrow",
  "Happy birthday Ada",
  "Kite Bank debit offer to everyone balance your life end",
]);

export function validateAnchors(anchors: readonly string[]): void {
  if (!Array.isArray(anchors) || anchors.length < 2 || anchors.length > 16 || anchors.some(anchor => typeof anchor !== "string")) reject("grammar");
  if (anchors.every(anchor => anchor === "")) reject("grammar");
  let total = 0;
  let longest = 0;
  for (let i = 0; i < anchors.length; i++) {
    const anchor = anchors[i];
    if (!checkLimit("anchor-bytes", anchor).ok) reject("anchor-limit");
    if (anchor === "") {
      if (i !== 0 && i !== anchors.length - 1) reject("grammar");
      continue;
    }
    assertCharacters(anchor);
    if (nfc(anchor) !== anchor || anchor.includes("  ")) reject("grammar");
    const inner = anchor.slice(anchor.startsWith(" ") ? 1 : 0, anchor.endsWith(" ") ? -1 : undefined);
    if (inner === "" || normalize(inner) !== inner) reject("grammar");
    if (i < anchors.length - 1 && !anchor.endsWith(" ")) reject("anchor-edge");
    if (i > 0 && !anchor.startsWith(" ")) reject("anchor-edge");
    if (hasNumber(anchor)) reject("number-literal");
    const count = [...anchor].filter(scalar => scalar !== " ").length;
    total += count;
    longest = Math.max(longest, count);
  }
  if (longest < 8 || total < 12) reject("anchor-minimum");
  if (utf8(HEADER + anchors.join(US)).length > 4096) reject("canonical-limit");
}

export function serialize(anchors: readonly string[]): string {
  validateAnchors(anchors);
  return HEADER + anchors.join(US);
}

export function parseCanonical(input: string | Uint8Array): string[] {
  let text: string;
  if (typeof input === "string") {
    utf8(input);
    text = input;
  } else {
    text = decode(input);
  }
  if (!text.startsWith(HEADER)) reject("grammar");
  const anchors = text.slice(HEADER.length).split(US);
  if (serialize(anchors) !== text) reject("grammar");
  return anchors;
}

export function admit(anchors: readonly string[], corpus: readonly string[] = NEGATIVE_CORPUS): void {
  validateAnchors(anchors);
  if (!Array.isArray(corpus) || !NEGATIVE_CORPUS.every(message => corpus.includes(message))) reject("negative-corpus");
  for (const message of corpus) {
    if (typeof message !== "string" || normalize(message) !== message) reject("negative-corpus");
    let matched = false;
    try {
      scan(anchors, message, undefined, false);
      matched = true;
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
    }
    if (matched) reject("negative-corpus");
  }
}
