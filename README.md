# Ontology-linked decision framework with an abstention gate for screening prohibited concomitant medications

Reference implementation, synthetic datasets, results and figures for the manuscript
*An Ontology-Linked Decision Framework with an Abstention Gate for Screening Prohibited Concomitant Medications in Clinical Trials Under Polypharmacy: Design and In-Silico Verification on Synthetic Medication Lists* (Seoyoon Park, 2026).

All medication lists and evaluation strings are synthetic. No patient data are included. The one exception to synthetic content is `data/external/`, a public drug register (Korean MFDS DUR product information) used by the v1.1 reference implementation.

## Layout
| Path | Content |
|---|---|
| `code/kb.js` | Drug ontology v0.1 (70 operational ingredients, 216 surface terms; 20 + 15 held-out ingredients, 21 held-out brands), protocol profiles P1-P3, reference-standard function |
| `code/pipeline.js` | Layers J1-J4 and comparator arms A (string-matching baseline), A-max, B (no abstention), C (review gate) |
| `code/run_benchmark.js` | Main analysis: generator + evaluation, 2,100 lists (seed 20261012) |
| `code/run_polypharmacy.js` | Polypharmacy analysis: 3,600 lists, 5-20 medications (seed 20261013) |
| `code/llm_arm_cli.py`, `code/score_llm_runs.js` | LLM-at-J1 arm runner (Claude Code CLI backend, model pinned) and scorer |
| `ontology/ontology_dump.json` | Ontology as JSON (read-only dump of `kb.js`) |
| `data/` | Generated datasets (JSONL) and LLM-arm evaluation sets (813 strings, 70 adversarial strings) |
| `results/` | Result files behind every table and figure, seed repeats, LLM-arm runs (raw responses, scores) |
| `figures/` | Figures 1-3 (Korean originals and English `_EN` versions) |
| `code/platform/ddi-engine.js`, `code/platform_adapter.js` | v1.1 reference implementation and its connection to the v1.0 generator and evaluator |
| `code/run_v11.js`, `code/summarize_v11.js` | v1.1 runs (all configurations) and summary table |
| `data/external/` | Drug register used by v1.1 (source and terms in its README) |
| `results/v1.1/` | v1.1 results by configuration; `results/` outside this folder is v1.0 |

## Reproduce
Requirements: Node.js >= 18 (no packages), Python >= 3.10 (LLM arm only).
```bash
cd code
node run_benchmark.js        # -> out/results.json, out/dataset.jsonl   (~30 s)
node run_polypharmacy.js     # -> out_poly/results.json, out_poly/dataset.jsonl
SEED=1 node run_benchmark.js # seed repeats -> out_seed_1/
# LLM arm (requires the Claude Code CLI; results/llm_arm_pinned were produced with claude-sonnet-5-5 on 2026-10-25)
python -I llm_arm_cli.py --eval ../data/llm_eval_set.json --model claude-sonnet-5-5 --runs 3 --out out_llm/main
python -I llm_arm_cli.py --eval ../data/llm_adv.txt --format tsv --model claude-sonnet-5-5 --runs 3 --out out_llm/adv
node score_llm_runs.js out_llm/main out_llm/adv scored.json
```
Outputs are deterministic for a given seed; the files in `results/` reproduce byte-for-byte.

v1.1 (platform engine as reference, see `results/v1.1/README.md`):
```bash
cd code
node run_v11.js              # -> out_v11/<config>/
node summarize_v11.js        # -> ../results/v1.1/SUMMARY.md
```

## Licenses
Code: MIT (see `LICENSE`). Ontology, datasets, results and figures: CC BY 4.0.
`data/external/` is not covered by these: the source register is published on data.go.kr without usage restriction (see `data/external/README.md`).
Mechanism grades follow the US FDA table of examples of drugs that interact with CYP enzymes (content current as of 29 May 2026); brand names are used descriptively.

## Citation
Park S. Ontology-linked decision framework with an abstention gate for screening prohibited concomitant medications (version v1.0-submission.1) [software and synthetic data]. Zenodo; 2026. [10.5281/zenodo.25739332](https://doi.org/10.5281/zenodo.25739332).

The accompanying manuscript has not been published.
