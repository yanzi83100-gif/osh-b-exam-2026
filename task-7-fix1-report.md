# Task 7 Fix Round 1 Report

## Outcome

Resolved both blockers from `task-7-review.md` by defining completion and
current-law review semantics once in `lib/review-presentation.mjs` and consuming
them across the React result UI and generated offline runtime.

The resulting corpus behavior is:

- `full-v2`: complete, card label `完整解析`, panel detail
  `逐項理由與來源定位完整`;
- `full`: complete, card label `完整解析`, panel detail `解析與來源已查核`;
- `official-answer-only`: incomplete, label/detail `官方答案／解析待補`;
- absent or unrecognized status: incomplete, label/detail `解析待補`.

The `修法題` filter now includes both historically adjudicated
`reviewed-conflict` questions and the dedicated current-law mode's
`reviewed-2026` questions.

## Root cause and correction

Completion was previously reimplemented with different literal comparisons in
the result count, card badge, explanation panel, online filters, and offline
runtime. The current-law filter also recognized only historical conflicts even
though the 2026 drill carries explicit `reviewed-2026` metadata.

The correction adds and reuses:

- `isExplanationComplete()`;
- `getExplanationCompletion()`;
- `countCompleteExplanations()`;
- `isLawReviewQuestion()`.

`getExplanationViewModel()` exposes the same completion object used by the
result card. The offline builder embeds the actual shared helper function
bodies and uses them for its card label, panel detail, completion filter, and
current-law filter. Answer correctness remains derived from the existing answer
state; no duplicate answer state was introduced.

## TDD evidence

RED was observed before implementation:

- the mixed-status review test omitted legacy `full` from `解析完整` and
  `reviewed-2026` from `修法題`;
- the real 20-question current-law corpus produced zero `修法題` results.

After implementation:

- all four status classes return one exact completion classification;
- the current-law corpus returns 20/20 for both `修法題` and `解析完整`;
- the skill corpus reports its real mix: 250/253 complete and three missing;
- the offline artifact test verifies the shared helpers are embedded and used
  by both filters and completion rendering, then compiles the single inline
  script with `vm.Script`.

## Verification ledger

| Check | Evidence | Result |
| --- | --- | --- |
| Lint | `npm run lint` | pass |
| Production build | `npm run build` | pass |
| Full regression | `npm test` | 242/242 pass |
| Artifact validation | `npm run validate:artifact` | pass |
| Offline single-file test | `node --test tests/offline-artifact.test.mjs` | 1/1 pass |
| Formal/no-leak tests | exam logic, deleted questions, wrong review | 19/19 pass |
| Complete academic gate | `node scripts/report-explanation-gaps.mjs --require-complete` | 1328/1328 pass |
| Patch hygiene | `git diff --check` | pass |

## Residual concern

The production build retains the known warning that a client chunk exceeds
500 kB. This fix does not expand the question payload architecture and the
warning does not affect the corrected result semantics. The reviewer-owned
`task-7-review.md` remains untracked and is intentionally excluded from this
commit.
