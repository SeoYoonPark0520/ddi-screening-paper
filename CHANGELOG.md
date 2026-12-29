# CHANGELOG

## v1.1 (release 전)

results: 추가 (`results/v1.1/`). 기존 v1.0 결과 파일은 바꾸지 않았다.

- 기준 구현을 `code/platform/ddi-engine.js`로 바꿨다. v1.0의 `code/pipeline.js`는 재현용으로 남긴다.
- `code/platform_adapter.js`, `code/run_v11.js`, `code/summarize_v11.js`를 추가했다.
- `run_benchmark.js`, `run_polypharmacy.js`, `score_llm_runs.js`에 환경 변수 `PIPELINE`, `OUT_DIR`를 더했다. 지정하지 않으면 동작은 v1.0과 같다.
- 공개 참조 자료 `data/external/ddi-spec.js`(식약처 DUR 품목정보 정규화본)를 추가했다.
- 확인: 확장을 끈 엔진(`off`)은 v1.0 결과 파일 12개와 바이트 단위로 같다. 모든 설정에서 생성 데이터는 `data/`의 파일과 같다.

## v1.0-submission (2026-10-26)

처음 제출본.
