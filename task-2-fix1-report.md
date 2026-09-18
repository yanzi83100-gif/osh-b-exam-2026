# Task 2 Fix Round 1 Report

> Historical round-one report. The metadata-contract release gate added after re-review is documented in `task-2-fix2-report.md`.

## Outcome

All blockers in `task-2-review.md` were resolved while preserving the 60-question distribution: 20 questions in each of `mixed-exposure`, `noise-dose`, and `wbgt`, with exactly five questions for each of the four problem types per domain.

The bank now distinguishes 313 verified skill questions from 310 genuinely recalculable formula questions. Online and offline copy that says “可重算” uses 310; the broader verified-skill dashboard remains 313.

## Blocker resolution

- Noise reverse questions now return `小時`. The prompt, formula result unit, final solution step, explanation, and verification all use hours; `SG-NOISE-REV-005` still displays `1.01`, but verification substitutes the raw `1.005000` hours to recover `33.500000%` and separately records the rounding difference.
- Numeric scoring now adds a scale-aware machine-epsilon slack online and offline. Both mathematical tolerance endpoints (`1.005` and `1.015` around `1.01 ± 0.005`) score symmetrically, while `1.0049` and `1.0151` remain outside.
- Every one of the 60 questions has question-specific numeric substitution and intermediate values. A canonical calculation-step builder is consumed by the generator and independently enforced by the schema; a mutation test alters every question in turn and confirms rejection.
- Problem-type meaning is now testable rather than metadata-only. Mixed integration combines a concrete `C₁/T₁` ratio with two percent-to-ratio conversions. Noise integration derives statutory-table allowable hours before dose summation. WBGT integration calculates both solar branches, converts hours to minutes, then performs time weighting; the separate WBGT unit-conversion family starts from supplied WBGT values and converts only its mixed time units.
- Mixed-exposure concentration cards use concrete `ppm` units, and reverse answers carry `ppm`; placeholder units such as `同T₁` and `目標濃度單位` were removed.
- The noise source locator now covers Article 300 paragraph/item hierarchy `第1款第1目至第3目及附表`, including the sound-level/allowable-time table, ratio sum, and 5 dB exchange rule.
- `questionBankSummary.skillRecalculable` derives its value from `formulaKey` plus all five required structured explanation fields; the online and offline recalculable claims therefore show 310 instead of 313.

## TDD evidence

- RED: focused review tests failed on floating-point tolerance, missing `skillRecalculable`, generic substitution text, label-only integrated semantics, reverse units/raw verification, placeholder units, WBGT family semantics, and the incomplete noise locator.
- GREEN: `node --test tests/skill-exposure-noise-heat.test.mjs tests/exam-logic.test.mjs tests/skill-schema.test.mjs` — 52/52 passed.
- Full: `npm test` — 290/290 passed, including production build and regenerated offline artifact.
- Lint: `npm run lint` — passed.
- Build: `npm run build` — passed.
- Artifact: `npm run validate:artifact` — passed.
- Offline/parity: `node --test tests/offline-artifact.test.mjs tests/question-bank.test.mjs` — 8/8 passed.
- Gap: `node scripts/report-explanation-gaps.mjs --require-complete` — 1328/1328 full-v2, 0 incomplete.

## Counts

| Domain | Direct | Unit conversion | Reverse | Integrated | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| mixed-exposure | 5 | 5 | 5 | 5 | 20 |
| noise-dose | 5 | 5 | 5 | 5 | 20 |
| wbgt | 5 | 5 | 5 | 5 | 20 |
| **Task 2** | **15** | **15** | **15** | **15** | **60** |

## Concerns

- Vinext still emits the pre-existing proxy, large-chunk, and route-classification warnings; builds and artifact validation pass.
- The integrated noise family intentionally uses only the exact 90/95/100/105/110/115 dBA rows needed by its 5 dB sequence and does not interpolate the separately listed 92 or 97 dBA rows.
