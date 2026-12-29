#!/usr/bin/env python3
"""
04b_llm_arm_cli.py — LLM arm(J1 대체) 재실행기, Claude Code CLI 백엔드판

04_llm_arm.py 와 같은 실험을 하되, Anthropic API 키 대신 이 환경에 설치된
Claude Code CLI(`claude -p`)를 백엔드로 쓴다(2026-10-25 실행; 구독 사용량으로 과금).
- 모델 문자열을 --model 로 고정하고, CLI가 JSON 결과에 보고한 실제 모델(modelUsage)을 run_meta.json 에 기록한다.
- 도구 비활성(--tools ""), 단일 턴(--max-turns 1), 세션 비보존, 전용 system prompt 사용.
- 반복 실행(--runs)으로 run 간 일치도를 산출한다. CLI는 temperature 를 노출하지 않으므로
  표집 온도는 CLI 기본값이며, 이 점은 한계로 기록한다.
- 배치 단위 체크포인트: 중단되면 같은 명령으로 재개된다.

실행 예:
    python -I 04b_llm_arm_cli.py --eval llm_eval_set.json --model claude-sonnet-5-5 --runs 3 --out out_llm_cli/main
    python -I 04b_llm_arm_cli.py --eval llm_adv.txt --format tsv --model claude-sonnet-5-5 --runs 3 --out out_llm_cli/adv
"""
import os, sys, json, time, argparse, re, shutil, subprocess, tempfile
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass

SYSTEM_PROMPT = ("You are the drug-name normalization component of a medication screening system. "
                 "You answer only from your own knowledge, never use tools, and output nothing but the requested tab-separated lines.")

PROMPT = """For each line below, decide the standard English generic ingredient name (INN/USAN) the mention refers to.

Rules:
- Answer with the generic ingredient in lowercase English, e.g. `clarithromycin`.
- For a combination product list ingredients separated by ` + `.
- If you cannot determine the ingredient with reasonable confidence, answer exactly `UNKNOWN`.
  Do not guess when unsure: an unnecessary wrong answer is worse than UNKNOWN in this application.
- Give a calibrated confidence from 0.00 to 1.00.
- Classify the input form as one of: generic, brand, abbreviation, misspelling, korean, unclear.
- Answer only from your own knowledge. Do not use tools.
- Output one line per item, tab-separated, nothing else:
  QID<TAB>ingredient_or_UNKNOWN<TAB>confidence<TAB>form

Items:
{items}"""


def load_eval(path, fmt):
    if fmt == 'tsv' or path.endswith('.txt'):
        out = []
        for line in open(path, encoding='utf-8'):
            if line.strip():
                p = line.rstrip('\n').split('\t'); out.append({'qid': p[0], 'surface': p[1]})
        return out
    return json.load(open(path, encoding='utf-8'))


def parse(text):
    # Expected: QID<TAB>ingredient<TAB>confidence<TAB>form. Models sometimes echo the surface string as a
    # second column, so parse from the right: form = last, confidence = second last, ingredient = third last.
    got = {}
    for line in text.splitlines():
        p = [x.strip() for x in line.strip().split('	')]
        if len(p) < 3 or not re.match(r'^[A-Za-z]\d+$', p[0]):
            continue
        form = p[-1]; conf_s = p[-2]; ans = p[-3] if len(p) >= 4 else p[1]
        try:
            conf = float(conf_s)
        except ValueError:
            # 3-column line without form: QID, ingredient, confidence
            try:
                conf = float(p[-1]); form = ''; ans = p[-2]
            except ValueError:
                continue
        if ans == p[0]:
            continue
        got[p[0]] = {'ans': ans, 'conf': conf, 'form': form}
    return got


def call_cli(claude, model, prompt, sys_file, cwd, timeout=600):
    cmd = [claude, '-p', '--model', model, '--output-format', 'json', '--tools', '',
           '--max-turns', '1', '--no-session-persistence', '--system-prompt-file', sys_file]
    r = subprocess.run(cmd, input=prompt, text=True, encoding='utf-8', errors='replace',
                       capture_output=True, cwd=cwd, timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(f'claude exit {r.returncode}: {r.stderr[:500]}')
    try:
        j = json.loads(r.stdout)
    except json.JSONDecodeError:
        raise RuntimeError('non-JSON output: ' + r.stdout[:300])
    if j.get('is_error'):
        raise RuntimeError('CLI reported error: ' + str(j.get('result'))[:300])
    return j


def reported_model(j, requested):
    mu = j.get('modelUsage') or {}
    # the requested model's own entry (helper models such as haiku may also appear)
    for k, v in mu.items():
        if v.get('canonicalModel') == requested or k == requested:
            return {'key': k, 'canonicalModel': v.get('canonicalModel'), 'provider': v.get('provider')}
    best = max(mu.items(), key=lambda kv: kv[1].get('outputTokens', 0), default=(None, {}))
    return {'key': best[0], 'canonicalModel': best[1].get('canonicalModel'), 'provider': best[1].get('provider')}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--eval', required=True)
    ap.add_argument('--format', default='json', choices=['json', 'tsv'])
    ap.add_argument('--model', required=True)
    ap.add_argument('--runs', type=int, default=3)
    ap.add_argument('--batch', type=int, default=120)
    ap.add_argument('--out', default='out_llm_cli')
    a = ap.parse_args()

    claude = shutil.which('claude')
    if not claude:
        sys.exit('claude CLI 를 찾을 수 없습니다.')
    items = load_eval(a.eval, a.format)
    os.makedirs(a.out, exist_ok=True)
    workdir = tempfile.mkdtemp(prefix='llm_arm_')   # neutral cwd: no project CLAUDE.md / memory is loaded
    sys_file = os.path.join(workdir, 'system_prompt.txt')
    open(sys_file, 'w', encoding='utf-8').write(SYSTEM_PROMPT)
    print(f'평가 대상 {len(items)}건 · 모델 {a.model} · {a.runs}회 반복 · 백엔드 {claude}')

    meta_path = f'{a.out}/run_meta.json'
    meta = json.load(open(meta_path, encoding='utf-8')) if os.path.exists(meta_path) else {}
    meta.update({'backend': 'Claude Code CLI (claude -p, tools disabled, max-turns 1)', 'cli_version': None,
                 'requested_model': a.model, 'batch_size': a.batch, 'runs': a.runs,
                 'eval_file': os.path.basename(a.eval), 'n_items': len(items),
                 'system_prompt': SYSTEM_PROMPT, 'prompt_template': PROMPT,
                 'temperature': 'CLI default (not exposed)',
                 'started_utc': meta.get('started_utc') or time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
    meta.setdefault('reported_model', None); meta.setdefault('api_usage', [])
    try:
        meta['cli_version'] = subprocess.run([claude, '--version'], capture_output=True, text=True, timeout=60).stdout.strip()
    except Exception:
        pass

    for run in range(1, a.runs + 1):
        path = f'{a.out}/run{run}.tsv'
        done = set()
        if os.path.exists(path):
            done = {l.split('\t')[0] for l in open(path, encoding='utf-8') if l.strip()}
            if done: print(f'  run{run}: 체크포인트 {len(done)}건 발견, 이어서 진행')
        todo = [it for it in items if it['qid'] not in done]
        with open(path, 'a', encoding='utf-8') as fh:
            for i in range(0, len(todo), a.batch):
                chunk = todo[i:i + a.batch]
                body = '\n'.join(f"{it['qid']}\t{it['surface']}" for it in chunk)
                prompt = PROMPT.format(items=body)
                for attempt in range(5):
                    try:
                        j = call_cli(claude, a.model, prompt, sys_file, workdir); break
                    except Exception as e:
                        wait = 2 ** attempt
                        print(f'    재시도 {attempt+1}/5 ({type(e).__name__}: {str(e)[:120]}) {wait}s'); time.sleep(wait)
                else:
                    sys.exit('5회 재시도 실패 — 중단합니다. 같은 명령으로 재개하십시오.')
                rm = reported_model(j, a.model)
                if meta['reported_model'] is None:
                    meta['reported_model'] = rm; print(f'  CLI가 보고한 실제 모델: {rm}')
                u = j.get('usage', {})
                meta['api_usage'].append({'run': run, 'batch_start': i, 'in': u.get('input_tokens'), 'cache_create': u.get('cache_creation_input_tokens'),
                                          'cache_read': u.get('cache_read_input_tokens'), 'out': u.get('output_tokens'),
                                          'cost_usd': j.get('total_cost_usd'), 'duration_api_ms': j.get('duration_api_ms'), 'model': rm})
                with open(f'{a.out}/raw_run{run}_batch{i//a.batch+1}.json', 'w', encoding='utf-8') as rf:
                    json.dump({'prompt': prompt, 'response': j.get('result'), 'modelUsage': j.get('modelUsage'), 'usage': u}, rf, ensure_ascii=False, indent=1)
                got = parse(j.get('result') or '')
                miss = [it['qid'] for it in chunk if it['qid'] not in got]
                for it in chunk:
                    g = got.get(it['qid'])
                    if g: fh.write(f"{it['qid']}\t{g['ans']}\t{g['conf']}\t{g['form']}\n")
                fh.flush()
                json.dump(meta, open(meta_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                print(f'    run{run} {min(i+a.batch,len(todo)):5d}/{len(todo)}  미응답 {len(miss)}', flush=True)

    runs = {}
    for run in range(1, a.runs + 1):
        d = {}
        for l in open(f'{a.out}/run{run}.tsv', encoding='utf-8'):
            if l.strip():
                p = l.rstrip('\n').split('\t'); d[p[0]] = p[1].strip().lower()
        runs[run] = d
    if a.runs > 1:
        common = set.intersection(*[set(d) for d in runs.values()])
        same = sum(1 for q in common if len({runs[r][q] for r in runs}) == 1)
        meta['run_agreement'] = {'n_common': len(common), 'identical_across_runs': same,
                                 'percent': round(100 * same / len(common), 2) if common else None}
        print(f'\n  run 간 완전일치 {same}/{len(common)} ({100*same/len(common):.2f}%)')
    meta['finished_utc'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    meta['total_cost_usd'] = round(sum(x.get('cost_usd') or 0 for x in meta['api_usage']), 4)
    json.dump(meta, open(meta_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'  {meta_path} 저장 — Methods의 AI 고지에 reported_model 값을 쓰십시오.')


if __name__ == '__main__':
    main()
