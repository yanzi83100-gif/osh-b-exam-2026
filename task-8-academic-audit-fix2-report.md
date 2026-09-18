# Task 8 Academic Audit Fix Round 2 Report

## Outcome

Resolved the remaining scoring-parity blocker. The offline runtime gate now
executes every possible option subset for every official academic question and
compares each result with the online production scorer.

## Scoring coverage

Each academic question has four options, so the gate derives all 16 subsets in
the generated offline VM, assigns each subset to the runtime's real `answers`
state, executes inline `points(question)`, and compares it with
`scoreQuestion(question, selection)`.

This covers, for all 1,328 questions:

- blank answers;
- each individual option for single-choice questions;
- invalid multi-option selections on single-choice questions;
- exact, missing, extra, and otherwise incorrect subsets for multiple-choice
  questions;
- correct answers;
- excluded/non-gradable questions, which must always score zero.

The VM was also hardened with a five-second timeout for script and expression
execution and with dynamic string/Wasm code generation disabled.

## Mutation evidence

- Replacing inline `points()` with unconditional full credit for every safe
  question fails on `OFF-22200-46494c5ded` subset 0: `1 !== 0`.
- Removing offline `.filter(safe)` still fails deterministic formal-selector
  parity at `random=0` and admits excluded records.
- Adding one to every offline academic `points` value still fails complete
  payload parity and exhaustive scoring parity.
- All mutations were isolated, observed failing, completely reverted, and
  followed by a focused 7/7 green run.

## Verification

| Gate | Result |
| --- | --- |
| Focused question-bank gate | 7/7 pass |
| `npm run lint` | exit 0 |
| `npm test` | 262/262 pass in the shared worktree |
| `npm run build` | exit 0 |
| `npm run validate:artifact` | exit 0 |
| Question-bank + offline + rendered artifact | 10/10 pass |
| Strict academic gap gate | 1,328/1,328 `full-v2`, zero incomplete |
| Raw/renderable inventory | 1,330 / 1,328 with two image-only exclusions |

## Scope and concerns

- Only the Task 8 test and audit documentation are part of this fix.
- Concurrent skill-bank/schema/formula/test/progress edits were preserved and
  intentionally excluded from this commit.
- The first full-suite attempt overlapped another build in the shared worktree;
  its manifest was temporarily unavailable. After the competing build finished,
  a fresh complete run passed 262/262. No production change was made for this
  environmental race.
- Existing client chunk and npm proxy warnings remain non-fatal.
- Preview/checkpoint/publish/deployment verification remains with the controller.
