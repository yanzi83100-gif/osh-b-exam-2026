# Task 2 Fix Round 2 Report

## Outcome

The release gate now binds each generated question's mutable classification metadata to the canonical formula registry. `validateSkillQuestion()` rejects any `skillDomain` or `problemType` that is missing or differs from the selected `formulaKey` definition.

Coverage for the 60 Task 2 questions is derived from `skillFormulaDefinitions[question.formulaKey].domain` and `.problemType`, rather than trusting the question's top-level labels. The existing substantive semantic assertions remain tied to the formula definition as well.

## TDD evidence

- RED: swapping only `problemType` between `SG-WBGT-UNIT-001` and `SG-WBGT-INT-001` preserved all four published WBGT counts at 5/5/5/5, and both mutated questions remained schema-valid.
- GREEN: the same count-preserving swap is rejected for both questions with a `problemType`/formula-definition mismatch.
- Additional mutations verify rejection of wrong or missing `skillDomain`, wrong or missing `problemType`, and direct-question domain/type drift.
- The shared schema fixture now carries canonical classification metadata, and formula-contract coverage requires every registered formula to declare a non-empty domain and problem type.

## Acceptance contract

For every formula-generated question:

```text
question.skillDomain == skillFormulaDefinitions[question.formulaKey].domain
question.problemType == skillFormulaDefinitions[question.formulaKey].problemType
```

The Task 2 20-per-domain and 5-per-type release counts are computed from the right-hand canonical values. A label-only mutation can therefore neither change substantive coverage nor pass schema validation.

## Verification

- Focused: `node --test tests/skill-schema.test.mjs tests/skill-exposure-noise-heat.test.mjs tests/skill-bank.test.mjs` — 45/45 passed.
- Full/build: `npm test` — 292/292 passed, including regenerated online and offline artifacts.
- Lint: `npm run lint` — passed.
- Artifact: `npm run validate:artifact` — passed.
- Offline/parity: `node --test tests/offline-artifact.test.mjs tests/question-bank.test.mjs` — 8/8 passed.
- Gap: `node scripts/report-explanation-gaps.mjs --require-complete` — 1328/1328 full-v2, 0 incomplete.
- Diff hygiene: `git diff --check` — passed.

## Concerns

- None specific to the Task 2 classification contract. Pre-existing Vinext build warnings remain non-fatal.
