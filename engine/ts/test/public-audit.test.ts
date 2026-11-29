import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { auditLiterals, buildStructure } from "../src/builder.js";
import { admit } from "../src/canonical.js";
import { prepareTeaching } from "../src/engine.js";
import type { TeachingInput } from "../src/engine.js";
import { PUBLIC_WORDS } from "../src/lexicon.js";
import { enforceCopiedValueVeto } from "../src/privacy.js";

test("every fixed public word remains valid without model labels", () => {
  const tokens = [...PUBLIC_WORDS].map((text, id) => ({ id, text,
    occurrences: [{ sampleIndex: 0, tokenIndex: id, start: id, end: id + 1 }] }));
  assert.deepEqual(auditLiterals(tokens), []);
});

test("verified institution runs require adjacency in every sample", () => {
  const contiguous = [10, 20, 30, 40].map(value => `Vezqari Bank debit ${value} end`);
  assert.deepEqual(buildStructure(contiguous, ["Vezqari Bank"]).anchors, ["Vezqari Bank debit ", " end"]);
  const separated = [10, 20, 30, 40].map(value => `Vezqari ${value} Bank debit 100 end`);
  assert.equal(buildStructure(separated, ["Vezqari Bank"]).anchors.some(anchor => anchor.includes("Vezqari")), false);
  assert.throws(() => buildStructure(["Vezqari Ada Bank debit 10 end", "Vezqari Bank debit 20 end", "Vezqari Bank debit 30 end", "Vezqari Bank debit 40 end"], ["Vezqari Bank"]), { stage: "optional-gap" });
});

test("public audit always blanks holder names, branch towns and unknown words", () => {
  const samples = [10, 20, 30, 40].map(value => `Account debit ${value} holder Neruli branch Taluvin mystery end`);
  const built = buildStructure(samples);
  assert.equal(built.anchors.some(anchor => /Neruli|Taluvin|mystery/.test(anchor)), false);
});

test("public audit keeps folded EN and FR labels including edge punctuation", () => {
  const samples = [10, 20, 30, 40].map(value => `COMPTE: Référence Montant Crédité ${value} Solde disponible fin`);
  const built = buildStructure(samples);
  assert.deepEqual(built.anchors, ["COMPTE: Référence Montant Crédité ", " Solde disponible fin"]);
});

test("unknown-only anchors cannot produce an admitted template", () => {
  const built = buildStructure([10, 20, 30, 40].map(value => `Neruli Taluvin ${value} Qelvorie`));
  assert.throws(() => admit(built.anchors), { stage: "grammar" });
});

test("copied-value veto trims punctuation and refuses a partly retained name", async () => {
  for (const name of ["Ada,", "(Ada)", "«ADA»", "\u{10100}Ada\u{10100}"]) {
    assert.throws(() => enforceCopiedValueVeto([`Public ${name} `, " end"], [{ slot: "holderName", surface: "Ada" }], "NONE"), { stage: "copied-value" });
  }
  assert.throws(() => enforceCopiedValueVeto(["Dear «Neruli Vosken,» Public debit ", " end"],
    [{ slot: "holderName", surface: "NERULI VOSKEN" }], "NONE"), { stage: "copied-value" });
  for (const name of ["$Ada", "Ada's", "Adaline"]) {
    enforceCopiedValueVeto([`Public ${name} `, " end"], [{ slot: "holderName", surface: "Ada" }], "NONE");
  }
  const family = JSON.parse(await readFile(new URL("../../vectors/PUBLIC-AUDIT.json", import.meta.url), "utf8")) as {
    vectors: { cases: { name: string; input: TeachingInput }[] }[];
  };
  const splitName = family.vectors[0].cases.find(c => c.name === "partly-retained-name-Marie-Le-Gall")!;
  await assert.rejects(prepareTeaching(splitName.input), { stage: "copied-value" });
});
