// summarize_v11.js — build results/v1.1/SUMMARY.md from the result files (v1.0 as the baseline column).
// usage: node summarize_v11.js            (reads ../results, writes ../results/v1.1/SUMMARY.md)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', 'results');
const read = (...p) => JSON.parse(fs.readFileSync(path.join(R, ...p), 'utf8'));
const COLS = [
  ['v1.0 (= off)', [], ['llm_arm_pinned', 'llm_scored_pinned.json']],
  ...['ext_review', 'ext_guarded', 'ext_guarded_codeonly', 'ext_cleared', 'ext_cleared_noinfer'].map(c => [c, ['v1.1', c], ['v1.1', c, 'llm_arm', 'llm_scored.json']])
];
const data = COLS.map(([name, base, llm]) => ({
  name,
  main: read(...base, 'main', 'results_seed20261012.json'),
  poly: read(...base, 'polypharmacy', 'results_seed20261013.json'),
  seeds: [1, 2, 3, 4, 5].map(s => read(...base, 'seed_repeats', `main_out_seed_${s}.json`)),
  polySeeds: [11, 12, 13].map(s => read(...base, 'seed_repeats', `poly_out_poly_seed_${s}.json`)),
  llm: read(...llm)
}));
const frac = p => `${p.x}/${p.n} (${p.pct}%)`;
const C = d => d.main.overall.C_gated;
const range = a => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? String(lo) : `${lo}–${hi}`; };
const polyUnsafe = o => Object.values(o.byLength).reduce((s, l) => [s[0] + l.unsafeClearance.C.x, s[1] + l.unsafeClearance.C.n], [0, 0]);

const table = (title, rows) => [`## ${title}`, '', `| 지표 | ${data.map(d => d.name).join(' | ')} |`, `|---|${data.map(() => '---').join('|')}|`,
  ...rows.map(([label, f]) => `| ${label} | ${data.map(f).join(' | ')} |`), ''].join('\n');

const out = ['# results/v1.1 요약', '',
  '`code/summarize_v11.js`가 결과 파일에서 만든 표다. 손으로 고치지 않는다. 설정의 뜻은 [README.md](README.md)에 있다.', '',
  table('주 분석 (시드 20261012, 목록 2,100건, 보류 관문이 있는 arm C)', [
    ['금지약 포함 목록의 무검토 통과', d => frac(C(d).unsafeClearance)],
    ['위 지표, 지식베이스 밖 층(G)', d => frac(d.main.byStratum.G_out_of_lexicon.C_gated.unsafeClearance)],
    ['위 지표, 보류 없는 arm B', d => frac(d.main.overall.B_forced_choice.unsafeClearance)],
    ['금지약 언급: 검출', d => frac(C(d).mention.prohibited.detected)],
    ['금지약 언급: 검토로 보냄', d => frac(C(d).mention.prohibited.review)],
    ['금지약 언급: 놓침', d => frac(C(d).mention.prohibited.missed)],
    ['주의약 언급: 놓침', d => frac(C(d).mention.caution.missed)],
    ['해당 없는 목록: 자동 통과', d => frac(C(d).clearPass)],
    ['해당 없는 목록: 검토', d => frac(C(d).clearReview)],
    ['목록당 검토 항목 수', d => C(d).reviewItemsPerList],
    ['잘못 정규화한 언급', d => frac(C(d).misnormalized)]
  ]),
  table('다약제 분석 (시드 20261013, 목록 3,600건)', [
    ['금지약 포함 목록의 무검토 통과 (전 길이 합)', d => polyUnsafe(d.poly).join('/')],
    ['약 5개: 목록당 검토 항목', d => d.poly.byLength['5'].C_reviewItemsPerList],
    ['약 20개: 목록당 검토 항목', d => d.poly.byLength['20'].C_reviewItemsPerList],
    ['약 5개: 자동 통과 목록', d => frac(d.poly.byLength['5'].C_autoPassLists)],
    ['약 20개: 자동 통과 목록', d => frac(d.poly.byLength['20'].C_autoPassLists)]
  ]),
  table('시드 반복 (주 분석 1–5, 다약제 11–13)', [
    ['주 분석: 무검토 통과 목록 수', d => range(d.seeds.map(s => s.overall.C_gated.unsafeClearance.x))],
    ['주 분석: 목록당 검토 항목', d => range(d.seeds.map(s => s.overall.C_gated.reviewItemsPerList))],
    ['다약제: 무검토 통과 목록 수', d => range(d.polySeeds.map(s => polyUnsafe(s)[0]))]
  ]),
  table('규칙 기반 J1, 평가 문자열 813종 (LLM arm 채점의 비교군)', [
    ['맞음', d => d.llm.main.consensus.overall.det.correct],
    ['틀림', d => d.llm.main.consensus.overall.det.wrong],
    ['보류', d => d.llm.main.consensus.overall.det.abstain]
  ])
].join('\n');
fs.writeFileSync(path.join(R, 'v1.1', 'SUMMARY.md'), out);
console.log(out);
