# CLAUDE.md — 작업 규칙

이 파일은 이 저장소에서 작업하는 사람과 Claude Code가 함께 지키는 규칙이다. 규칙을 바꾸려면 이 파일을 고치고 그 이유를 커밋 메시지에 적는다.

## 1. 이 저장소가 무엇인가

- 논문: *An Ontology-Linked Decision Framework with an Abstention Gate for Screening Prohibited Concomitant Medications in Clinical Trials Under Polypharmacy: Design and In-Silico Verification on Synthetic Medication Lists*
- 저자: 박서윤 (단독·교신저자). 소속 aSSIST, 서울아산병원 임상시험센터.
- 상태: 원고 개정 준비 중. 게재된 논문은 아직 없다. 투고처, 투고 번호, 심사 경과는 이 저장소에 적지 않는다.
- 이 저장소에 있는 것: 참조 구현(`code/`), 온톨로지 덤프(`ontology/`), 합성 데이터(`data/`), 논문의 모든 표·그림 뒤에 있는 결과 파일(`results/`), 그림(`figures/`). 시작 묶음은 2026-10-26 제출본 `ddi-jev-screening_v1.0-submission` 그대로다.
- 이 저장소에 **없는** 것: 원고 본문, cover letter, title page, highlights, 보고지침 체크리스트, 심사 응답서. 이것들은 저장소 밖의 비공개 저장 공간에만 둔다.

## 2. 절대 올리지 않는 것

1. 원고와 제출 서류 일체(.docx, .pdf, 원고 .md). 미발표 원고이고, 게재되면 저작권이 학술지 쪽으로 넘어갈 수 있다. `.gitignore`가 문서 확장자를 막아 두었지만, 막혀 있다고 해서 `git add -f`로 넘기지 않는다.
2. 환자·실제 처방·실제 임상시험 자료. 이 저장소의 모든 데이터는 **합성 자료**여야 한다. 새 데이터를 넣을 때는 README의 "All data are synthetic" 문장이 계속 참이어야 한다.
3. 개인 연락처(전화, 이메일, 주소), ORCID 외의 식별 정보, API 키, Claude Code 세션·설정 파일(`.claude/settings.local.json`).
4. 재실행 산출물(`out/`, `out_poly/`, `out_seed_*/`, `out_llm*/`, `__pycache__/`). 재현 결과는 `results/`와 비교만 하고 커밋하지 않는다.

## 3. 결과 파일 불변 규칙

- `results/`, `data/`, `figures/`, `ontology/ontology_dump.json`은 `v1.0-submission` 원고의 수치와 1:1로 대응한다. **수정·덮어쓰기·삭제하지 않는다.**
- 코드를 재실행했으면 산출물을 `code/out*/`에 두고 `results/`의 대응 파일과 바이트 단위로 비교한다(`fc /b` 또는 `git diff --no-index`). 같아야 정상이다. 다르면 코드가 바뀐 것이므로, 원인을 찾아 보고하고 결과 파일은 건드리지 않는다.
- 지식베이스 확장이나 방법 변경으로 수치가 달라지는 작업은 새 디렉터리(`results/v1.1/` 식)와 `CHANGELOG.md` 항목으로 추가한다. 기존 파일은 그대로 둔다. 논문 교정 단계에서 어느 수치가 어느 버전인지 추적할 수 있어야 한다.
- 결과 파일의 대응 관계
  - `results/main/results_seed20261012.json` — 주 분석 2,100건 (unsafe clearance 표, Figure 2)
  - `results/polypharmacy/results_seed20261013.json` — 다약제 3,600건, 약물 5–20개 (검토 부담 표, Figure 3)
  - `results/seed_repeats/` — 시드 반복 (주 분석 SEED=1..5, 다약제 SEED=11..13)
  - `results/llm_arm_pinned/` — LLM arm (claude-sonnet-5-5, 2026-10-25, 813종×3회 + 적대적 70종×3회)
  - 표 번호와의 대응은 해당 원고 최종본을 기준으로 확인한다. 여기에 표 번호를 적어 두지 않는 이유는 국문판과 영문판의 번호가 다르기 때문이다.

- v1.1의 기준 구현은 `code/platform/ddi-engine.js`이고 결과는 `results/v1.1/`이다. `code/pipeline.js`는 v1.0 재현용으로 남긴다. v1.1 재현은 `node run_v11.js`(출력 `code/out_v11/`) 뒤 `node summarize_v11.js`.

## 4. 코드 규칙

- Node.js ≥ 18, **외부 패키지 0개**. `package.json`을 추가하지 않는다. 재현성의 핵심 조건이다.
- Python ≥ 3.10, 표준 라이브러리만. 실행은 항상 `python -I`.
- 시드 고정: 주 분석 20261012, 다약제 20261013. 난수 생성기(`mulberry32`)와 샘플링 순서를 바꾸면 모든 결과가 달라지므로 손대지 않는다.
- `code/kb.js`가 온톨로지의 정본이다. `ontology/ontology_dump.json`은 거기서 덤프한 것이므로 `kb.js`를 바꾸면 덤프도 새 버전으로 다시 만든다(3절 규칙에 따라 기존 덤프는 유지).
- 인코딩 UTF-8, 줄바꿈 LF. 저장소 설정 `core.autocrlf=false`를 유지한다. 한글 주석·브랜드명이 많으므로 편집기 인코딩을 확인한다.
- 그림 파일명은 `FigureN_<설명>.svg/.png`(국문)과 `FigureN_<설명>_EN.svg/.jpg`(영문, 투고용). 투고에는 `_EN`만 쓴다.

## 5. 재현 명령

```bash
cd code
node run_benchmark.js                       # -> out/results.json, out/dataset.jsonl (~30 s)
node run_polypharmacy.js                    # -> out_poly/results.json, out_poly/dataset.jsonl
SEED=1 node run_benchmark.js                # 시드 반복 -> out_seed_1/
# LLM arm (Claude Code CLI 필요, API 키 불필요)
python -I llm_arm_cli.py --eval ../data/llm_eval_set.json --model claude-sonnet-5-5 --runs 3 --out out_llm/main
python -I llm_arm_cli.py --eval ../data/llm_adv.txt --format tsv --model claude-sonnet-5-5 --runs 3 --out out_llm/adv
node score_llm_runs.js out_llm/main out_llm/adv scored.json
```

결정론적 산출물은 `results/`와 바이트 단위로 같아야 한다. LLM arm은 모델 응답이 바뀔 수 있으므로 같지 않아도 되지만, 0.85 관문을 통과한 오답이 0건인지는 확인한다.

## 6. Git 규칙

- 기본 브랜치 `main`. 문서(README, CLAUDE.md, CHANGELOG) 수정은 `main`에 직접 커밋해도 된다. 코드·데이터·결과를 바꾸는 작업은 브랜치를 만들고 PR로 합친다.
- `main`에 force push 금지. 히스토리 재작성 금지. 잘못 올린 파일은 되돌리는 커밋을 만들고, 민감 정보였다면 즉시 알린다(히스토리 정리는 저자가 결정).
- 커밋 메시지: 첫 줄에 무엇을 왜 바꿨는지 한 문장(한국어나 영어). 결과 수치에 영향이 있으면 본문에 `results: changed` 또는 `results: unchanged`를 적는다.
- 태그: `v1.0-submission` = 2026-10-26 제출본(이 저장소의 첫 커밋 내용). `v1.0-submission.1`은 같은 커밋이며 Zenodo DOI `10.5281/zenodo.25739332`에 대응한다. release를 새로 만들면 Zenodo에 새 버전이 자동으로 생기므로, 만들기 전에 저자에게 확인한다.
- 커밋 작성자 이메일은 GitHub noreply 주소를 쓴다. 실제 이메일을 커밋에 넣지 않는다.

## 7. 논문 단계별 할 일

- **원고 개정**: 방법이나 지식베이스를 바꾸면 3절 규칙대로 새 결과 버전으로 추가하고, 원고의 수치는 그 버전에서 다시 읽는다.
- **투고·심사**: 심사 의견과 응답서는 저장소 밖에서 작업한다. 이 저장소에는 필요한 코드·결과 변경만 넣는다.
- **게재 확정**: README의 인용 정보, `CITATION.cff`의 version·date-released·DOI 갱신 → GitHub release → Zenodo 새 버전 DOI → 교정쇄에 반영.

## 8. Claude Code에 대한 지침

- 답변과 커밋 메시지는 한국어를 기본으로 한다. 코드 주석은 기존 파일의 언어를 따른다.
- 수치·결과를 건드리는 작업 전에는 반드시 3절의 비교 절차를 먼저 하고, 결과를 표로 보고한다.
- 논문 본문의 수치를 인용할 때는 `results/`의 파일에서 직접 읽어 쓴다. 기억이나 추정으로 쓰지 않는다.
- 저자만 결정할 수 있는 것(JEV 명칭, 저자 정보, 윤리 문구, 참고문헌 삭감, 채점 규칙)은 추측해서 진행하지 않고 "저자 결정 필요"로 표시해 남긴다.
- 외부 자료를 가져올 때는 라이선스와 출처·접근 날짜를 확인하고 `data/external/README.md`에 기록한다. 라이선스가 재배포를 허용하지 않으면 파일 대신 받는 방법만 적는다.
- 이 저장소는 공개 저장소다. 올리기 전에 2절의 네 가지를 한 번 더 확인한다.
