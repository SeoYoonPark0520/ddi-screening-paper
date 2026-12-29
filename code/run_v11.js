// run_v11.js — run every v1.0 analysis on the platform engine, for each configuration in platform_adapter.js.
//   node run_v11.js [config ...]      -> out_v11/<config>/{main,polypharmacy,seed_repeats,llm_arm}/
// Deterministic for a given seed (except the "scoredAt" time stamp in llm_scored.json).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');

const ALL = ['off', 'ext_review', 'ext_guarded', 'ext_guarded_codeonly', 'ext_cleared', 'ext_cleared_noinfer'];
const configs = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const OUT = path.join(__dirname, 'out_v11');
const pinned = path.join(__dirname, '..', 'results', 'llm_arm_pinned');

const jobs = [];
for (const c of configs) {
  const dir = (...p) => path.join(OUT, c, ...p);
  jobs.push({ c, name: 'main', script: 'run_benchmark.js', env: { OUT_DIR: dir('main') } });
  jobs.push({ c, name: 'polypharmacy', script: 'run_polypharmacy.js', env: { OUT_DIR: dir('polypharmacy') } });
  for (const s of [1, 2, 3, 4, 5]) jobs.push({ c, name: 'seed ' + s, script: 'run_benchmark.js', env: { SEED: String(s), OUT_DIR: dir('seed_repeats', 'main_seed_' + s) } });
  for (const s of [11, 12, 13]) jobs.push({ c, name: 'poly seed ' + s, script: 'run_polypharmacy.js', env: { SEED: String(s), OUT_DIR: dir('seed_repeats', 'poly_seed_' + s) } });
  jobs.push({ c, name: 'llm scoring', script: 'score_llm_runs.js', env: {}, args: [path.join(pinned, 'main'), path.join(pinned, 'adv'), dir('llm_arm', 'llm_scored.json')] });
}

function run(job) {
  return new Promise((resolve, reject) => {
    if (job.args) fs.mkdirSync(path.dirname(job.args[2]), { recursive: true });
    const env = Object.assign({}, process.env, { PIPELINE: './platform_adapter', ENGINE_CONFIG: job.c }, job.env);
    const t0 = Date.now();
    const p = spawn(process.execPath, [path.join(__dirname, job.script), ...(job.args || [])], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', d => { err += d; });
    p.on('close', code => {
      if (code !== 0) return reject(new Error(`${job.c} / ${job.name} failed (${code})\n${err}`));
      console.log(`${job.c} / ${job.name}: ${Math.round((Date.now() - t0) / 1000)} s${err ? ' | ' + err.trim() : ''}`);
      resolve();
    });
  });
}

(async () => {
  const workers = Math.max(1, Math.min(6, os.cpus().length - 2));
  let next = 0;
  await Promise.all(Array.from({ length: workers }, async () => { while (next < jobs.length) await run(jobs[next++]); }));
  console.log('done: ' + jobs.length + ' jobs, ' + workers + ' workers');
})().catch(e => { console.error(e.message); process.exit(1); });
