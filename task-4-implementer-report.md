# Task 4 Implementer Report

## Outcome

Implemented the structured skill-result UI and online/offline parity for the 390 recalculable formula drills. Academic review remains on the existing five-section `ExplanationPanel`; formula skill review now uses a dedicated six-section `SkillSolutionPanel`.

## Delivered behavior

- Six identical skill headings online and offline: `公式卡`, `解題步驟`, `驗算`, `快解提示`, `失分警報`, and `官方依據`.
- Answer display is assembled from the question's canonical `answerDisplay` and the formula registry's `resultUnit` in both delivery formats.
- Every official reference resolves its canonical registry title and keeps the question-authored precise locator; multi-source integrated concentration drills display both authorities separately.
- The home formula catalog recognizes occupational-injury statistics plus all seven new domains and all four problem types. Those controls also limit the online and offline skill question pools consistently. The result view adds domain/type projections over the already graded review items; it does not create another answer state.
- Online skill selection now excludes the three non-formula legacy records, so every selected skill result has the structured contract. Copy distinguishes 393 verified skill records from 390 recalculable formula records and derives the three-record difference.
- Offline remains one self-contained HTML with one inline script, no external stylesheet/script/resource, the same serialized question bank, and unchanged machine-epsilon numeric scoring.
- Responsive contracts use native `<details>`, minimum 44px interactive controls, a one-column layout below 680px, `min-width:0`, `overflow-wrap:anywhere`, and `content-visibility:auto`.

## TDD evidence

- RED: after adding the Task 4 artifact tests, `npm run build && node --test tests/rendered-html.test.mjs tests/offline-artifact.test.mjs` failed 3 of 6 checks because there was no skill filter, no six-section skill panel, and no dedicated mobile skill CSS.
- GREEN: after the minimal online/offline implementation, the focused render/offline suite passed 6/6.
- Parity regression: a second RED pass caught online home filters not limiting the skill pool and an offline inline display override at mobile width; both checks failed before the fix and the focused suite returned to 6/6 afterward.
- Full regression: `npm test` passed 314/314, including production build, formal 80-question composition, no-leak, skill formula/schema, rendered HTML, and offline artifact coverage.

## Browser limitation

The configured cloud browser rejected navigation to `http://127.0.0.1:4173` under its security policy. I did not bypass that decision or switch to another browser automation surface. Therefore live screenshot, runtime console, keyboard focus, and measured `scrollWidth` evidence remain unexecuted; their contracts are covered statically and by artifact tests, but should be included in Task 5's release-gate device pass.

## Verification summary

- Focused rendered/offline tests: PASS, 6/6.
- Full test/build suite: PASS, 314/314.
- Lint, independent build, Sites artifact validator, offline artifact tests (2/2), rendered artifact tests (4/4), strict explanation gap gate (1328/1328), and `git diff --check`: PASS.
- Existing non-fatal npm proxy, large-chunk, and Vinext route-classification warnings remain.
