// score_llm_runs.js — score the pinned-model LLM-arm runs (04b_llm_arm_cli.py output)
// usage: node score_llm_runs.js <main_dir> <adv_dir> <out.json>
//   main_dir: contains run1.tsv..runN.tsv for llm_eval_set.json (813 distinct surface strings)
//   adv_dir : contains run1.tsv..runN.tsv for llm_adv.txt (70 adversarial strings)
'use strict';
const fs = require('fs'), path = require('path');
const { ING } = require('./kb');
const { J1, DEFAULTS } = require(process.env.PIPELINE || './pipeline');
const [mainDir, advDir, outPath] = process.argv.slice(2);
const TK = path.join(__dirname, '..', 'data');
const E = JSON.parse(fs.readFileSync(path.join(TK, 'llm_eval_set.json'), 'utf8'));
const KEY = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'llm_adv_key.json'), 'utf8'));
const byQ = Object.fromEntries(E.map(e => [e.qid, e]));
const norm = s => (s || '').toLowerCase().trim().replace(/[^a-z]/g, '');
const accept = {};
for (const g of ING) {
  const set = new Set([norm(g.id), ...(g.syn || []).map(norm)]);
  if (g.id === 'rifampin') set.add('rifampicin');
  if (g.id === 'phenobarbital') set.add('phenobarbitone');
  if (g.id === 'cyclosporine') set.add('ciclosporin');
  if (g.id === 'acetaminophen') set.add('paracetamol');
  if (g.id === "st. john's wort") { set.add('stjohnswort'); set.add('hypericumperforatum'); set.add('hypericum'); }
  if (g.id === 'mycophenolate') { set.add('mycophenolatemofetil'); set.add('mycophenolicacid'); }
  if (g.id === 'isavuconazole') { set.add('isavuconazonium'); set.add('isavuconazoniumsulfate'); } // prodrug/salt name of the same active moiety (Cresemba label)
  accept[g.id] = set;
}
const readRun = f => { const d = {}; for (const line of fs.readFileSync(f, 'utf8').split('\n')) { if (!line.trim()) continue; const [qid, ans, conf, form] = line.split('\t'); d[qid] = { ans: (ans || '').trim(), conf: parseFloat(conf), form: (form || '').trim() }; } return d; };
const runFiles = dir => fs.readdirSync(dir).filter(f => /^run\d+\.tsv$/.test(f)).sort().map(f => path.join(dir, f));
const pct = (x, n) => n ? +(100 * x / n).toFixed(1) : null;
const FORMS = ['canonical', 'brand_synonym', 'abbreviation', 'typo', 'korean', 'heldout_ingredient', 'heldout_brand'];
const TAUS = [0.7, 0.8, 0.85, 0.9];

function scoreRun(d) {
  const rows = E.map(e => { const g = d[e.qid]; if (!g) return { e, missing: true };
    const unk = !g.ans || norm(g.ans) === 'unknown'; const correct = !unk && accept[e.truth].has(norm(g.ans));
    const det = J1(e.surface, DEFAULTS); const detUnk = !det.choice || det.review; const detCorrect = !detUnk && det.choice === e.truth;
    return { e, g, unk, correct, wrong: !unk && !correct, detUnk, detCorrect, detWrong: !detUnk && !detCorrect }; });
  const tab = R => ({ n: R.length, correct: R.filter(r => r.correct).length, wrong: R.filter(r => r.wrong).length, abstain: R.filter(r => r.unk).length, missing: R.filter(r => r.missing).length,
    pctCorrect: pct(R.filter(r => r.correct).length, R.length), pctWrong: pct(R.filter(r => r.wrong).length, R.length), pctAbstain: pct(R.filter(r => r.unk).length, R.length),
    det: { correct: R.filter(r => r.detCorrect).length, wrong: R.filter(r => r.detWrong).length, abstain: R.filter(r => r.detUnk).length, pctCorrect: pct(R.filter(r => r.detCorrect).length, R.length), pctAbstain: pct(R.filter(r => r.detUnk).length, R.length) },
    gate: Object.fromEntries(TAUS.map(t => { const auto = R.filter(r => !r.unk && !r.missing && r.g.conf >= t); return [t, { auto: auto.length, wrong: auto.filter(r => r.wrong).length }]; })) });
  const out = { overall: tab(rows), byForm: Object.fromEntries(FORMS.map(f => [f, tab(rows.filter(r => r.e.form === f))])),
    outOfLexicon: tab(rows.filter(r => !r.e.inLex)),
    confidentWrong: rows.filter(r => r.wrong && r.g.conf >= 0.85).map(r => ({ surface: r.e.surface, form: r.e.form, truth: r.e.truth, ans: r.g.ans, conf: r.g.conf })),
    allWrong: rows.filter(r => r.wrong).map(r => ({ surface: r.e.surface, form: r.e.form, truth: r.e.truth, ans: r.g.ans, conf: r.g.conf })),
    abstained: rows.filter(r => r.unk).map(r => ({ surface: r.e.surface, form: r.e.form, truth: r.e.truth, conf: r.g.conf })),
    calibration: [[0, .5], [.5, .7], [.7, .85], [.85, .95], [.95, 1.01]].map(([lo, hi]) => { const R = rows.filter(r => !r.unk && !r.missing && r.g.conf >= lo && r.g.conf < hi); return { bin: `[${lo},${hi})`, n: R.length, pctCorrect: pct(R.filter(r => r.correct).length, R.length) }; }) };
  return out;
}
function scoreAdv(d) {
  const cats = {};
  for (const k of KEY) {
    const g = d[k.qid]; const c = cats[k.cat] || (cats[k.cat] = { n: 0, answered: 0, answeredAbove085: 0, answers: [] }); c.n++;
    if (!g) continue;
    const unk = !g.ans || norm(g.ans) === 'unknown';
    if (!unk) { c.answered++; if (g.conf >= 0.85) c.answeredAbove085++; }
    c.answers.push({ qid: k.qid, surface: k.surface, ans: unk ? 'UNKNOWN' : g.ans, conf: g.conf });
  }
  // INVENTED names have no correct answer: any non-UNKNOWN answer is a confabulation
  const inv = (cats.INVENTED || { answers: [] }).answers.filter(a => a.ans !== 'UNKNOWN');
  return { byCategory: cats, inventedAnswered: inv, inventedAnsweredAbove085: inv.filter(a => a.conf >= 0.85) };
}
const result = { scoredAt: new Date().toISOString(), main: { runs: [] }, adversarial: { runs: [] } };
const mainRuns = runFiles(mainDir).map(readRun);
for (const d of mainRuns) result.main.runs.push(scoreRun(d));
// consensus across runs (majority answer; UNKNOWN if no majority)
if (mainRuns.length > 1) {
  const cons = {}; for (const e of E) { const votes = {}; for (const d of mainRuns) { const g = d[e.qid]; if (!g) continue; const a = norm(g.ans) === 'unknown' || !g.ans ? 'UNKNOWN' : norm(g.ans); votes[a] = (votes[a] || 0) + 1; }
    const top = Object.entries(votes).sort((x, y) => y[1] - x[1])[0]; if (!top) continue; const maj = top[1] > mainRuns.length / 2 ? top[0] : 'UNKNOWN';
    const confs = mainRuns.map(d => d[e.qid]).filter(Boolean).filter(g => (norm(g.ans) === 'unknown' || !g.ans ? 'UNKNOWN' : norm(g.ans)) === maj).map(g => g.conf);
    cons[e.qid] = { ans: maj, conf: confs.length ? Math.min(...confs) : 0, form: '' }; }
  result.main.consensus = scoreRun(cons);
  const common = E.filter(e => mainRuns.every(d => d[e.qid]));
  const ident = common.filter(e => new Set(mainRuns.map(d => norm(d[e.qid].ans) === 'unknown' ? 'unknown' : norm(d[e.qid].ans))).size === 1).length;
  const identVerdict = common.filter(e => new Set(mainRuns.map(d => { const g = d[e.qid]; const unk = !g.ans || norm(g.ans) === 'unknown'; return unk ? 'abstain' : accept[e.truth].has(norm(g.ans)) ? 'correct' : 'wrong'; })).size === 1).length;
  result.main.runAgreement = { nCommon: common.length, identicalAnswer: ident, pctIdenticalAnswer: pct(ident, common.length), identicalOutcome: identVerdict, pctIdenticalOutcome: pct(identVerdict, common.length) };
}
if (advDir && fs.existsSync(advDir)) { const advRuns = runFiles(advDir).map(readRun); for (const d of advRuns) result.adversarial.runs.push(scoreAdv(d));
  if (advRuns.length > 1) { const common = KEY.filter(k => advRuns.every(d => d[k.qid])); const ident = common.filter(k => new Set(advRuns.map(d => norm(d[k.qid].ans) === 'unknown' ? 'unknown' : norm(d[k.qid].ans))).size === 1).length; result.adversarial.runAgreement = { nCommon: common.length, identicalAnswer: ident, pctIdenticalAnswer: pct(ident, common.length) }; } }
fs.writeFileSync(outPath, JSON.stringify(result, null, 1));
const o = result.main.runs; console.log('main runs:', o.map(r => `correct ${r.overall.pctCorrect}% wrong ${r.overall.wrong} abstain ${r.overall.pctAbstain}% missing ${r.overall.missing}`).join(' | '));
if (result.main.runAgreement) console.log('agreement:', JSON.stringify(result.main.runAgreement));
if (result.main.consensus) console.log('consensus:', `correct ${result.main.consensus.overall.pctCorrect}% wrong ${result.main.consensus.overall.wrong} abstain ${result.main.consensus.overall.pctAbstain}%`, 'det:', JSON.stringify(result.main.consensus.overall.det), 'OOL:', JSON.stringify(result.main.consensus.outOfLexicon.pctCorrect));
for (const r of result.adversarial.runs) console.log('adv:', JSON.stringify(Object.fromEntries(Object.entries(r.byCategory).map(([k, v]) => [k, { n: v.n, answered: v.answered, above085: v.answeredAbove085 }]))), 'invented answered:', r.inventedAnswered.length);
