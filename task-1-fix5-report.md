# Task 1 fix round 5 report

## Status

DONE — resolved the displayed-input precision P1 from `task-1-rereview4.md` on top of `da754a7`.

## Corrections

- Replaced default `toLocaleString("en-US")` input formatting and fixed two-decimal input formatting with one canonical variable formatter. It expands exponent notation, preserves the shortest round-trippable decimal digits, inserts integer thousands separators, and never discards significant fractional digits.
- FR/SR variables retain a minimum of two fractional digits for the established question style, but additional significant digits remain visible. Other inputs use only the significant decimal digits required for exact round-trip.
- All five formula prompts and verification details now use the canonical formatter for every displayed input variable. Index verification explicitly shows both authored inputs, and reverse-FR verification shows the full recomputed/input rate rather than two independently truncated values.
- Every generated verification now carries structured `metrics.displayedVariables`. Schema validation requires the exact variable key set and independently reconstructs every canonical display string from `question.variables`.
- The valid FR cases `{ injuries: 1, hours: 3.3339 }` and `{ injuries: 1, hours: 0.0001 }` now display `3.3339` and `0.0001`; recomputation from the rendered denominator produces the same canonical answer and never exposes division by zero.
- Added round-trip coverage for tiny/scientific inputs, fractional values, decimal thousands separators, and large scientific values. An additional direct audit confirmed round-trip behavior from `Number.MIN_VALUE` through `Number.MAX_VALUE`.
- Added the two exact mutations requested by review: prompt denominator `3.3339 → 3.334`, and verification denominator/metric `0.0001 → 0`. Schema rejects both.
- No dependency was added. All 250 legacy skill questions retain their IDs, stages, prompts, variables, formula keys, numeric answers, and answer displays.

## TDD evidence

- RED: four new focused tests failed against `da754a7`; `0.0001` displayed as `0`, displayed-variable metrics were absent, and both exact mutations validated successfully.
- GREEN: after the canonical formatter and schema metric validation were added, all four tests passed; the complete focused suite passes 28/28.

## Verification

- `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs` — PASS, 28/28.
- `npm test` — PASS, 274/274; includes verified release build, formal 80-question contract, offline parity, and academic no-leak gates.
- `npm run lint` — PASS.
- `npm run build` — PASS; Sites artifact validated.
- `npm run validate:artifact` — PASS.
- `node scripts/build-offline.mjs` — PASS.
- `node --test tests/offline-artifact.test.mjs` — PASS, 1/1.
- `node scripts/report-explanation-gaps.mjs --require-complete` — PASS, 1328/1328 `full-v2`, 0 incomplete.
- Exhaustive comparison against `0deb4f6` — PASS, 250/250 legacy skill records unchanged for the selected compatibility fields.
- Canonical decimal scale audit — PASS, representative values from `Number.MIN_VALUE` through `Number.MAX_VALUE` round-trip after separator removal.
- `git diff --check` — PASS.

## Concerns

- Existing npm proxy-config, Vinext route-classification, and large-chunk warnings remain non-blocking and unrelated.
- Existing untracked review files supplied by other workers remain excluded from this commit.

## Commit

`fix: preserve skill input display precision`
