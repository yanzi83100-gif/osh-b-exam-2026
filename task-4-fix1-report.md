# Task 4 Fix Round 1 Report

## Root cause

Online filtered `domain` and `problemType` before calling the existing stage-aware selector, while offline filtered only those two fields and ignored stage. The independent controls also exposed combinations absent from the real 390-formula bank. This produced 39 empty online pools among the 135 stage/domain/type combinations, misleading ten-question copy for 56 smaller pools, and an offline `TypeError` for the globally empty occupational-injury-statistics × unit-conversion combination.

## Correction

- Added one pure skill-selection contract in `lib/skill/selection.mjs`. Online and the serialized offline runtime now use the same eligibility, stage, domain, type, shuffle, limit, and draw-summary functions.
- Preserved the established stage rule: beginner and stable select their exact stage; must-pass includes every eligible skill stage.
- Home controls are cascading. A domain or problem type with no compatible questions is disabled; selecting the other axis resets an invalid dependent value to `all`. Occupational-injury-statistics therefore does not offer unit-conversion.
- Each online stage button and each offline stage action is derived from its actual pool. Zero-count actions are disabled; a five-question pool says and draws five questions without duplication.
- Both UIs show the available pool size and the current must-pass draw size. The former unconditional “draw 10” wording was removed.
- Offline `start()` rejects an empty skill pool before changing views or invoking the renderer, so a direct/programmatic invalid call cannot dereference an absent question.
- Offline result filters continue to contain the complete domain/type option markup after moving the option registry to the shared module.

## TDD evidence

- RED 1: the new matrix suite initially failed because the shared selection module did not exist.
- RED 2: after adding the online model, 2/4 tests still failed because the offline artifact had no shared pool runtime or cascading controls.
- GREEN: the focused online/offline matrix suite passed all four tests.
- A diff-review regression test then failed against malformed offline result-select options; correcting the HTML registry reference returned the offline suite to green.
- The first full regression exposed three failures in the older offline VM harness because its fake native selects omitted the real `options` property. Completing that test double restored all seven question-bank runtime tests without weakening production behavior.

## Matrix coverage

The tests traverse all 135 combinations:

- 3 stages: beginner, stable, must-pass
- 9 domain values: all plus eight concrete domains
- 5 problem-type values: all plus four concrete types

For every combination they independently verify eligible IDs, filter-before-draw behavior, available count, actual draw count, disabled state, uniqueness, and deterministic online/offline selection parity. Dedicated checks cover occupational-injury-statistics × unit-conversion, zero-pool rejection, and a five-question integrated drill.

## Verification

- `npm run lint`: PASS.
- `npm test`: PASS, 318/318, including production build, formal 80-question/no-leak contracts, offline runtime, and all skill formula/schema tests.
- Focused rendered/offline/matrix suite: PASS, 10/10.
- Sites artifact validator: PASS.
- Strict explanation gap gate: PASS, 1328/1328 `full-v2`, 0 incomplete.
- `git diff --check`: PASS.
- Existing non-fatal npm proxy, Vinext route-classification, and large-chunk warnings remain unchanged.
