# results/v1.1 — 플랫폼 엔진 기준 결과

v1.1의 기준 구현은 `code/platform/ddi-engine.js`다. 데이터 생성기, 시드, 채점 코드는 v1.0과 같고 J1–J4 판정만 이 엔진으로 바꿨다. v1.0 결과(`results/main` 등)는 그대로 둔다.

## 설정

| 이름 | 등록부·음차 다리 | 약효분류 추론 | 평가 안 된 성분 |
|---|---|---|---|
| `off` | 끔 | 끔 | 검토 |
| `ext_review` | 켬 | 켬 | 모두 검토 |
| `ext_guarded` | 켬 | 켬 | 위험 분류에 속할 때만 검토 (플랫폼 배포 정책) |
| `ext_guarded_codeonly` | 켬 | 켬 (분류 코드만, 성분명 어간 규칙 뺌) | `ext_guarded`와 같음 |
| `ext_cleared` | 켬 | 켬 | 통과 |
| `ext_cleared_noinfer` | 켬 | 끔 | 통과 |

- `off`는 v1.0 결과 파일 12개(주 분석, 다약제, 시드 반복)와 바이트 단위로 같아서 따로 두지 않는다. LLM arm 채점은 `scoredAt` 시각만 다르다.
- `ext_*`의 공통 설정: 지식베이스는 엔진의 `paper` 모드(held-out 성분 제외), 한글 일치 임계값 0.90, 한글·라틴 염 이름 정규화.
- 어느 설정을 논문의 주 분석으로 할지는 **저자 결정 필요**.

## 파일

`<설정>/main`, `<설정>/polypharmacy`, `<설정>/seed_repeats`, `<설정>/llm_arm`. 파일 이름은 v1.0과 같다. 생성 데이터는 모든 설정에서 `data/`의 파일과 바이트 단위로 같아 복사하지 않았다. 요약표는 [SUMMARY.md](SUMMARY.md).

## 읽을 때 주의

- **held-out의 독립성.** 음차 다리와 약효분류 추론은 held-out 목록이 정해진 뒤에 만들었다. 엔진의 성분명 어간 규칙(`STEM_RULES`)은 held-out 성분 4종(deflazacort, betamethasone, sirolimus, azathioprine)의 이름과 걸린다. 어간 규칙을 뺀 `ext_guarded_codeonly`는 `ext_guarded`와 요약표의 모든 값이 같다. 그래도 `ext_*`의 "지식베이스 밖" 결과를 사전에 모르는 약에 대한 성능으로 쓰면 안 된다.
- **채점용 이름 대조.** 음차 다리는 영문 표기를 DUR 등록부의 한글 성분에 연결한다. 채점에서는 엔진 성분표의 한글명으로 그 한글 성분을 참조 표준의 성분 ID에 되돌린다(`code/platform_adapter.js`). 맞게 연결한 것이 오정규화로 세어지지 않게 하기 위한 것이다.
- `ext_*`에서 `tauAccept` 민감도 분석은 라틴 표기에만 적용된다. 한글 임계값은 0.90으로 고정이다.
- 결과 파일의 `meta.thresholds`에는 v1.0 기본값만 적힌다. 설정별 옵션은 `code/platform_adapter.js`의 `CONFIGS`가 정본이다.
- LLM 응답은 새로 받지 않았다. `results/llm_arm_pinned`의 응답을 그대로 채점했고 규칙 기반 비교군(`det`)만 설정에 따라 달라진다.

## 재현

```bash
cd code
node run_v11.js              # -> out_v11/<설정>/  (CPU 12개, 6개 병렬에서 약 20분)
node summarize_v11.js        # -> ../results/v1.1/SUMMARY.md
```
