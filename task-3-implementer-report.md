# Task 3 Implementer Report — Ventilation, Local Exhaust, Risk Matrix, and Concentration Conversion

## Status

DONE — four new verified skill domains and 80 formula-generated drills are implemented with canonical formula/domain/type binding, source-backed assumptions, reproducible displayed values, and boundary validation.

## Delivered

- Added 80 drills: 20 each for `dilution-ventilation`, `local-exhaust`, `risk-matrix`, and `concentration-conversion`.
- Each domain has exactly five `direct-substitution`, five `unit-conversion`, five `reverse-unknown`, and five `cross-formula-integration` questions.
- Added 16 formula definitions, taking the catalog from 18 to 34 definitions and the recalculable bank from 310 to 390 questions. Including three pre-existing non-formula skill questions, the verified skill inventory is 393.
- Every generated question carries the full structured contract: `formulaCard`, canonical `solutionSteps`, raw-value `verification`, `quickTip`, `lossWarning`, official `sourceRefs`, and the non-confidential self-authored origin notice.
- `validateSkillQuestion()` now protects the canonical calculation steps for all seven generated domains and continues to bind top-level `skillDomain` and `problemType` to the registered `formulaKey`.

## Formula and applicability decisions

| Domain | Enabled calculation semantics | Primary official authority |
| --- | --- | --- |
| Dilution ventilation | `ACH=Q×60/V`, m³/s↔m³/min, reverse room volume, room dimensions + target changes + duration | NIOSH Ventilation FAQ, FAQ 7 Example 1 |
| Local exhaust | `Q=VA`, rectangular area, cm→m and s→min conversion, reverse velocity, circular `πd²/4` | U.S. OSHA Technical Manual, Section III Chapter 3, Measurements and Appendix III:3-2 |
| Risk matrix | Explicit company-defined 5×5 product example, score percentage, reverse severity, and two-hazard control priority | Taiwan OSHA Risk Assessment Technical Guide, pp. 1 and 3–4 |
| Concentration conversion | `1%=10,000 ppm`, reverse ppm→%, `mg/m³=ppm×MW/24.45`, and `%→ppm→mg/m³` | U.S. OSHA OTM Section II Chapter 3 and NIOSH OEB Conversion Calculator |

The risk drills state in every prompt that the 5×5 product matrix is a company-defined example and not the single legally mandated national scale. The cited Taiwan OSHA guide says its method is not unique and that an enterprise may design a risk-level basis appropriate to its needs.

Every question involving molecular weight uses and displays `25°C`, `1 atm`, the actual molecular weight, and `24.45 L/mol`. The engine rejects another temperature or pressure rather than silently applying the standard-condition formula.

## Counts ledger

| Domain | Direct | Unit conversion | Reverse | Integrated | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| dilution-ventilation | 5 | 5 | 5 | 5 | 20 |
| local-exhaust | 5 | 5 | 5 | 5 | 20 |
| risk-matrix | 5 | 5 | 5 | 5 | 20 |
| concentration-conversion | 5 | 5 | 5 | 5 | 20 |
| **Task 3** | **20** | **20** | **20** | **20** | **80** |

The integrated questions are substantively multi-step: room volume plus time conversion, circular diameter plus area plus flow conversion, two independently calculated risk scores followed by priority comparison, or percent-to-ppm-to-mass concentration.

## TDD and boundary evidence

- Initial RED: `node --test tests/skill-ventilation-risk-concentration.test.mjs` failed with `ERR_MODULE_NOT_FOUND` before the new generator existed.
- The first GREEN cycle registered the 16 formulas, five official sources, 80 generated records, canonical calculation steps, and bank/count integration.
- A focused regression exposed pre-existing hard-coded 310/313/18 totals; the affected release-ledger tests were updated to the derived Task 3 inventory.
- A second RED reproduced rounded-answer verification defects in ventilation/local-exhaust reverse paths. Verification now substitutes the unrounded raw value, reports the displayed rounded answer separately, and an exact terminating-decimal division path preserves `1.005÷0.2=5.025→5.03` under decimal half-up semantics.
- Boundary tests cover m³/min↔m³/s, zero room volume/time/cross-section, negative airflow, circular area, 1 and 25 risk-scale bounds, fractional/out-of-range risk ratings, infeasible reverse ratings, the 10,000 percent/ppm multiplier, nonstandard temperature/pressure rejection, and final-step rounding.

## Verification

- Focused: `node --test tests/skill-ventilation-risk-concentration.test.mjs tests/skill-exposure-noise-heat.test.mjs tests/skill-schema.test.mjs tests/skill-bank.test.mjs tests/review-presentation.test.mjs` — PASS, 64/64.
- Full/build: `npm test` — PASS, 307/307; the command rebuilt online and self-contained offline artifacts first.
- Lint: `npm run lint` — PASS, 0 errors.
- Independent build: `npm run build` — PASS; Sites artifact validation included.
- Artifact: `npm run validate:artifact` — PASS; ESM Worker `default.fetch` and hosting manifest present.
- Offline/parity: `node scripts/build-offline.mjs && node --test tests/offline-artifact.test.mjs tests/question-bank.test.mjs` — PASS, 8/8.
- Academic gap gate: `node scripts/report-explanation-gaps.mjs --require-complete` — PASS, 1328/1328 `full-v2`, 0 incomplete.
- Diff hygiene: `git diff --check` — PASS.

## Notes

- No subagent was used, as instructed.
- The build continues to emit the existing npm proxy, large-chunk, and Vinext route-classification warnings. They are non-fatal and unchanged in nature.
