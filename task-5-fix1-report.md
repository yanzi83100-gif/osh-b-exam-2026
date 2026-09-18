# Task 5 Fix Round 1 Report

## Outcome

The release gate now executes the learner-visible six-section presentation contract used by the online `SkillSolutionPanel`, and compares it with the same self-contained model executed inside the generated offline artifact. It also independently audits learner-visible formula values, prompt values, formula-specific official locators, and tolerance metadata.

No preview, deploy, push, or merge was performed. The controller preview/device-flow and deploy gates remain open.

## P1: online/offline six-section binding

- Added `buildSkillSolutionModel()` in `lib/skill/presentation.mjs` as the single pure presentation contract.
- Online React renders the summary and all six ordered sections exclusively from that model.
- The offline builder serializes the same self-contained function into the single-file runtime and renders its DOM from the model.
- An independent test oracle validates all 390 formula questions: ordered section keys and headings; formula title, expression, variables, units, and answer; solution steps; verification method/detail/result; quick tip; loss warning; and official title/URL/locator.
- The online and executed-offline render-model JSON is identical for all 390 formula questions.
- Exact mutations for section swap, quick-tip/warning wrong-field binding, missing displayed answer, missing locator, and missing section all fail the release gate.

## P2: independent corpus audit

- The release oracle does not call the production calculator or schema validator.
- It independently checks `formulaCard` variables and units against calculation inputs and the registered formula definition.
- Every displayed calculation variable must also appear as an isolated learner-visible numeric token in the prompt.
- A hard-coded 34-formula source oracle requires the exact formula-appropriate source ID and locator, including the two-source integrated concentration case.
- Definition, question, and formula-card precision/tolerance are all checked against the independent numeric oracle.
- The review's exact mutations now return errors: `SG-VENT-DIR-001.formulaCard.variables.flowM3Min = 999`, `SG-FR-001` FR locator replaced by the SR locator, and `SG-VENT-DIR-001.tolerance = 999`. A learner-visible prompt value drift is covered as well.

## TDD evidence

- RED P2: the formula-card mutation initially produced no release-oracle error.
- GREEN P2: all exact field-level mutations are rejected while the 390-question corpus remains clean.
- RED P1: the focused release test failed with `ERR_MODULE_NOT_FOUND` before the shared presentation helper existed.
- GREEN P1: all 390 online models pass the independent presentation oracle and match the executed offline runtime; all five presentation mutation classes fail as required.

## Verification

- `npm run lint`: PASS.
- `npm test`: PASS, 327/327, including a fresh production build.
- Strict explanation gap: PASS, 1328/1328 `full-v2`, 0 incomplete.
- Sites artifact validator and standalone offline rebuild: PASS.
- Focused Task 5 P1/P2 gate: PASS, 7/7.
- Focused offline/rendered/question/release/selection suite: PASS, 22/22.
- `git diff --check`: PASS.
- Existing non-fatal npm proxy, Vinext route-classification, and large-chunk warnings remain unchanged.
