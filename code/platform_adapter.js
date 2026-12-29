// platform_adapter.js — exposes code/platform/ddi-engine.js through the interface of pipeline.js,
// so the unchanged v1.0 generator and evaluator can run on the platform engine (the v1.1 reference).
//   PIPELINE=./platform_adapter ENGINE_CONFIG=<name> OUT_DIR=<dir> node run_benchmark.js
// Arms A / A-max and the lexicon used by the data generator are re-exported from pipeline.js unchanged.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const paper = require('./pipeline');
const { BY_ID } = require('./kb');

// ── load the engine and the register without modifying either file
const ctx = {}; ctx.self = ctx; ctx.window = ctx; vm.createContext(ctx);
for (const f of [path.join(__dirname, 'platform', 'ddi-engine.js'), path.join(__dirname, '..', 'data', 'external', 'ddi-spec.js')]) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
}
const D = ctx.DDI, SPEC = ctx.DDI_SPEC;
// the transliteration bridge is a pure function of (string, minLen): memoise it for speed
const bridgeMemo = new Map(), bridge = ctx.Translit.bridge;
ctx.Translit.bridge = (q, idx, o) => { const k = q + '|' + (o && o.minLen); if (!bridgeMemo.has(k)) bridgeMemo.set(k, bridge(q, idx, o)); return bridgeMemo.get(k); };

// ── configurations. The knowledge base is always the engine's "paper" mode (held-out drugs excluded).
const EXT = { bridge: true, hangulNorm: true, latinSalt: true, tauAcceptHangul: 0.90, classNoPolicy: true, classNoStem: true, routeAware: true, splitLines: true, guardMode: 'member', evidence: 'both' };
const CONFIGS = {
  off:                 { register: false, opts: {} },                                                   // must equal v1.0
  ext_review:          { register: true,  opts: Object.assign({}, EXT, { unassessedPolicy: 'review' }) },
  ext_guarded:         { register: true,  opts: Object.assign({}, EXT, { unassessedPolicy: 'guarded' }) },
  ext_guarded_codeonly: { register: true, opts: Object.assign({}, EXT, { unassessedPolicy: 'guarded', classNoStem: false }) }, // class codes only, no name stems
  ext_cleared:         { register: true,  opts: Object.assign({}, EXT, { unassessedPolicy: 'cleared' }) },
  ext_cleared_noinfer: { register: true,  opts: Object.assign({}, EXT, { unassessedPolicy: 'cleared', classNoPolicy: false }) }
};
const NAME = process.env.ENGINE_CONFIG;
if (!CONFIGS[NAME]) throw new Error('ENGINE_CONFIG must be one of: ' + Object.keys(CONFIGS).join(', '));
const CFG = CONFIGS[NAME];
const KB = D.buildKB(SPEC, { mode: 'paper', useRegister: CFG.register, useProducts: CFG.register });

// ── register ingredient (Korean) → reference ingredient id, from the Korean names in the platform table.
// Used only for scoring, so that a correct register link is not counted as a misnormalization.
const CROSS = new Map();
if (KB.reg) for (const g of SPEC.curated) {
  if (!BY_ID[g.id]) continue;
  for (const name of (g.ko || []).concat(g.koDemo || [])) for (const key of [D.compact(name), D.compact(D.normIng(name))]) {
    const ri = KB.reg.surf[key];
    if (ri === undefined) continue;
    const reg = KB.reg.ing[ri].n;
    if (CROSS.has(reg) && CROSS.get(reg) !== g.id) throw new Error(`crosswalk conflict: ${reg} -> ${CROSS.get(reg)} / ${g.id}`);
    CROSS.set(reg, g.id);
  }
}
const unmapped = new Set();
const toRef = node => { if (BY_ID[node.id]) return node.id; if (CROSS.has(node.id)) return CROSS.get(node.id); unmapped.add(node.id); return node.id; };
process.on('exit', () => { if (unmapped.size) process.stderr.write(`[${NAME}] register nodes without a reference id: ${[...unmapped].join(', ')}\n`); });

const profiles = new Map();   // the engine caches on the profile object, so give it its own copy
const own = p => { if (!profiles.has(p)) profiles.set(p, Object.assign({}, p)); return profiles.get(p); };
const options = optIn => Object.assign({}, D.DEFAULTS, CFG.opts, optIn || {});

function J1(mention, optIn) {
  const r = D.J1(KB, mention, options(optIn));
  return { session: 'J1', raw: mention, query: r.query, method: r.method, choice: r.choice ? toRef(r.choice) : null, confidence: r.confidence,
    candidates: r.candidates.map(c => ({ ing: toRef(c.node), score: c.score })), review: r.review };
}

// mode 'gate' = the engine as is. mode 'forced' (Arm B) = no abstention: take the best candidate, otherwise clear.
function runLayered(text, profile, mode, optIn) {
  const o = options(optIn), prof = own(profile);
  const R = D.analyze(KB, text, prof, o);
  const items = R.items.map(it => {
    let nodes = it.ings, rels = it.rels, action = it.action;
    if (mode === 'forced' && action === 'review') {
      const choice = it.j1.choice ? (it.j1.choices || [it.j1.choice]) : [];
      nodes = choice; rels = choice.map(n => D.J3(n, prof, o));
      const level = rels.reduce((a, r) => D.RANK[r.relation] > D.RANK[a] ? r.relation : a, 'none');
      action = level === 'none' ? 'cleared' : level;
    }
    const nd = nodes[0], rel = rels[0];
    return { line: it.line, mention: it.mention,
      j1: { session: 'J1', raw: it.mention, query: it.j1.query, method: it.j1.method, choice: it.j1.choice ? toRef(it.j1.choice) : null, confidence: it.j1.confidence,
        candidates: it.j1.candidates.map(c => ({ ing: toRef(c.node), score: c.score })), review: it.j1.review },
      j2: nd ? { session: 'J2', ingredient: toRef(nd), cls: nd.cls, mechanisms: (nd.mech || []).map(m => `${m.e} ${m.s} ${m.r}`) } : null,
      j3: rel ? { session: 'J3', relation: rel.relation, ruleIds: rel.ruleIds } : null,
      action, ing: nd ? toRef(nd) : null, all: nodes.map((n, k) => ({ ing: toRef(n), level: rels[k].relation, ruleIds: rels[k].ruleIds })), suppressed: it.suppressed };
  });
  // J4 over the adapted items (same rule as pipeline.js and as the engine)
  const findings = new Map();
  for (const it of items) if (!it.suppressed) for (const a of it.all) if (a.level !== 'none') {
    const f = findings.get(a.ing) || { ing: a.ing, level: a.level, ruleIds: a.ruleIds, mentions: 0 };
    f.mentions++; findings.set(a.ing, f);
  }
  const counts = new Map();
  for (const it of items) for (const a of it.all) counts.set(a.ing, (counts.get(a.ing) || 0) + 1);
  const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  const reviewItems = items.filter(it => it.action === 'review');
  const hasP = [...findings.values()].some(f => f.level === 'prohibited');
  const hasC = [...findings.values()].some(f => f.level === 'caution');
  const verdict = hasP ? 'FAIL' : reviewItems.length ? 'REVIEW' : hasC ? 'CONDITIONAL' : 'PASS';
  if (mode !== 'forced' && verdict !== R.verdict) throw new Error(`adapter verdict ${verdict} differs from engine verdict ${R.verdict}`);
  return { verdict, items, findings: [...findings.values()], reviewItems, duplicates };
}

module.exports = Object.assign({}, paper, { runLayered, J1, CONFIGS, ENGINE_CONFIG: NAME });
