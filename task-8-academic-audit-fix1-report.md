# Task 8 Academic Audit Fix Round 1 Report

## Outcome

Resolved the review blocker by executing the generated offline runtime rather
than validating only a selected payload projection. No production selector,
scoring implementation, question data, preview, checkpoint, or deployment was
changed.

## Root cause and fix

The first audit parsed `BANK` but never ran the inline `safe`, `formal`, or
`points` functions. Those duplicated runtime functions could therefore diverge
from the online production functions without failing the release gate.

`tests/question-bank.test.mjs` now loads the artifact's single inline script in
an isolated `vm` context and verifies:

- the complete JSON-serialized academic array equals the online merged array;
- inline `safe(question)` matches online `isGradableQuestion` plus the pending-law exclusion for all 1,328 questions;
- inline `formal()` returns the exact online deterministic selection at six
  random boundaries and every selected ID is safe;
- inline `points()` returns the online `scoreQuestion` result for the correct
  answer of every academic record, including zero for excluded records.

## Mutation evidence

- Removing offline `.filter(safe)` makes formal parity fail at `random=0`, with
  excluded IDs including `OFF-22200-9b96bcd21d` entering the selection.
- Adding one to every offline academic `points` value makes both complete
  payload parity and inline scoring parity fail (`2 !== 1` on the first
  gradable single-choice record).
- Both mutations were isolated, observed failing, fully reverted, and followed
  by a 7/7 focused green run.

## Verification

| Gate | Result |
| --- | --- |
| Focused question-bank gate | 7/7 pass |
| `npm run lint` | exit 0 |
| `npm test` | 256/256 pass |
| `npm run build` | exit 0 |
| `npm run validate:artifact` | exit 0 |
| Question-bank + offline + rendered artifact | 10/10 pass |
| Strict academic gap gate | 1,328/1,328 `full-v2`, zero incomplete |
| Raw/renderable inventory | 1,330 / 1,328 with two image-only exclusions |

## Concerns

- The existing minified client chunk warning above 500 kB remains non-fatal.
- npm still reports the existing `http-proxy` deprecation warning.
- Controller preview/checkpoint/publish/deployment verification remains pending
  and was deliberately not performed in this fix round.
