// pipeline.js — Arm A (baseline string matching, logic of the initial HTML prototype)
//               Arm B/C (layered J1–J4 reference implementation)
'use strict';
const { OPERATIONAL, applyRules, RANK } = require('./kb');

// ════════════════════════════════════════════════════════════════════════
//  ARM A — baseline: parseDrugs / analyzeInput carried over from the prototype
// ════════════════════════════════════════════════════════════════════════
const CYP_DB = {
  'CYP3A4 strong inhibitor':   { strongI:['ketoconazole','itraconazole','clarithromycin','ritonavir','nelfinavir','voriconazole','posaconazole','telithromycin','indinavir'], modI:['erythromycin','fluconazole','diltiazem','verapamil','aprepitant','atazanavir'], inducer:[] },
  'CYP3A4 strong inducer':     { strongI:[], modI:[], inducer:['rifampin','rifampicin','carbamazepine','phenytoin','phenobarbital','efavirenz','nevirapine'] },
  'CYP3A4 moderate inhibitor': { strongI:['ketoconazole','itraconazole','clarithromycin'], modI:['erythromycin','fluconazole','diltiazem','verapamil'], inducer:['rifampin','carbamazepine','phenytoin'] },
  'CYP2D6 strong inhibitor':   { strongI:['fluoxetine','paroxetine','bupropion','quinidine','cinacalcet'], modI:['duloxetine','terbinafine','mirabegron'], inducer:['rifampin','dexamethasone'] },
  'CYP2C9 inhibitor':          { strongI:['fluconazole','amiodarone','miconazole'], modI:['fluoxetine','fluvastatin'], inducer:['rifampin','carbamazepine'] },
  'CYP1A2 inhibitor':          { strongI:['fluvoxamine','ciprofloxacin','enoxacin'], modI:['mexiletine'], inducer:['omeprazole','rifampin'] },
  'CYP2C19 inhibitor':         { strongI:['fluvoxamine','fluoxetine','ticlopidine'], modI:['omeprazole','lansoprazole','esomeprazole'], inducer:['rifampin','carbamazepine'] },
  'P-gp inhibitor':            { strongI:['amiodarone','clarithromycin','dronedarone','itraconazole','ketoconazole','quinidine','ritonavir','verapamil'], modI:['azithromycin','cyclosporine','diltiazem','erythromycin'], inducer:['rifampin','carbamazepine','phenytoin'] }
};
const ALT_KEYS = ['ketoconazole','itraconazole','clarithromycin','ritonavir','carbamazepine','phenytoin','rifampin','fluoxetine','paroxetine','diltiazem','verapamil','amiodarone','fluconazole','fluvoxamine','ciprofloxacin','erythromycin','omeprazole','efavirenz','bupropion','quinidine'];
const SAFE_DRUGS = ['metformin','lisinopril','losartan','atorvastatin','rosuvastatin','levothyroxine','amlodipine','pantoprazole','aspirin','levetiracetam','lamotrigine','azithromycin','citalopram','sertraline','escitalopram','levofloxacin'];
const DEMO_PROTOCOL_RULES = { t1:[{name:'ritonavir',level:'contraindicated'}], t2:[{name:'rifampin',level:'contraindicated'}], t3:[{name:'carbamazepine',level:'contraindicated'}] };

function parseDrugs(text) {
  const lower = text.toLowerCase().replace(/,/g,' ').replace(/\n/g,' ');
  const allKnown = [...ALT_KEYS, ...SAFE_DRUGS];
  const found = [];
  for (const d of allKnown) { if (lower.includes(d.toLowerCase()) && !found.includes(d)) found.push(d); }
  const words = lower.split(/\s+/);
  for (const w of words) {
    const clean = w.replace(/[^a-z]/g,'');
    if (clean.length > 5 && !found.includes(clean) && !found.some(f=>f.includes(clean))) found.push(clean);
  }
  return [...new Set(found)];
}
function analyzeInput(raw, trial) {
  const drugs = parseDrugs(raw);
  const problems = [], safe = [];
  for (const drug of drugs) {
    let found = false;
    for (const cyp of trial.cyps) {
      const db = CYP_DB[cyp]; if (!db) continue;
      if (db.strongI.some(x => x===drug || drug.includes(x))) { problems.push({ drug, cyp, level:'contraindicated' }); found = true; break; }
      if (db.modI.some(x => x===drug || drug.includes(x)))    { problems.push({ drug, cyp, level:'caution' }); found = true; break; }
      if (db.inducer.some(x => x===drug || drug.includes(x))) { problems.push({ drug, cyp, level:'inducer' }); found = true; break; }
    }
    for (const cd of trial.customDrugs) {
      if (drug.includes(cd.name.toLowerCase()) || cd.name.toLowerCase().includes(drug)) { problems.push({ drug, cyp:'직접설정', level:cd.level }); found = true; break; }
    }
    const demoRules = DEMO_PROTOCOL_RULES[trial.id] || [];
    for (const pr of demoRules) {
      if (drug===pr.name || drug.includes(pr.name)) {
        if (!problems.some(p=>p.drug===drug && p.cyp==='Protocol')) problems.push({ drug, cyp:'Protocol', level:pr.level });
        found = true;
      }
    }
    if (!found) safe.push(drug);
  }
  return { drugs, problems, safe };
}
function baselineVerdict(r) {
  const hard = r.problems.filter(p => p.level==='contraindicated' || p.level==='inducer').length;
  if (!r.problems.length) return 'PASS';
  return hard ? 'FAIL' : 'CONDITIONAL';
}
// Best-effort configuration of each protocol profile with the prototype's own facilities
const BASELINE_CONFIG = {
  P1: { id:'p1', cyps:['CYP3A4 strong inhibitor','CYP3A4 strong inducer'], customDrugs:[] },
  P2: { id:'p2', cyps:['CYP2D6 strong inhibitor'], customDrugs:[] },
  P3: { id:'p3', cyps:[], customDrugs:['dexamethasone','prednisolone','prednisone','methylprednisolone','hydrocortisone','cyclosporine','tacrolimus','mycophenolate'].map(name => ({ name, level:'contraindicated' })) },
};
// Sensitivity analysis: every operational perpetrator entered through the prototype's custom-drug facility with its reference grade
const { PROFILES } = require('./kb');
const BASELINE_CONFIG_MAX = {};
for (const pid of Object.keys(PROFILES)) {
  BASELINE_CONFIG_MAX[pid] = { id: 'max-' + pid, cyps: [], customDrugs: OPERATIONAL.map(g => ({ g, lv: applyRules(g, PROFILES[pid]).level })).filter(x => x.lv !== 'none').map(x => ({ name: x.g.id, level: x.lv === 'prohibited' ? 'contraindicated' : 'caution' })) };
}
function runBaselineMax(text, profileId) { const r = analyzeInput(text, BASELINE_CONFIG_MAX[profileId]); return { verdict: baselineVerdict(r), problems: r.problems }; }
function runBaseline(text, profileId) {
  const r = analyzeInput(text, BASELINE_CONFIG[profileId]);
  return { verdict: baselineVerdict(r), problems: r.problems, safe: r.safe };
}
// drug-level attribution: run the baseline on a single line
function baselineLine(line, profileId) {
  const r = analyzeInput(line, BASELINE_CONFIG[profileId]);
  if (r.problems.some(p => p.level==='contraindicated' || p.level==='inducer')) return 'prohibited';
  if (r.problems.some(p => p.level==='caution')) return 'caution';
  if (r.problems.length) return 'caution';
  return 'cleared';
}

// ════════════════════════════════════════════════════════════════════════
//  ARM B/C — layered JEV decision pipeline (deterministic reference implementation)
// ════════════════════════════════════════════════════════════════════════
const compact = s => s.toLowerCase().replace(/[^a-z가-힣]/g, '');
const FORM_WORDS = new Set(['tab','tabs','tablet','tablets','cap','caps','capsule','capsules','inj','sr','xr','er','po','정','캡슐','주']);

// Lexicon: surface term (compact) → ingredient id
const LEX = [];
for (const g of OPERATIONAL) {
  LEX.push({ term: compact(g.id), ing: g.id, kind: 'ingredient' });
  for (const b of g.brand) LEX.push({ term: compact(b), ing: g.id, kind: 'brand' });
  for (const s of g.syn)   LEX.push({ term: compact(s), ing: g.id, kind: 'synonym' });
  for (const k of g.ko)    LEX.push({ term: compact(k), ing: g.id, kind: 'korean' });
}
const LEX_EXACT = new Map(LEX.map(x => [x.term, x]));
const OP_BY_ID = Object.fromEntries(OPERATIONAL.map(g => [g.id, g]));
const isHangul = s => /[가-힣]/.test(s);

// Damerau–Levenshtein (optimal string alignment)
function dl(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const c = a[i-1] === b[j-1] ? 0 : 1;
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + c);
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
  }
  return d[m][n];
}

// Extract the drug mention of one medication line (tokens before the first dose token)
function extractMention(line) {
  const s = line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim();
  if (!s) return null;
  const toks = s.split(/[\s,]+/).filter(Boolean);
  const out = [];
  for (const t of toks) {
    if (/^\d/.test(t)) break;
    if (FORM_WORDS.has(t.toLowerCase().replace(/[.]/g, ''))) continue;
    out.push(t);
  }
  return out.length ? out.join(' ') : null;
}

// J1 — drug normalization: returns a structured decision record
const DEFAULTS = { tauAccept: 0.85, tauSuggest: 0.60, margin: 0.10, minPrefix: 5 };
const EPS = 1e-9; // tolerance so that boundary values behave as the stated rule (>=) despite floating-point error
function J1(mention, opt) {
  const q = compact(mention);
  const rec = { session:'J1', raw: mention, query: q, method:null, choice:null, confidence:0, candidates:[], review:false };
  if (!q) { rec.method = 'empty'; rec.review = true; return rec; }
  const ex = LEX_EXACT.get(q);
  if (ex) { rec.method = 'exact:' + ex.kind; rec.choice = ex.ing; rec.confidence = 1; return rec; }
  // unique-prefix (abbreviation)
  if (!isHangul(q) && q.length >= opt.minPrefix) {
    const hits = LEX.filter(x => !isHangul(x.term) && x.term.startsWith(q));
    const ings = [...new Set(hits.map(x => x.ing))];
    if (ings.length === 1) {
      const shortest = hits.reduce((a, b) => a.term.length <= b.term.length ? a : b);
      const conf = 0.70 + 0.30 * (q.length / shortest.term.length);
      rec.method = 'prefix'; rec.candidates = [{ ing: ings[0], score: +conf.toFixed(3) }];
      rec.confidence = conf; rec.choice = ings[0];
      if (conf < opt.tauAccept - EPS) rec.review = true;
      return rec;
    }
    if (ings.length > 1) {
      rec.method = 'prefix-ambiguous'; rec.candidates = ings.map(ing => ({ ing, score: null }));
      rec.review = true; return rec;
    }
  }
  // fuzzy
  const best = new Map();
  for (const x of LEX) {
    if (isHangul(x.term) !== isHangul(q)) continue;
    const sim = 1 - dl(q, x.term) / Math.max(q.length, x.term.length);
    if (!best.has(x.ing) || sim > best.get(x.ing)) best.set(x.ing, sim);
  }
  const ranked = [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  rec.method = 'fuzzy';
  rec.candidates = ranked.map(([ing, score]) => ({ ing, score: +score.toFixed(3) }));
  if (ranked.length) {
    const [top, s1] = ranked[0]; const s2 = ranked[1] ? ranked[1][1] : 0;
    rec.confidence = s1;
    if (s1 >= opt.tauSuggest - EPS) rec.choice = top;                    // candidate exists
    if (!(s1 >= opt.tauAccept - EPS && s1 - s2 >= opt.margin - EPS)) rec.review = true;
  } else rec.review = true;
  return rec;
}
// J2 — ontology mapping
function J2(ingId) {
  const g = OP_BY_ID[ingId];
  return { session:'J2', ingredient: ingId, cls: g.cls, mechanisms: g.mech.map(m => `${m.e} ${m.s} ${m.r}`) };
}
// J3 — DDI / protocol relation under the trial context
function J3(ingId, profile) {
  const r = applyRules(OP_BY_ID[ingId], profile);
  return { session:'J3', relation: r.level, ruleIds: r.ruleIds };
}

/**
 * mode 'gate'   (Arm C): low-confidence or unresolved mentions abstain → human review (J4)
 * mode 'forced' (Arm B): no abstention — best candidate ≥ tauSuggest is accepted, otherwise treated as non-interacting
 */
function runLayered(text, profile, mode, optIn) {
  const opt = Object.assign({}, DEFAULTS, optIn || {});
  const items = [];
  for (const line of text.split('\n')) {
    const mention = extractMention(line);
    if (!mention) continue;
    const j1 = J1(mention, opt);
    const item = { line, mention, j1, j2:null, j3:null, action:null, ing:null };
    const accepted = mode === 'gate' ? (j1.choice && !j1.review) : !!j1.choice;
    if (accepted) {
      item.ing = j1.choice; item.j2 = J2(j1.choice); item.j3 = J3(j1.choice, profile);
      item.action = item.j3.relation === 'none' ? 'cleared' : item.j3.relation;
    } else {
      item.action = mode === 'gate' ? 'review' : 'cleared';
    }
    items.push(item);
  }
  // J4 — deterministic protocol gate: one finding per ingredient, severity = max, no order dependence
  const findings = new Map();
  for (const it of items) if (it.ing && it.j3.relation !== 'none') {
    const f = findings.get(it.ing) || { ing: it.ing, level: it.j3.relation, ruleIds: it.j3.ruleIds, mentions: 0 };
    f.mentions++; findings.set(it.ing, f);
  }
  const counts = new Map();
  for (const it of items) if (it.ing) counts.set(it.ing, (counts.get(it.ing) || 0) + 1);
  const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([ing]) => ing);
  const reviewItems = items.filter(it => it.action === 'review');
  const hasP = [...findings.values()].some(f => f.level === 'prohibited');
  const hasC = [...findings.values()].some(f => f.level === 'caution');
  const verdict = hasP ? 'FAIL' : reviewItems.length ? 'REVIEW' : hasC ? 'CONDITIONAL' : 'PASS';
  return { verdict, items, findings: [...findings.values()], reviewItems, duplicates };
}

module.exports = { runBaseline, runBaselineMax, baselineLine, runLayered, analyzeInput, parseDrugs, extractMention, J1, DEFAULTS, compact, LEX, dl, RANK };
