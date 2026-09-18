# Task 7 Implementer Report

## Outcome

Implemented structured academic review rendering for the online React result
page and the self-contained offline HTML artifact. Both surfaces consume the
merged `explanationParts` and resolved `sourceRefs` already attached to the
question bank.

Homepage counters are derived from `academicExplanationSummary`:

- total: 1328
- full-v2: 1328
- incomplete/pending: 0
- reviewed conflict: 264
- excluded from formal scoring: 264

## TDD evidence

RED was observed before implementation:

- online rendered artifact was missing `選項逐項判讀` and result filters;
- online homepage was missing pending/conflict counters;
- offline artifact was missing completion counters, five structured labels,
  filters, and separate old/current-law conflict labels;
- the shared review presentation module did not exist, so option ordering,
  source location, conflict chronology, and filter semantics failed their new
  behavior tests.

After the implementation, the focused suite passed 6/6 and the complete suite
passed 241/241.

## Implementation notes

- `app/ExplanationPanel.tsx` uses native `details`/`summary`; no custom
  disclosure state or keyboard emulation is used.
- The five sections are `正解理由`, `選項逐項判讀`, `官方依據`, `核心考點`,
  and `應考提示`.
- Options render in the question's authored option order, not object-key order.
- Source rows always render both canonical title and authored locator.
- Conflict records render `舊答案標準` and `新法修改` separately; historical
  and current dates/sources appear when `historicalGrading` is present.
- Result filters are `全部`, `答錯`, `修法題`, and `解析完整`. Correctness is
  derived from the existing `answers` state; filters do not own a second answer
  state.
- Long review cards use `content-visibility: auto` and native collapsed
  details. Mobile controls have a 44px minimum target and review grids collapse
  to one column below 680px.
- The offline artifact contains one inline script, inline CSS, the complete
  merged payload, and no external script/style references.
- The formal selector and shared `safe` predicate were not loosened. Existing
  80-question composition and excluded-question no-leak tests remain green.

## Verification ledger

| Check | Evidence | Result |
| --- | --- | --- |
| Lint | `npm run lint` | pass |
| Production build | `npm run build` | pass |
| Focused UI/offline tests | rendered HTML, offline artifact, presentation model | 6/6 pass |
| Full regression | `npm test` | 241/241 pass |
| Artifact validation | `npm run validate:artifact` | pass |
| Offline inline JS | `vm.Script` compilation in artifact test | pass |
| Offline external resources | no external script/style/HTTP CSS URL assertions | pass |
| Formal 80 composition | full suite selector regression | pass |
| Excluded selector no-leak | full suite formal/practice/wrong-review regressions | pass |
| Desktop/mobile visual render | cloud browser denied local-loopback access by policy | blocked |

## Visual QA limitation and residual concern

The production server started successfully at local port 3000, but the cloud
browser security policy rejected navigation to `127.0.0.1`; policy also
forbids switching to another browser automation path as a workaround. No actual
desktop/mobile screenshot could therefore be captured. Responsive behavior was
instead checked through built SSR output, the emitted CSS breakpoints, native
details markup, 44px control rules, and artifact tests.

The production build continues to warn that a client chunk exceeds 500 kB.
This is consistent with the existing client-side question payload architecture
and is not a Task 7 correctness failure, but future per-subject lazy loading
would reduce initial transfer size.
