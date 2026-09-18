# Task 1 fix round 4 report

## Status

DONE — resolved the decimal half-boundary P1 from `task-1-rereview3.md` on top of `508b8a4`.

## Corrections

- Replaced the fixed-epsilon/floating-point multiply helper with an explicit decimal half-up implementation. It parses the shortest round-trippable decimal representation of a finite JavaScript number, scales and rounds with `BigInt`, and converts only the final decimal result back to `Number`.
- Decimal ties increase magnitude for both signs (`1.005 → 1.01`, `-1.005 → -1.01`). Precision is explicitly bounded to the `toFixed`-compatible range of 0–100.
- The existing shared path remains intact: calculator results, `answerDisplay`, prompts, generated verification displays, index intermediate displays, and reverse-SR structured `roundedResult` metrics all consume `roundFormulaValue` directly or through `formatFormulaValue` / `calculateFormula`.
- Added independent expected-value regressions for `1.005`, `2.675`, and the valid FR case `{ injuries: 403, hours: 40_000_000 } → 10.075 → 10.08` across FR, SR, index, reverse-SR, schema validation, and verification text. Reverse-FR keeps rejecting each fractional injury-count boundary.
- Added signed, scientific-notation, `Number.MIN_VALUE`, and `Number.MAX_VALUE` coverage. The former fixed-factor implementation overflowed `Number.MAX_VALUE × 100` to `Infinity`; the decimal implementation preserves the finite result.
- No external dependency was added, and all 250 legacy skill questions retain their IDs, stages, prompts, variables, formula keys, numeric answers, and answer displays.

## TDD evidence

- RED: the two new focused tests failed against `508b8a4`; the direct helper and valid FR engine both returned `10.07` instead of `10.08`.
- GREEN: after the single helper replacement, both new tests passed; the complete focused suite passes 24/24.

## Verification

- `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs` — PASS, 24/24.
- `npm test` — PASS, 270/270; includes the verified release build, formal 80-question contract, offline parity, and academic no-leak gates.
- `npm run lint` — PASS.
- `npm run build` — PASS; Sites artifact validated.
- `npm run validate:artifact` — PASS.
- `node scripts/build-offline.mjs` — PASS.
- `node --test tests/offline-artifact.test.mjs` — PASS, 1/1.
- `node scripts/report-explanation-gaps.mjs --require-complete` — PASS, 1328/1328 `full-v2`, 0 incomplete.
- Exhaustive comparison against `0deb4f6` — PASS, 250/250 legacy skill records unchanged for the selected compatibility fields.
- `git diff --check` — PASS.

## Concerns

- Existing npm proxy-config, Vinext route-classification, and large-chunk warnings remain non-blocking and unrelated.
- Existing untracked review files supplied by other workers remain excluded from this commit.

## Commit

`fix: make skill rounding decimal-safe`
