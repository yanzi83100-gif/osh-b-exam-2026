# 術科多領域擴充 SDD Progress

- Plan: `docs/superpowers/plans/2026-08-22-skill-multidomain-expansion.md`
- Task: Task 1 — 術科公式契約、來源登錄與純計算引擎
- Branch: `feature/full-explanations-skill-expansion`
- Baseline: `0deb4f6764c40219363a5f7b36f92dd6f87edc1e`
- Implementer: `skill_task1_impl`

## Task 1 ledger

- [x] Read Global Constraints, Task 1, and the skill section of the design spec.
- [x] Verified existing linked worktree and exact baseline HEAD.
- [x] Baseline `npm test`: PASS (245 tests, 0 failures).
- [x] RED: added contract, formula-engine, recomputation, compatibility, and invalid-boundary tests.
  - `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs`: expected FAIL because `lib/skill/schema.mjs` did not exist.
- [x] GREEN: added source registry, five formula definitions and pure calculator, schema validator, and migrated 250 drills.
  - `node --test tests/skill-schema.test.mjs tests/skill-bank.test.mjs`: PASS (10 tests, 0 failures).
- [x] RED/GREEN hardening: a stored answer within grading tolerance (`6.004` vs `6`) was incorrectly accepted; the new red test failed, then exact calculator equality made it pass.
- [x] VERIFY: focused tests, full tests, lint, build, artifact, offline.
  - Focused: 10/10 PASS.
  - Full `npm test`: 254/254 PASS.
  - `npm run lint`: PASS (0 errors).
  - `npm run build`: PASS; Sites artifact validated.
  - Explanation gap gate: 1328/1328 `full-v2`, 0 incomplete.
  - `npm run validate:artifact`: PASS.
  - Offline build and `tests/offline-artifact.test.mjs`: 1/1 PASS.
- [x] REPORT: wrote `task-1-implementer-report.md` and reviewed the scoped diff.
- [x] COMMIT: `feat: validate structured skill calculations`.

## Notes

- Pre-existing untracked files `task-7-review.md` and `task-7-rereview.md` are unrelated and must remain untouched.
- The 1,328 official academic snapshots and the formal 80-question composition are outside Task 1 and must remain unchanged.
- Non-blocking build warnings remain pre-existing: proxy environment detected, chunk-size advisory, and Vinext route-classification advisory.

## Task 1 fix round 1

- [x] Read `task-1-review.md` and independently reproduced both P1 findings and the P2 mutations on HEAD `9ded8ea3c9e313fe85167f7c10ee9c9c91250fb0`.
- [x] RED/GREEN: generate concrete per-question reverse, dimensional, integrality, or range verification; reject generic reminder substitutions.
- [x] RED/GREEN: treat `__proto__`, `constructor`, and `toString` as unknown formula keys; validator returns errors instead of throwing.
- [x] RED/GREEN: reject missing/additional variables and formula-card unit/value keys.
- [x] RED/GREEN: reject top-level tolerance, answerDisplay, and prompt display-value drift.
- [x] VERIFY: focused, full, lint, build, artifact, offline, and gap gates.
  - Focused: 16/16 PASS.
  - Full `npm test`: 262/262 PASS.
  - `npm run lint`: PASS (0 errors).
  - `npm run build`: PASS; Sites artifact validated.
  - `npm run validate:artifact`: PASS.
  - Offline build and `tests/offline-artifact.test.mjs`: 1/1 PASS.
  - Gap gate: 1328/1328 `full-v2`, 0 incomplete.
- [x] Additional RED/GREEN: index verification now shows six-digit intermediate values so its displayed square reproduces the displayed product (e.g. `0.146151²×1,000＝21.36`).
- [x] REPORT: wrote `task-1-fix1-report.md` and reviewed the scoped diff.
- [x] COMMIT: `fix: harden structured skill validation`.

## Task 1 fix round 2

- [x] Read `task-1-rereview.md` and reproduced the FR/SR rounding falsehood, fractional-injury claim, and numeric substring prompt bypass on HEAD `4821bf6296b2b1a7d77e43a2ea68890963419c5a`.
- [x] RED/GREEN: FR/SR verification now shows the raw forward calculation, final rounding, canonical answer, and quantified rounding error.
- [x] RED/GREEN: `fr-reverse` rejects a non-integral injury count, and verification cannot bypass the calculator boundary.
- [x] RED/GREEN: prompt text is generated canonically from structured formula variables and validated by full equality; numeric prefix/suffix collisions are rejected.
- [x] VERIFY: focused 19/19, full 265/265, lint, build, artifact validation, offline build/test 1/1, and gap 1328/1328 all exited 0.
- [x] REPORT/COMMIT: wrote `task-1-fix2-report.md`, reviewed scope, and prepared `fix: make skill verification rounding-safe`.

## Task 1 fix round 3

- [x] Read `task-1-rereview2.md` and reproduced the `1.005` calculator/display contradiction plus reverse-SR `0.99`-equals-`1.00` false claim on HEAD `6e846d13c365d4e19135d72a35810e1a4cd8e8d2`.
- [x] RED/GREEN: calculator, generated answer display, and every verification numeric display now share the same canonical rounding/formatting primitive.
- [x] RED/GREEN: exact `.005` and imperfect-binary rounding families assert that verification final displays equal the engine result.
- [x] RED/GREEN: reverse-SR uses the unrounded day result for its forward check, reports its difference and tolerance, and exposes structured metrics independently recomputed by the schema.
- [x] VERIFY: focused 22/22, full 268/268, lint, build, artifact validation, offline build/test 1/1, and gap 1328/1328 all exited 0.
- [x] REPORT/COMMIT: wrote `task-1-fix3-report.md`, reviewed scope, and prepared `fix: unify skill rounding verification`.

## Task 5 local release ledger

- [x] Read Task 5, Global Constraints, the skill design spec, and Task 1–4 implementation/review ledgers; verified linked worktree at start commit `a776bcf`.
- [x] Baseline `npm test`: 318/318 PASS.
- [x] Added `tests/skill-release-gate.test.mjs` with an independent 34-formula arithmetic oracle; it does not call the production calculator, schema validator, calculation-step builder, or selection predicate for expected values.
- [x] RED/diagnosis: the first independent pass exposed the `1.005 ÷ (0.5×0.4)` decimal/binary boundary in the test oracle; traced production's exact-decimal path and corrected the release oracle to recompute directly from displayed decimal strings using independent BigInt rational arithmetic. Focused gate then passed 7/7.
- [x] Locked inventory: seven new domains, exactly 140 new drills, four problem types per domain at 5 each, 390 formula records, 393 verified skill records, three explicit legacy IDs, and globally unique skill IDs.
- [x] Locked per-question completeness and provenance: five structured solution fields, exact registered primary-official grade-A locator, 390/390 displayed-value recomputation, independent final rounding, and answer display parity.
- [x] Proved gate sensitivity with eight mutations: duplicate ID, missing field, placeholder locator, domain drift, displayed-value drift, answer drift, count-preserving type swap, and offline payload truncation.
- [x] Locked online/offline parity: complete 393-record payload, 390 × 7 numeric scoring cases at tolerance boundaries, 390 executed offline six-section renders, presentation maps/sources, and self-contained offline artifact.
- [x] Locked all 135 stage/domain/type states against an independent pool oracle; no enabled zero pool, false 10-question claim, duplicate draw, or out-of-pool selection.
- [x] Strengthened academic release gate: 1,328/1,328 `full-v2`, unique IDs, exact 80-question blueprint, and no `gradable:false`／`excluded-*`／`pending-2026` leak across two edge and 32 seeded RNG runs.
- [x] Fresh local verification: `npm test` 325/325, lint, 1328/1328 strict gap, Sites artifact, offline rebuild, 24/24 focused online/offline/runtime tests, and diff hygiene.
- [x] Report: `task-5-implementer-report.md`.
- [x] Commit: `test: enforce multidomain skill release gate`.
- [ ] Controller preview/device flow; intentionally not executed by Task 5 implementer.
- [ ] Controller deploy; intentionally not executed by Task 5 implementer.

## Final whole-branch lazy-delivery ledger (2026-08-22)

- [x] Added a build-time generator that derives ignored client chunks from the canonical server-side question aggregate; the generated files are recreated before every verified build and are not a second maintained answer source.
- [x] The homepage imports only compact academic/skill counts, selection availability, and the formula catalog. Complete question records are fetched through literal dynamic imports when academic formal/practice, current-law, skill, or wrong-review mode starts.
- [x] Dynamic-loader gates assemble all seven official academic chunks (1,328 records), the formal 80 composition (60 single + 20 multiple), current-law 20, and skill 393; all four skill problem types remain selectable.
- [x] Client bundle regression gates traverse the production manifest's static import graph, enforce less than 500 KB gzip, and reject representative academic/skill/source corpus sentinels from the initial graph.
- [x] Offline remains intentionally self-contained and complete; online/offline result and scoring contracts are unchanged.
- [ ] Controller preview/device QA and deployment remain assigned to the controller; this ledger does not claim them.
