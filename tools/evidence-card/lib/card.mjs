// Evidence-card SVG generation. Pure string building: same input -> byte-identical
// output (no timestamps, no randomness). Uses the Counterfoil brand tokens from
// web/DESIGN.md and the Andika fonts already vendored in web/node_modules,
// embedded as base64 WOFF2 data URIs (never fetched).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const BRAND = {
  slip: "#ffffff",
  paper: "#f1ece0",
  ink: "#121a2f",
  print: "#5c5346",
  rule: "#b9ae9c",
  edge: "#7a6f60",
  in: "#0b6b3a",
  inSoft: "#ddf0e3",
  caution: "#ffc533",
  leaves: "#2447c6",
  leavesSoft: "#e3e9fb",
};

const FONT_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../web/node_modules/@fontsource/andika/files",
);

let _fonts = null;
function fonts() {
  if (_fonts) return _fonts;
  const b64 = (name) => readFileSync(join(FONT_DIR, name)).toString("base64");
  _fonts = {
    regular: b64("andika-latin-400-normal.woff2"),
    bold: b64("andika-latin-700-normal.woff2"),
  };
  return _fonts;
}

export function escapeXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function shaPrefix(sha, n = 12) {
  if (typeof sha !== "string" || sha.length < n) return "";
  return sha.slice(0, n);
}

export function formatDate(runTimeUtc) {
  if (typeof runTimeUtc !== "string") return "\u2014";
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(runTimeUtc);
  return m ? m[1] : "\u2014";
}

export const KIND_LABELS = {
  p1: "P1 \u00b7 HOLDOUT ACCURACY",
  "teaching-gate": "TEACHING GATE",
  "reading-gate": "READING GATE",
  "p1-replay": "P1 REPLAY",
  b2: "B2 \u00b7 CLOUD CLASSIFICATION",
  "release-audit": "RELEASE AUDIT",
};

const KIND_TITLES = {
  p1: "Per-language extraction accuracy",
  "teaching-gate": "Teaching privacy gate",
  "reading-gate": "Reading determinism gate",
  "p1-replay": "P1 result replay",
  b2: "Unknown-alert cloud classification",
  "release-audit": "Release artifact audit",
};

const VERDICTS = {
  pass: { text: "PASS", fill: BRAND.in, textFill: BRAND.slip },
  fail: { text: "FAIL", fill: BRAND.caution, textFill: BRAND.ink },
  blocked: { text: "BLOCKED", fill: BRAND.print, textFill: BRAND.slip },
  pending: { text: "PENDING", fill: "none", textFill: BRAND.print, stroke: BRAND.rule },
};

function verdictFor(entry) {
  if (entry.headline && entry.headline.pending === true) return "pending";
  if (entry.outcome === "pass") return "pass";
  if (entry.outcome === "fail") return "fail";
  return "blocked";
}

function count(v) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function pct(l) {
  if (!l || !l.total) return null;
  return (l.correct / l.total) * 100;
}

function fmtPct(l) {
  const p = pct(l);
  return p == null ? "\u2014" : `${p.toFixed(1)}%`;
}

// Per-kind headline value (big number/word) + supporting lines.
function headline(entry) {
  const h = entry.headline || {};
  switch (entry.kind) {
    case "p1": {
      const en = (h.languages && h.languages.en) || null;
      const fr = (h.languages && h.languages.fr) || null;
      const line = (l) => (l && l.total ? `${l.correct}/${l.total}` : "\u2014");
      return {
        primary: `EN ${line(en)} \u00b7 FR ${line(fr)}`,
        secondary: [`frozen ${h.passLinePercent != null ? h.passLinePercent : 90}% per-language line`, `EN ${fmtPct(en)} \u00b7 FR ${fmtPct(fr)}`],
      };
    }
    case "teaching-gate": {
      const p = count(h.passedSets), pl = count(h.plannedSets);
      return {
        primary: `${p == null ? "\u2014" : p} / ${pl == null ? "\u2014" : pl}`,
        secondary: ["passed / planned sets", "prepared-value privacy"],
      };
    }
    case "reading-gate": {
      const c = count(h.cases), s = count(h.sessions);
      const d = h.digestsIdentical === true ? "yes" : h.digestsIdentical === false ? "no" : "\u2014";
      const pc = count(h.probesCompleted), pp = count(h.probesPlanned);
      return {
        primary: `${c == null ? "\u2014" : c} \u00d7 ${s == null ? "\u2014" : s}`,
        secondary: [`cases \u00d7 sessions \u00b7 digests identical: ${d}`, `probes ${pc == null ? "\u2014" : pc} / ${pp == null ? "\u2014" : pp}`],
      };
    }
    case "p1-replay": {
      const m = h.allCasesMatched === true ? "YES" : h.allCasesMatched === false ? "NO" : "\u2014";
      return { primary: m, secondary: ["all cases matched", "replay vs 25 Nov receipt"] };
    }
    case "b2": {
      if (h.pending) {
        return { primary: "PENDING", secondary: ["receipt not yet produced", "correct / IN_CLOUD / leaks"] };
      }
      const c = count(h.correct);
      return {
        primary: `${c == null ? "\u2014" : c} / ${h.total}`,
        secondary: [`correct \u00b7 IN_CLOUD ${count(h.inCloud) == null ? "\u2014" : h.inCloud} \u00b7 leaks ${count(h.leaks) == null ? "\u2014" : h.leaks}`, "cloud classification"],
      };
    }
    case "release-audit": {
      const p = count(h.checksPassed), t = count(h.checksTotal);
      return {
        primary: `${p == null ? "\u2014" : p} / ${t == null ? "\u2014" : t}`,
        secondary: ["checks passed / total", "release artifact audit"],
      };
    }
    default:
      return { primary: "\u2014", secondary: [] };
  }
}

// ---------------------------------------------------------------------------
// Low-level SVG helpers
// ---------------------------------------------------------------------------
function fontFace() {
  const f = fonts();
  return [
    "@font-face{font-family:'Andika';font-weight:400;src:url(data:font/woff2;base64," +
      f.regular + ") format('woff2')}",
    "@font-face{font-family:'Andika';font-weight:700;src:url(data:font/woff2;base64," +
      f.bold + ") format('woff2')}",
  ].join("");
}

function svgDoc(width, height, body) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n` +
    `<defs><style>${fontFace()}</style></defs>\n` +
    `<rect width="${width}" height="${height}" fill="${BRAND.paper}"/>\n` +
    body +
    `</svg>\n`
  );
}

function text(x, y, content, size, weight, fill, anchor = "start") {
  return (
    `<text x="${x}" y="${y}" font-family="Andika" font-size="${size}" font-weight="${weight}" ` +
    `fill="${fill}" text-anchor="${anchor}">${escapeXml(content)}</text>`
  );
}

function mono(x, y, content, size, fill, anchor = "start") {
  return (
    `<text x="${x}" y="${y}" font-family="ui-monospace, monospace" font-size="${size}" font-weight="700" ` +
    `fill="${fill}" text-anchor="${anchor}">${escapeXml(content)}</text>`
  );
}

function stamp(x, y, width, height, verdict) {
  const v = VERDICTS[verdict];
  const rect =
    v.fill === "none"
      ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="none" stroke="${v.stroke}" stroke-width="3"/>`
      : `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${v.fill}"/>`;
  const size = Math.max(22, Math.round(height * 0.5));
  return rect + text(x + width / 2, y + height / 2 + size * 0.36, v.text, size, 700, v.textFill, "middle");
}

// One labelled horizontal bar: the label sits ABOVE the bar so it is never
// covered; the frozen pass line is a vertical marker drawn over the track.
function barRow(x, y, width, heightPx, label, value, passLine) {
  const w = (Math.max(0, Math.min(100, value)) / 100) * width;
  const px = x + (passLine / 100) * width;
  return (
    text(x, y - 14, label, 26, 400, BRAND.print) +
    `<rect x="${x}" y="${y}" width="${width}" height="${heightPx}" fill="${BRAND.rule}"/>` +
    `<rect x="${x}" y="${y}" width="${w.toFixed(2)}" height="${heightPx}" fill="${value >= passLine ? BRAND.in : BRAND.leaves}"/>` +
    `<rect x="${(px - 1.5).toFixed(2)}" y="${y - 10}" width="3" height="${heightPx + 20}" fill="${BRAND.ink}"/>`
  );
}

function passLineCaption(x, y, passLine, textSize) {
  return text(x, y, `frozen ${passLine}% per-language line`, textSize, 400, BRAND.print);
}

function footer(width, height, entry) {
  const prefix = shaPrefix(entry.receiptSha256);
  const date = formatDate(entry.runTimeUtc);
  const y = height - 50;
  return (
    `<line x1="70" y1="${y - 26}" x2="${width - 70}" y2="${y - 26}" stroke="${BRAND.rule}" stroke-width="2"/>` +
    mono(70, y, prefix || "\u2014", 26, BRAND.print) +
    text(width - 70, y, date, 26, 400, BRAND.print, "end")
  );
}

// ---------------------------------------------------------------------------
// Per-receipt card
// ---------------------------------------------------------------------------
export function renderCard(entry, orientation) {
  const width = orientation === "portrait" ? 1080 : 1920;
  const height = orientation === "portrait" ? 1920 : 1080;
  const verdict = verdictFor(entry);
  const label = KIND_LABELS[entry.kind] || entry.kind;
  const subtitle = KIND_TITLES[entry.kind] || "";
  const hl = headline(entry);
  const mx = 70;
  const primarySize = orientation === "landscape" ? 120 : 66;

  const header =
    text(mx, 150, label, 30, 700, BRAND.ink) +
    text(mx, 190, subtitle, 20, 400, BRAND.print) +
    (orientation === "landscape"
      ? stamp(width - mx - 340, 96, 340, 96, verdict)
      : stamp(width - mx - 300, 96, 300, 88, verdict));

  let body;
  if (orientation === "landscape") {
    body =
      header +
      text(width - mx, 560, hl.primary, primarySize, 700, BRAND.ink, "end") +
      text(width - mx, 620, hl.secondary[0] || "", 30, 400, BRAND.print, "end") +
      text(width - mx, 668, hl.secondary[1] || "", 30, 400, BRAND.print, "end") +
      kindDetail(entry, "landscape") +
      footer(width, height, entry);
  } else {
    body =
      header +
      text(mx, 560, hl.primary, primarySize, 700, BRAND.ink, "start") +
      text(mx, 630, hl.secondary[0] || "", 32, 400, BRAND.print) +
      text(mx, 680, hl.secondary[1] || "", 32, 400, BRAND.print) +
      kindDetail(entry, "portrait") +
      footer(width, height, entry);
  }
  return svgDoc(width, height, body);
}

function kindDetail(entry, orientation) {
  if (entry.kind !== "p1") return "";
  const h = entry.headline || {};
  const langs = (h.languages && typeof h.languages === "object" && h.languages) || {};
  const passLine = h.passLinePercent != null ? h.passLinePercent : 90;
  const en = langs.en, fr = langs.fr;
  const other = Object.keys(langs)
    .filter((k) => k !== "en" && k !== "fr")
    .map((k) => `${k} ${fmtPct(langs[k])}`)
    .join(" \u00b7 ");

  const x = 70, barW = 1000;
  const enBar = en && en.total ? barRow(x, 800, barW, 44, `EN  ${en.correct}/${en.total}  ${fmtPct(en)}`, pct(en), passLine) : "";
  const frBar = fr && fr.total ? barRow(x, 905, barW, 44, `FR  ${fr.correct}/${fr.total}  ${fmtPct(fr)}`, pct(fr), passLine) : "";
  const cap = passLineCaption(x, 770, passLine, 22);

  if (orientation === "landscape") {
    const otherText = other ? text(x, 985, `other languages also below: ${other}`, 22, 400, BRAND.print) : "";
    return cap + enBar + frBar + otherText;
  }
  const otherText = other
    ? text(x, 985, `other languages below:`, 22, 700, BRAND.print) + text(x, 1021, other, 22, 400, BRAND.print)
    : "";
  return cap + enBar + frBar + otherText;
}

// ---------------------------------------------------------------------------
// Combined film evidence card: P1, teaching gate, reading gate, B2.
// ---------------------------------------------------------------------------
const COMBINED_SLOTS = ["p1", "teaching-gate", "reading-gate", "b2"];

function slotLabel(kind) {
  return {
    p1: "P1 \u00b7 HOLDOUT",
    "teaching-gate": "TEACHING GATE",
    "reading-gate": "READING GATE",
    b2: "B2 \u00b7 CLOUD",
  }[kind] || kind;
}

function byKind(entries, kind) {
  let found = null;
  for (const e of entries) if (e.kind === kind) found = e;
  return found;
}

// Compact primary for the half-width panel (correct/total is too long there).
function panelPrimary(entry) {
  if (entry.kind === "p1") {
    const langs = (entry.headline && entry.headline.languages) || {};
    return `EN ${fmtPct(langs.en)} \u00b7 FR ${fmtPct(langs.fr)}`;
  }
  return headline(entry).primary;
}

function panel(entry, kind, x, y, w, h) {
  const verdict = entry ? verdictFor(entry) : "pending";
  const label = slotLabel(kind);
  const pad = 30;
  const innerX = x + pad, innerW = w - pad * 2;

  let out =
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BRAND.slip}" stroke="${BRAND.rule}" stroke-width="2"/>`;
  out += text(innerX, y + 64, label, 26, 700, BRAND.ink);
  const sw = Math.min(220, innerW * 0.35), sh = 56;
  out += stamp(x + w - pad - sw, y + pad - 2, sw, sh, verdict);

  if (kind === "p1" && entry && !(entry.headline && entry.headline.pending)) {
    const langs = (entry.headline && entry.headline.languages) || {};
    const passLine = entry.headline.passLinePercent != null ? entry.headline.passLinePercent : 90;
    const en = langs.en, fr = langs.fr;
    out += text(innerX, y + 150, panelPrimary(entry), 84, 700, BRAND.ink);
    const barW = innerW - 20;
    let bars = "";
    if (en && en.total) bars += barRow(innerX, y + 220, barW, 28, `EN ${fmtPct(en)}`, pct(en), passLine);
    if (fr && fr.total) bars += barRow(innerX, y + 285, barW, 28, `FR ${fmtPct(fr)}`, pct(fr), passLine);
    out += bars + passLineCaption(innerX, y + h - 52, passLine, 22);
  } else if (entry) {
    const hl = headline(entry);
    out += text(innerX, y + h * 0.48 + 10, panelPrimary(entry), 84, 700, BRAND.ink);
    const sec = (hl.secondary[0] || "") + (hl.secondary[1] ? " \u00b7 " + hl.secondary[1] : "");
    out += text(innerX, y + h * 0.48 + 80, sec, 22, 400, BRAND.print);
  } else {
    out += text(innerX, y + h * 0.5, "\u2014 \u00b7 receipt not configured", 40, 700, BRAND.ink);
  }

  const prefix = entry ? shaPrefix(entry.receiptSha256) : "";
  const date = entry ? formatDate(entry.runTimeUtc) : "\u2014";
  out += mono(innerX, y + h - 24, prefix || "\u2014", 18, BRAND.edge);
  out += text(x + w - pad, y + h - 24, date, 18, 400, BRAND.edge, "end");
  return out;
}

export function renderCombined(entries, orientation) {
  const slots = COMBINED_SLOTS.map((k) => ({ kind: k, entry: byKind(entries, k) }));

  if (orientation === "landscape") {
    const width = 1920, height = 1080;
    const mx = 70, gap = 40;
    const titleY = 120;
    const gridTop = 180, gridBottom = 1000;
    const gridH = gridBottom - gridTop;
    const colW = ((width - mx * 2) - gap) / 2;
    const rowH = (gridH - gap) / 2;

    let body =
      text(mx, titleY, "MARRA \u00b7 evidence", 40, 700, BRAND.ink) +
      text(width - mx, titleY, "Google #BuildHybridAI", 26, 400, BRAND.print, "end");
    body += panel(slots[0].entry, "p1", mx, gridTop, colW, rowH);
    body += panel(slots[1].entry, "teaching-gate", mx + colW + gap, gridTop, colW, rowH);
    body += panel(slots[2].entry, "reading-gate", mx, gridTop + rowH + gap, colW, rowH);
    body += panel(slots[3].entry, "b2", mx + colW + gap, gridTop + rowH + gap, colW, rowH);
    return svgDoc(width, height, body);
  }

  const width = 1080, height = 1920;
  const mx = 70, gap = 36;
  const titleY = 110;
  const gridTop = 170, gridBottom = 1850;
  const cellH = ((gridBottom - gridTop) - gap * 3) / 4;

  let body =
    text(mx, titleY, "MARRA \u00b7 evidence", 38, 700, BRAND.ink) +
    text(mx, titleY + 40, "Google #BuildHybridAI", 24, 400, BRAND.print);

  slots.forEach((s, i) => {
    body += panel(s.entry, s.kind, mx, gridTop + i * (cellH + gap), width - mx * 2, cellH);
  });

  return svgDoc(width, height, body);
}
