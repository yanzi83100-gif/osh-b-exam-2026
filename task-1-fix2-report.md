# Task 1 fix round 2 report

## Status

DONE — addressed every finding in `task-1-rereview.md` without reverting the Task 8 fixes already present on the branch.

## Corrections

- FR/SR verification now performs a forward calculation from the authored numerator and hours, displays the unrounded six-decimal result, states the two-decimal result, and quantifies the rounding error. It no longer reverse-calculates from the rounded answer and falsely calls a different source value equal.
- `fr-reverse` now rejects results that are not integer injury counts. The same calculator boundary is exercised when verification is generated and when schema validation recomputes a question.
- Formula verification is regenerated canonically by the schema, so authored verification text must match the exact values and rounding semantics for that question.
- Formula prompts are generated canonically from structured variables and validated by exact equality. Prefix/suffix mutations such as `9991人次` and `1,500,000小時` can no longer satisfy a substring check.
- Added focused mutation regressions for the exact FR/SR rounding boundary, fractional reverse result, false verification text, and numeric prompt-collision examples from the rereview.

## Verification

- `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs` — 19 passed, 0 failed.
- `npm test` — 265 passed, 0 failed; includes build and the formal 80-question/offline academic contracts.
- `npm run lint` — exit 0.
- `npm run build` — exit 0.
- `npm run validate:artifact` — exit 0.
- `node scripts/build-offline.mjs` — exit 0.
- `node --test tests/offline-artifact.test.mjs` — 1 passed, 0 failed.
- `node scripts/report-explanation-gaps.mjs --require-complete` — 1328/1328 full-v2, 0 incomplete.

## Concerns

- The build continues to emit the pre-existing npm proxy-config, Vinext route-classification, and large-chunk warnings; none is a Task 1 failure.
- Review files supplied by other agents remain untracked and are intentionally excluded from this commit.

## Commit

`fix: make skill verification rounding-safe`
