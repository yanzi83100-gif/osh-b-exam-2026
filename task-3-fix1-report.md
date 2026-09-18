# Task 3 Review Fix Round 1 Implementer Report

Date: 2026-08-22  
Base commit: `80d953c`  
Status: DONE

## Review findings resolved

1. The 45 affected ventilation, local-exhaust, and concentration records now show an input-dependent verification operation rather than repeating the answer:
   - ACH questions substitute flow and volume, then reverse ACH to the original flow.
   - Local-exhaust questions expand rectangular or circular geometry and time conversion, state the `Q=VA` dimensions, and reverse the result to velocity.
   - Concentration questions substitute `%`, ppm, molecular weight, and `24.45` as applicable, then reverse the result to the original concentration.
2. All 16 Task 3 formulas and all 80 generated questions now carry formula-specific numeric verification metrics. `lib/skill/schema.mjs` independently recalculates those metrics instead of accepting the production verification builder as its semantic oracle.
3. The concentration contract now accepts the physical endpoints `0%`, `100%`, `0 ppm`, and `1,000,000 ppm`, while rejecting values above `100% (v/v)` or `1,000,000 ppm`. The existing common calculator guard continues to reject negative and non-finite values on all four concentration paths.

## Test-first evidence

- Added independent metric oracles for every Task 3 formula and observed RED because the original verification objects contained only `displayedVariables`.
- Added one exact semantic-metric mutation per formula and observed RED because the old schema did not independently recognize those metrics.
- Added exact learner-facing substitution checks for the nine affected formula families and observed RED on the generic verification prose.
- Added endpoint, just-over-limit, negative, `NaN`, and positive-infinity concentration tests and observed RED on the missing upper-bound guard.
- After implementation, the focused Task 3/schema/bank/regression suite passes `68/68`.

## Verification results

- `node --test tests/skill-ventilation-risk-concentration.test.mjs tests/skill-schema.test.mjs tests/skill-bank.test.mjs tests/skill-exposure-noise-heat.test.mjs tests/review-presentation.test.mjs`: PASS, `68/68`.
- `npm test`: PASS, `311/311`; includes the production build and offline artifact generation.
- `npm run lint`: PASS.
- `npm run validate:artifact`: PASS.
- `node scripts/build-offline.mjs && node --test tests/offline-artifact.test.mjs tests/question-bank.test.mjs`: PASS, `8/8`.
- `node scripts/report-explanation-gaps.mjs --require-complete`: PASS, `1328/1328 full-v2`, `0 incomplete`.
- `git diff --check`: PASS.

## Inventory and scope

- Question inventory remains 80 Task 3 drills: 20 per domain and 5 per problem type in each domain.
- Formula bank remains 390 recalculable drills; total verified skill questions remain 393.
- No source locator, academic-bank grading, selector, or offline presentation contract was weakened.
