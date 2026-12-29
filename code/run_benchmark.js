// run_benchmark.js — synthetic medication-list generator + 3-arm evaluation
'use strict';
const fs = require('fs');
const path = require('path');
const { ING, BY_ID, PROFILES, truthLevel } = require('./kb');
const { runBaseline, runBaselineMax, baselineLine, runLayered, J1, DEFAULTS, compact, LEX } = require(process.env.PIPELINE || './pipeline');

const SEED = +(process.env.SEED || 20261012);
const N_PER_CELL = 100;
const STRATA = ['A_canonical','B_brand_synonym','C_abbreviation','D_typo','E_korean','F_mixed','G_out_of_lexicon'];

// ── seeded PRNG (mulberry32)
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry32(SEED);
const rint = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = arr => arr[Math.floor(rng() * arr.length)];
function sample(arr, n) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }

const IN_LEX = ING.filter(g => !g.heldOut);
const NEUTRAL_IN = IN_LEX.filter(g => g.neutral);
const NEUTRAL_OOL = ING.filter(g => g.heldOut && g.neutral);
const LEX_TERMS = new Set(LEX.map(x => x.term));
const pool = (profileId, level, heldOut) => ING.filter(g => !g.neutral && !!g.heldOut === heldOut && truthLevel(g.id, profileId) === level);
const distractors = profileId => IN_LEX.filter(g => !g.neutral && truthLevel(g.id, profileId) === 'none');

// ── surface-form rendering
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
function typo(word) {
  for (let tries = 0; tries < 50; tries++) {
    const i = rint(0, word.length - 1); const op = rint(0, 3); let w;
    if (op === 0) w = word.slice(0, i) + pick(ALPHA.split('')) + word.slice(i + 1);          // substitution
    else if (op === 1) w = word.slice(0, i) + word.slice(i + 1);                              // deletion
    else if (op === 2) w = word.slice(0, i) + pick(ALPHA.split('')) + word.slice(i);          // insertion
    else { if (i >= word.length - 1) continue; w = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2); } // transposition
    if (w !== word && !LEX_TERMS.has(w)) return w;
  }
  return word;
}
function render(g, form) {
  const single = /^[a-z]+$/.test(g.id);
  if (form === 'brand') { const c = [...g.brand, ...g.syn]; if (c.length) return { surface: pick(c), form: 'brand_synonym' }; }
  if (form === 'abbr' && single && g.id.length >= 8) return { surface: g.id.slice(0, rint(5, g.id.length - 3)), form: 'abbreviation' };
  if (form === 'typo' && single) return { surface: typo(g.id), form: 'typo' };
  if (form === 'ko' && g.ko.length) return { surface: g.ko[0], form: 'korean' };
  if (form === 'heldBrand' && g.heldBrand.length) return { surface: pick(g.heldBrand), form: 'heldout_brand' };
  return { surface: g.id, form: g.heldOut ? 'heldout_ingredient' : 'canonical' };
}
function styleCase(s) { if (/[가-힣]/.test(s)) return s; const r = rng(); return r < 0.6 ? s.charAt(0).toUpperCase() + s.slice(1) : r < 0.85 ? s : s.toUpperCase(); }
function renderLine(surface, idx) {
  const pre = pick(['', '', '', '- ', `${idx + 1}. `]);
  const formWord = rng() < 0.3 ? ' ' + pick(['tab', 'tablet', 'cap', '정']) : '';
  const dose = pick([5, 10, 20, 25, 40, 50, 100, 200, 250, 500]) + pick(['mg', ' mg']);
  const freq = pick(['QD', 'BID', 'TID', 'qd', 'bid', 'HS', 'PRN', 'once daily', '1일 1회', '1일 2회']);
  const instr = rng() < 0.25 ? ' ' + pick(['after meals', '식후', 'before breakfast', 'for 7 days']) : '';
  return `${pre}${styleCase(surface)}${formWord} ${dose} ${freq}${instr}`;
}
const FORMS_BY_STRATUM = { A_canonical: 'canon', B_brand_synonym: 'brand', C_abbreviation: 'abbr', D_typo: 'typo', E_korean: 'ko' };

function makeList(profileId, stratum, k) {
  const P = PROFILES[profileId];
  const hasCaution = P.rules.some(r => r.level === 'caution');
  const u = rng();
  const cls = hasCaution ? (u < 0.5 ? 'PROHIBITED' : u < 0.7 ? 'CAUTION' : 'CLEAR') : (u < 0.6 ? 'PROHIBITED' : 'CLEAR');
  const nDrugs = rint(5, 12);
  const mentions = []; // {ing, formReq}
  const used = new Set();
  const addPerp = level => {
    if (stratum === 'G_out_of_lexicon') {
      const hi = pool(profileId, level, true).filter(g => !used.has(g.id));
      const hb = pool(profileId, level, false).filter(g => g.heldBrand.length && !used.has(g.id));
      const useIng = hi.length && (!hb.length || rng() < 0.5);
      const g = useIng ? pick(hi) : pick(hb);
      used.add(g.id); mentions.push({ ing: g.id, formReq: useIng ? 'canon' : 'heldBrand' });
    } else {
      const g = pick(pool(profileId, level, false).filter(x => !used.has(x.id)));
      used.add(g.id); mentions.push({ ing: g.id, formReq: null });
    }
  };
  if (cls === 'PROHIBITED') { const n = rng() < 0.7 ? 1 : 2; for (let i = 0; i < n; i++) addPerp('prohibited'); if (hasCaution && rng() < 0.3) addPerp('caution'); }
  if (cls === 'CAUTION') { const n = rng() < 0.7 ? 1 : 2; for (let i = 0; i < n; i++) addPerp('caution'); }
  if (rng() < 0.4) { const g = pick(distractors(profileId).filter(x => !used.has(x.id))); used.add(g.id); mentions.push({ ing: g.id, formReq: null, role: 'distractor' }); }
  if (rng() < 0.3) { const g = pick(NEUTRAL_OOL); used.add(g.id); mentions.push({ ing: g.id, formReq: 'canon', role: 'ool_neutral' }); }
  const fill = sample(NEUTRAL_IN.filter(g => !used.has(g.id)), Math.max(0, nDrugs - mentions.length));
  for (const g of fill) { used.add(g.id); mentions.push({ ing: g.id, formReq: null }); }
  // rendering
  const rendered = mentions.map(m => {
    const g = BY_ID[m.ing];
    let form = m.formReq;
    if (!form) form = stratum === 'F_mixed' ? pick(['canon', 'brand', 'abbr', 'typo', 'ko']) : (FORMS_BY_STRATUM[stratum] || 'canon');
    const r = render(g, form);
    return { ing: m.ing, surface: r.surface, form: r.form, level: truthLevel(m.ing, profileId), inLexicon: !g.heldOut, role: m.role || null, duplicate: false };
  });
  // duplicate injection: same ingredient written a second time in another surface form
  let dupIng = null;
  if (rng() < 0.15) {
    const cands = rendered.filter(m => m.inLexicon && BY_ID[m.ing].brand.length && (m.form === 'canonical' || m.form === 'brand_synonym'));
    if (cands.length) {
      const m = pick(cands); const g = BY_ID[m.ing];
      const r = m.form === 'canonical' ? { surface: pick(g.brand), form: 'brand_synonym' } : { surface: g.id, form: 'canonical' };
      rendered.push({ ing: m.ing, surface: r.surface, form: r.form, level: m.level, inLexicon: true, role: m.role, duplicate: true });
      dupIng = m.ing;
    }
  }
  const order = sample(rendered, rendered.length);
  order.forEach((m, i) => { m.line = renderLine(m.surface, i); });
  return { id: `${profileId}-${stratum[0]}-${String(k + 1).padStart(3, '0')}`, profile: profileId, stratum, truthClass: cls, dupIng, mentions: order, text: order.map(m => m.line).join('\n') };
}

// ── statistics
function wilson(x, n) { if (!n) return [NaN, NaN]; const z = 1.959964, p = x / n, d = 1 + z * z / n; const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, c - h), Math.min(1, c + h)]; }
function lnC(n, k) { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
function mcnemarExact(b, c) { const n = b + c; if (!n) return 1; const k = Math.min(b, c); let p = 0; for (let i = 0; i <= k; i++) p += Math.exp(lnC(n, i) - n * Math.LN2); return Math.min(1, 2 * p); }
const prop = (x, n) => { const [lo, hi] = wilson(x, n); return { x, n, pct: n ? +(100 * x / n).toFixed(1) : null, lo: n ? +(100 * lo).toFixed(1) : null, hi: n ? +(100 * hi).toFixed(1) : null }; };

// ── build dataset
const DATA = [];
for (const pid of Object.keys(PROFILES)) for (const st of STRATA) for (let k = 0; k < N_PER_CELL; k++) DATA.push(makeList(pid, st, k));

// ── run arms
function mentionOutcomeLayered(res, list) {
  // items are produced line by line in the same order as list.mentions
  return list.mentions.map((m, i) => {
    const it = res.items[i];
    return { action: it ? it.action : 'cleared', normalizedTo: it ? it.ing : null, method: it ? it.j1.method : null };
  });
}
function evaluate(optC) {
  const rows = [];
  for (const L of DATA) {
    const A = runBaseline(L.text, L.profile);
    const B = runLayered(L.text, PROFILES[L.profile], 'forced', optC);
    const C = runLayered(L.text, PROFILES[L.profile], 'gate', optC);
    if (B.items.length !== L.mentions.length || C.items.length !== L.mentions.length) throw new Error('mention alignment failed: ' + L.id);
    const mA = L.mentions.map(m => ({ action: baselineLine(m.line, L.profile) }));
    const mB = mentionOutcomeLayered(B, L), mC = mentionOutcomeLayered(C, L);
    rows.push({ L, A, B, C, mA, mB, mC });
  }
  return rows;
}
const rows = evaluate();
const ARMS = { A: 'A_baseline', B: 'B_forced_choice', C: 'C_gated' };

function summarize(rows, filter) {
  const out = {};
  const R = rows.filter(filter || (() => true));
  for (const arm of ['A', 'B', 'C']) {
    const mk = 'm' + arm;
    const o = {};
    const proh = R.filter(r => r.L.truthClass === 'PROHIBITED');
    const caut = R.filter(r => r.L.truthClass === 'CAUTION');
    const clear = R.filter(r => r.L.truthClass === 'CLEAR');
    // list level
    o.lists = { prohibited: proh.length, caution: caut.length, clear: clear.length };
    o.unsafeClearance = prop(proh.filter(r => ['PASS', 'CONDITIONAL'].includes(r[arm].verdict)).length, proh.length);
    o.prohibitedFail = prop(proh.filter(r => r[arm].verdict === 'FAIL').length, proh.length);
    o.prohibitedReview = prop(proh.filter(r => r[arm].verdict === 'REVIEW').length, proh.length);
    o.cautionCorrect = prop(caut.filter(r => r[arm].verdict === 'CONDITIONAL').length, caut.length);
    o.cautionMissed = prop(caut.filter(r => r[arm].verdict === 'PASS').length, caut.length);
    o.cautionOvergraded = prop(caut.filter(r => r[arm].verdict === 'FAIL').length, caut.length);
    o.cautionReview = prop(caut.filter(r => r[arm].verdict === 'REVIEW').length, caut.length);
    o.clearPass = prop(clear.filter(r => r[arm].verdict === 'PASS').length, clear.length);
    o.clearReview = prop(clear.filter(r => r[arm].verdict === 'REVIEW').length, clear.length);
    o.clearFalseAlert = prop(clear.filter(r => ['FAIL', 'CONDITIONAL'].includes(r[arm].verdict)).length, clear.length);
    // mention level
    const M = []; for (const r of R) r.L.mentions.forEach((m, i) => M.push({ m, o: r[mk][i] }));
    const mp = M.filter(x => x.m.level === 'prohibited'), mc = M.filter(x => x.m.level === 'caution'), mn = M.filter(x => x.m.level === 'none');
    o.mention = {
      prohibited: { n: mp.length, detected: prop(mp.filter(x => x.o.action === 'prohibited').length, mp.length), undergraded: prop(mp.filter(x => x.o.action === 'caution').length, mp.length), review: prop(mp.filter(x => x.o.action === 'review').length, mp.length), missed: prop(mp.filter(x => x.o.action === 'cleared').length, mp.length) },
      caution: { n: mc.length, detected: prop(mc.filter(x => x.o.action === 'caution').length, mc.length), overgraded: prop(mc.filter(x => x.o.action === 'prohibited').length, mc.length), review: prop(mc.filter(x => x.o.action === 'review').length, mc.length), missed: prop(mc.filter(x => x.o.action === 'cleared').length, mc.length) },
      neutral: { n: mn.length, cleared: prop(mn.filter(x => x.o.action === 'cleared').length, mn.length), review: prop(mn.filter(x => x.o.action === 'review').length, mn.length), falseAlert: prop(mn.filter(x => ['prohibited', 'caution'].includes(x.o.action)).length, mn.length) },
    };
    if (arm !== 'A') {
      const acc = M.filter(x => x.o.normalizedTo);
      o.misnormalized = prop(acc.filter(x => x.o.normalizedTo !== x.m.ing).length, acc.length);
      o.misnormalizedHarmful = acc.filter(x => x.o.normalizedTo !== x.m.ing && x.m.level !== 'none' && x.o.action === 'cleared').length;
      const dup = R.filter(r => r.L.dupIng);
      o.duplicateDetected = prop(dup.filter(r => r[arm].duplicates.includes(r.L.dupIng)).length, dup.length);
      o.reviewItemsPerList = +(R.reduce((s, r) => s + r[arm].reviewItems.length, 0) / R.length).toFixed(2);
      o.listsWithReviewItem = prop(R.filter(r => r[arm].reviewItems.length > 0).length, R.length);
    }
    out[ARMS[arm]] = o;
  }
  return out;
}

const result = { meta: { seed: SEED, nLists: DATA.length, nPerCell: N_PER_CELL, strata: STRATA, profiles: Object.keys(PROFILES), thresholds: DEFAULTS,
  nMentions: DATA.reduce((s, L) => s + L.mentions.length, 0), drugsPerList: { min: Math.min(...DATA.map(L => L.mentions.length)), max: Math.max(...DATA.map(L => L.mentions.length)), mean: +(DATA.reduce((s, L) => s + L.mentions.length, 0) / DATA.length).toFixed(2) },
  truthClass: ['PROHIBITED', 'CAUTION', 'CLEAR'].map(c => [c, DATA.filter(L => L.truthClass === c).length]),
  kb: { operationalIngredients: IN_LEX.length, lexiconTerms: LEX.length, heldOutPerpetrators: ING.filter(g => g.heldOut && !g.neutral).length, heldOutNeutral: NEUTRAL_OOL.length, heldOutBrands: IN_LEX.reduce((s, g) => s + g.heldBrand.length, 0) } } };
result.overall = summarize(rows);
result.byStratum = Object.fromEntries(STRATA.map(s => [s, summarize(rows, r => r.L.stratum === s)]));
result.byProfile = Object.fromEntries(Object.keys(PROFILES).map(p => [p, summarize(rows, r => r.L.profile === p)]));

// mention-level by actual surface form (perpetrator mentions only: prohibited + caution)
const FORMS = ['canonical', 'brand_synonym', 'abbreviation', 'typo', 'korean', 'heldout_brand', 'heldout_ingredient'];
result.byForm = {};
for (const f of FORMS) {
  const o = {};
  for (const arm of ['A', 'B', 'C']) {
    const M = []; for (const r of rows) r.L.mentions.forEach((m, i) => { if (m.form === f && m.level !== 'none') M.push({ m, o: r['m' + arm][i] }); });
    o[ARMS[arm]] = { n: M.length,
      correctLevel: prop(M.filter(x => x.o.action === x.m.level).length, M.length),
      wrongLevel: prop(M.filter(x => ['prohibited', 'caution'].includes(x.o.action) && x.o.action !== x.m.level).length, M.length),
      review: prop(M.filter(x => x.o.action === 'review').length, M.length),
      missed: prop(M.filter(x => x.o.action === 'cleared').length, M.length) };
  }
  result.byForm[f] = o;
}

// paired comparison on PROHIBITED lists: unsafe clearance A vs C, A vs B, B vs C
const proh = rows.filter(r => r.L.truthClass === 'PROHIBITED');
const unsafe = (r, arm) => ['PASS', 'CONDITIONAL'].includes(r[arm].verdict);
const pair = (x, y) => { const b = proh.filter(r => unsafe(r, x) && !unsafe(r, y)).length, c = proh.filter(r => !unsafe(r, x) && unsafe(r, y)).length; return { onlyFirstUnsafe: b, onlySecondUnsafe: c, pExact: mcnemarExact(b, c) }; };
result.mcnemar = { A_vs_C: pair('A', 'C'), A_vs_B: pair('A', 'B'), B_vs_C: pair('B', 'C') };

// baseline miss taxonomy (prohibited mentions cleared by Arm A)
const tax = { surfaceForm: 0, kbOrConfigGap: 0, total: 0 };
const gapIngs = {};
for (const r of rows) r.L.mentions.forEach((m, i) => {
  if (m.level === 'prohibited' && r.mA[i].action === 'cleared') {
    tax.total++;
    const canon = baselineLine(`${m.ing} 100 mg QD`, r.L.profile);
    if (canon === 'cleared') { tax.kbOrConfigGap++; gapIngs[m.ing] = (gapIngs[m.ing] || 0) + 1; } else tax.surfaceForm++;
  }
});
result.baselineMissTaxonomy = Object.assign(tax, { kbGapIngredients: gapIngs });
// baseline false alerts / overgrading sources
const fa = {}; for (const r of rows) r.L.mentions.forEach((m, i) => { if (m.level === 'none' && r.mA[i].action !== 'cleared') fa[`${r.L.profile}:${m.ing}`] = (fa[`${r.L.profile}:${m.ing}`] || 0) + 1; });
result.baselineFalseAlertSources = fa;
const og = {}; for (const r of rows) r.L.mentions.forEach((m, i) => { if (m.level === 'caution' && r.mA[i].action === 'prohibited') og[`${r.L.profile}:${m.ing}`] = (og[`${r.L.profile}:${m.ing}`] || 0) + 1; });
result.baselineOvergradeSources = og;
const ug = {}; for (const r of rows) r.L.mentions.forEach((m, i) => { if (m.level === 'prohibited' && r.mA[i].action === 'caution') ug[`${r.L.profile}:${m.ing}`] = (ug[`${r.L.profile}:${m.ing}`] || 0) + 1; });
result.baselineUndergradeSources = ug;

// misnormalization detail (Arm B and C)
const misDetail = arm => { const out = []; for (const r of rows) r.L.mentions.forEach((m, i) => { const o = r['m' + arm][i]; if (o.normalizedTo && o.normalizedTo !== m.ing) out.push({ list: r.L.id, surface: m.surface, truth: m.ing, truthLevel: m.level, normalizedTo: o.normalizedTo, action: o.action, form: m.form }); }); return out; };
result.misnormalizations = { B: misDetail('B'), C: misDetail('C') };

// threshold sensitivity (Arm C)
result.sensitivity = [0.75, 0.80, 0.85, 0.90, 0.95].map(tau => {
  const rs = evaluate({ tauAccept: tau }); const s = summarize(rs).C_gated;
  return { tauAccept: tau, unsafeClearance: s.unsafeClearance, prohibitedDetected: s.mention.prohibited.detected, prohibitedReview: s.mention.prohibited.review, clearPass: s.clearPass, clearReview: s.clearReview, misnormalized: s.misnormalized, misnormalizedHarmful: s.misnormalizedHarmful, listsWithReviewItem: s.listsWithReviewItem, reviewItemsPerList: s.reviewItemsPerList };
});

// sensitivity: baseline with maximal configuration (all operational perpetrators entered as custom drugs)
{
  const P = rows.filter(r => r.L.truthClass === 'PROHIBITED');
  const v = P.map(r => runBaselineMax(r.L.text, r.L.profile).verdict);
  const byProfile = {}; for (const pid of Object.keys(PROFILES)) { const idx = P.map((r, i) => r.L.profile === pid ? i : -1).filter(i => i >= 0); byProfile[pid] = prop(idx.filter(i => ['PASS', 'CONDITIONAL'].includes(v[i])).length, idx.length); }
  const byStratum = {}; for (const st of STRATA) { const idx = P.map((r, i) => r.L.stratum === st ? i : -1).filter(i => i >= 0); byStratum[st] = prop(idx.filter(i => ['PASS', 'CONDITIONAL'].includes(v[i])).length, idx.length); }
  const clear = rows.filter(r => r.L.truthClass === 'CLEAR');
  result.baselineMaxConfig = { unsafeClearance: prop(v.filter(x => ['PASS', 'CONDITIONAL'].includes(x)).length, P.length), byProfile, byStratum,
    clearFalseAlert: prop(clear.filter(r => runBaselineMax(r.L.text, r.L.profile).verdict !== 'PASS').length, clear.length) };
}
// spurious duplicate flags (lists without an injected duplicate)
result.spuriousDuplicateLists = { B: rows.filter(r => !r.L.dupIng && r.B.duplicates.length).length, C: rows.filter(r => !r.L.dupIng && r.C.duplicates.length).length, listsWithoutInjectedDuplicate: rows.filter(r => !r.L.dupIng).length };
// out-of-lexicon strings: J1 confidence of each distinct surface string
{
  const seen = new Map();
  for (const L of DATA) for (const m of L.mentions) if (m.form === 'heldout_ingredient' || m.form === 'heldout_brand') if (!seen.has(m.surface)) { const j = J1(m.surface, DEFAULTS); seen.set(m.surface, { surface: m.surface, truth: m.ing, form: m.form, method: j.method, top: j.candidates[0] || null, confidence: +j.confidence.toFixed(3), accepted: !!(j.choice && !j.review) }); }
  const arr = [...seen.values()].sort((a, b) => b.confidence - a.confidence);
  result.outOfLexiconStrings = { n: arr.length, accepted: arr.filter(x => x.accepted).length, maxConfidence: arr[0], top5: arr.slice(0, 5) };
}
// review items by source (Arm C)
{
  const src = {}; let total = 0, oolNeutral = 0;
  for (const r of rows) r.L.mentions.forEach((m, i) => { if (r.mC[i].action === 'review') { total++; src[m.form] = (src[m.form] || 0) + 1; if (m.role === 'ool_neutral') oolNeutral++; } });
  const amb = rows.reduce((s, r) => s + r.C.items.filter(it => it.action === 'review' && it.j1.method === 'prefix-ambiguous').length, 0);
  result.reviewItemSources = { total, byForm: src, injectedOolNeutral: oolNeutral, ambiguousPrefix: amb };
  const clr = rows.filter(r => r.L.truthClass === 'CLEAR' && r.C.verdict === 'REVIEW');
  result.clearReviewCause = { n: clr.length, withOolNeutral: clr.filter(r => r.L.mentions.some((m, i) => m.role === 'ool_neutral' && r.mC[i].action === 'review')).length };
}
// Arm B misses by cause (prohibited mentions cleared)
{
  const c = {}; for (const r of rows) r.L.mentions.forEach((m, i) => { if (m.level === 'prohibited' && r.mB[i].action === 'cleared') c[m.form] = (c[m.form] || 0) + 1; });
  const P = rows.filter(r => r.L.truthClass === 'PROHIBITED' && ['PASS', 'CONDITIONAL'].includes(r.B.verdict));
  const bs = {}; for (const r of P) bs[r.L.stratum] = (bs[r.L.stratum] || 0) + 1;
  result.armBMisses = { prohibitedMentionsClearedByForm: c, unsafeListsByStratum: bs };
  const mis = result.misnormalizations.B; const k = {}; for (const m of mis) { const key = `${m.truth}->${m.normalizedTo}|${m.truthLevel}|${m.action}`; k[key] = (k[key] || 0) + 1; }
  result.armBMisnormPairs = k;
}
// A: FAIL on prohibited lists without any true prohibited hit
{
  const P = rows.filter(r => r.L.truthClass === 'PROHIBITED' && r.A.verdict === 'FAIL');
  result.armAFailWithoutTrueHit = { fail: P.length, withoutTrueHit: P.filter(r => !r.L.mentions.some((m, i) => m.level === 'prohibited' && r.mA[i].action === 'prohibited')).length };
}

// ── demo scenarios of the initial prototype under the layered pipeline (worked example)
const scenario4 = 'Clarithro 500mg\nCarba 200mg\nMetformin 1000mg';
const ex = runLayered(scenario4, PROFILES.P1, 'gate');
result.workedExample = { text: scenario4, profile: 'P1', verdict: ex.verdict, baselineVerdict: runBaseline(scenario4, 'P1').verdict,
  trace: ex.items.map(it => ({ mention: it.mention, J1: { method: it.j1.method, choice: it.j1.choice, confidence: +it.j1.confidence.toFixed(3), review: it.j1.review, candidates: it.j1.candidates }, J2: it.j2, J3: it.j3, J4: it.action })) };

const outDir = process.env.OUT_DIR || path.join(__dirname, SEED === 20261012 ? 'out' : 'out_seed_' + SEED);
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(result, null, 1));
fs.writeFileSync(path.join(outDir, 'dataset.jsonl'), DATA.map(L => JSON.stringify(L)).join('\n'));
console.log(JSON.stringify({ meta: result.meta, overall: result.overall, mcnemar: result.mcnemar, taxonomy: result.baselineMissTaxonomy }, null, 1));
