// run_polypharmacy.js — screening burden as a function of the number of concomitant medications
// Motivation: Korean trial participants arrive with more concomitant medications than in many
// other settings, so the per-patient screening task is larger. This analysis holds the per-drug
// prohibition probability fixed and varies only the list length.
'use strict';
const fs = require('fs');
const path = require('path');
const { ING, BY_ID, PROFILES, truthLevel } = require('./kb');
const { runBaseline, baselineLine, runLayered, DEFAULTS } = require(process.env.PIPELINE || './pipeline');

const SEED = +(process.env.SEED || 20261013);
const LENGTHS = [5, 8, 11, 14, 17, 20];
const N_PER_CELL = 200;
const P_PERP = 0.08; // per-drug probability of being a perpetrator for the profile in question

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry32(SEED);
const rint = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = arr => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const IN_LEX = ING.filter(g => !g.heldOut);
const NEUTRAL_IN = IN_LEX.filter(g => g.neutral);
const NEUTRAL_OOL = ING.filter(g => g.heldOut && g.neutral);
const perps = pid => ING.filter(g => !g.neutral && truthLevel(g.id, pid) !== 'none');

// surface rendering: same repertoire as the main benchmark's mixed stratum
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
const LEX_TERMS = new Set();
for (const g of IN_LEX) { LEX_TERMS.add(g.id); for (const b of g.brand) LEX_TERMS.add(b); for (const s of g.syn) LEX_TERMS.add(s); }
function typo(word) {
  for (let t = 0; t < 50; t++) {
    const i = rint(0, word.length - 1), op = rint(0, 3); let w;
    if (op === 0) w = word.slice(0, i) + pick(ALPHA.split('')) + word.slice(i + 1);
    else if (op === 1) w = word.slice(0, i) + word.slice(i + 1);
    else if (op === 2) w = word.slice(0, i) + pick(ALPHA.split('')) + word.slice(i);
    else { if (i >= word.length - 1) continue; w = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2); }
    if (w !== word && !LEX_TERMS.has(w)) return w;
  }
  return word;
}
function render(g) {
  const single = /^[a-z]+$/.test(g.id);
  const form = g.heldOut ? 'canon' : pick(['canon', 'brand', 'abbr', 'typo', 'ko']);
  if (form === 'brand') { const c = [...g.brand, ...g.syn]; if (c.length) return { surface: pick(c), form: 'brand_synonym' }; }
  if (form === 'abbr' && single && g.id.length >= 8) return { surface: g.id.slice(0, rint(5, g.id.length - 3)), form: 'abbreviation' };
  if (form === 'typo' && single) return { surface: typo(g.id), form: 'typo' };
  if (form === 'ko' && g.ko.length) return { surface: g.ko[0], form: 'korean' };
  return { surface: g.id, form: g.heldOut ? 'heldout_ingredient' : 'canonical' };
}
function styleCase(s) { if (/[가-힣]/.test(s)) return s; const r = rng(); return r < 0.6 ? s.charAt(0).toUpperCase() + s.slice(1) : r < 0.85 ? s : s.toUpperCase(); }
function renderLine(surface, i) {
  const pre = pick(['', '', '', '- ', `${i + 1}. `]);
  const fw = rng() < 0.3 ? ' ' + pick(['tab', 'tablet', 'cap', '정']) : '';
  const dose = pick([5, 10, 20, 25, 40, 50, 100, 200, 250, 500]) + pick(['mg', ' mg']);
  const freq = pick(['QD', 'BID', 'TID', 'qd', 'bid', 'HS', 'PRN', '1일 1회', '1일 2회']);
  return `${pre}${styleCase(surface)}${fw} ${dose} ${freq}`;
}

function makeList(pid, L, k) {
  const P = perps(pid), used = new Set(), mentions = [];
  for (let i = 0; i < L; i++) {
    let g;
    if (rng() < P_PERP) { const c = P.filter(x => !used.has(x.id)); g = c.length ? pick(c) : null; }
    if (!g) { const inLex = rng() > 0.15; const c = (inLex ? NEUTRAL_IN : NEUTRAL_OOL).filter(x => !used.has(x.id)); g = c.length ? pick(c) : pick(NEUTRAL_IN.filter(x => !used.has(x.id)) || NEUTRAL_IN); }
    if (!g) continue;
    used.add(g.id);
    const r = render(g);
    mentions.push({ ing: g.id, surface: r.surface, form: r.form, level: truthLevel(g.id, pid), inLexicon: !g.heldOut });
  }
  const order = shuffle(mentions);
  order.forEach((m, i) => { m.line = renderLine(m.surface, i); });
  const hasProh = order.some(m => m.level === 'prohibited');
  const hasAny = order.some(m => m.level !== 'none');
  return { id: `${pid}-L${L}-${k}`, profile: pid, length: order.length, mentions: order, hasProh, hasAny, text: order.map(m => m.line).join('\n') };
}

function wilson(x, n) { if (!n) return [NaN, NaN]; const z = 1.959964, p = x / n, d = 1 + z * z / n; const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, c - h), Math.min(1, c + h)]; }
const prop = (x, n) => { const [lo, hi] = wilson(x, n); return { x, n, pct: n ? +(100 * x / n).toFixed(1) : null, lo: n ? +(100 * lo).toFixed(1) : null, hi: n ? +(100 * hi).toFixed(1) : null }; };
const mean = a => a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(2) : null;

const out = { meta: { seed: SEED, lengths: LENGTHS, nPerCell: N_PER_CELL, pPerpetratorPerDrug: P_PERP, profiles: Object.keys(PROFILES), thresholds: DEFAULTS, note: 'per-drug prohibition probability held constant; only the number of medications per list varies' }, byLength: {} };

const ALL = [];
for (const L of LENGTHS) for (const pid of Object.keys(PROFILES)) for (let k = 0; k < N_PER_CELL; k++) ALL.push(makeList(pid, L, k));

for (const L of LENGTHS) {
  const R = ALL.filter(x => x.length === L);
  const withProh = R.filter(x => x.hasProh);
  const rows = R.map(x => ({ x, A: runBaseline(x.text, x.profile), C: runLayered(x.text, PROFILES[x.profile], 'gate'), B: runLayered(x.text, PROFILES[x.profile], 'forced') }));
  const wp = rows.filter(r => r.x.hasProh);
  const unsafe = (r, arm) => ['PASS', 'CONDITIONAL'].includes(r[arm].verdict);
  // mention-level misses by the baseline, per list
  const missPerList = rows.map(r => r.x.mentions.filter((m, i) => m.level === 'prohibited' && baselineLine(m.line, r.x.profile) === 'cleared').length);
  out.byLength[L] = {
    lists: R.length,
    medicationsPerList: L,
    listsWithProhibited: prop(withProh.length, R.length),
    listsWithAnyPerpetrator: prop(R.filter(x => x.hasAny).length, R.length),
    unsafeClearance: { A: prop(wp.filter(r => unsafe(r, 'A')).length, wp.length), B: prop(wp.filter(r => unsafe(r, 'B')).length, wp.length), C: prop(wp.filter(r => unsafe(r, 'C')).length, wp.length) },
    baselineMissedProhibitedPerList: mean(missPerList),
    C_reviewItemsPerList: mean(rows.map(r => r.C.reviewItems.length)),
    C_listsWithReviewItem: prop(rows.filter(r => r.C.reviewItems.length > 0).length, rows.length),
    C_humanAttentionItemsPerList: mean(rows.map(r => r.C.reviewItems.length + r.C.findings.length)),
    C_listsNeedingAnyHumanAction: prop(rows.filter(r => r.C.reviewItems.length + r.C.findings.length > 0).length, rows.length),
    C_autoPassLists: prop(rows.filter(r => r.C.verdict === 'PASS').length, rows.length),
  };
}
// per-profile check that the trend is not driven by one profile
out.byLengthByProfile = {};
for (const pid of Object.keys(PROFILES)) {
  out.byLengthByProfile[pid] = {};
  for (const L of LENGTHS) {
    const R = ALL.filter(x => x.length === L && x.profile === pid);
    const rows = R.map(x => ({ x, C: runLayered(x.text, PROFILES[x.profile], 'gate'), A: runBaseline(x.text, x.profile) }));
    const wp = rows.filter(r => r.x.hasProh);
    out.byLengthByProfile[pid][L] = {
      listsWithProhibited: prop(R.filter(x => x.hasProh).length, R.length),
      unsafeA: prop(wp.filter(r => ['PASS', 'CONDITIONAL'].includes(r.A.verdict)).length, wp.length),
      unsafeC: prop(wp.filter(r => ['PASS', 'CONDITIONAL'].includes(r.C.verdict)).length, wp.length),
      reviewItemsPerList: mean(rows.map(r => r.C.reviewItems.length)),
    };
  }
}
const dir = process.env.OUT_DIR || path.join(__dirname, SEED === 20261013 ? 'out_poly' : 'out_poly_seed_' + SEED);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(dir, 'dataset.jsonl'), ALL.map(x => JSON.stringify(x)).join('\n'));
console.log(JSON.stringify(out.byLength, null, 1));
