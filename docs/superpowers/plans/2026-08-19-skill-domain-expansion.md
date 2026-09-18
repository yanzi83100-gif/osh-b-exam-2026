# Skill Domain Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add at least five source-verified occupational-safety calculation domains with direct, conversion, reverse, and integrated problem types plus step-by-step techniques.

**Architecture:** Replace the single switch-based skill calculator with a formula registry whose evaluators, unit rules, display precision, and source metadata are independently testable. Generate deterministic practice variants from verified templates, then render a shared solution model online and offline.

**Tech Stack:** Node.js 24 ESM, Vinext/React 19, Node test runner, ChatGPT Sites.

**Spec:** `docs/superpowers/specs/2026-08-19-full-explanations-and-skill-expansion-design.md`

## Global Constraints

- A formula domain remains disabled until an official source URL and exact locator are recorded.
- Every enabled domain includes direct, unit-conversion, reverse, and integrated questions.
- Displayed values must reproduce the stored answer; hidden higher-precision inputs cannot contradict the prompt.
- Final rounding occurs only after intermediate calculations.
- Every solution includes known values, formula, units, substitution, result, verification, fast tip, and loss warning.
- Generated questions are labeled source-based self-authored practice, never confidential originals.
- Online and offline scoring use the same evaluator.

## File Map

- Create `lib/skills/formula-registry.mjs`: domain metadata and pure evaluators.
- Create `lib/skills/question-factory.mjs`: deterministic template generation.
- Create `lib/skills/solution.mjs`: structured solution and validation.
- Create `lib/skills/domains/*.mjs`: one focused file per verified domain.
- Modify `lib/skill-bank.mjs`: compatibility exports and combined question bank.
- Create `app/SkillSolutionPanel.tsx`: technique-oriented result rendering.
- Modify `app/ExamApp.tsx`, `app/globals.css`, and `scripts/build-offline.mjs`.
- Create tests for every formula, boundary, domain distribution, and offline parity.

---

### Task 1: Formula Registry and Structured Solution Contract

**Files:**
- Create: `lib/skills/formula-registry.mjs`
- Create: `lib/skills/solution.mjs`
- Create: `tests/skill-formula-registry.test.mjs`
- Modify: `lib/skill-bank.mjs`

**Interfaces:**
- Produces: `registerFormula(definition)`, `evaluateFormula(key, variables)`, `buildSkillSolution(question)`, and `validateSkillQuestion(question)`.
- `FormulaDefinition`: `{ key, domain, enabled, formula, units, precision, sourceRef, evaluate }`.

- [ ] **Step 1: Write failing registry tests with hand-derived answers**

```js
test("evaluates existing FR through the registry", () => {
  assert.equal(evaluateFormula("fr", { injuries: 5, hours: 2_500_000 }), 2);
});

test("rejects an enabled formula without an official locator", () => {
  assert.throws(() => registerFormula({
    key: "bad", enabled: true, sourceRef: { url: "https://www.osha.gov.tw/" }, evaluate: () => 1,
  }), /source locator/);
});
```

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/skill-formula-registry.test.mjs`

Expected: FAIL because the registry does not exist.

- [ ] **Step 3: Implement registration, evaluation, rounding, and validation**

Registry evaluation returns the unrounded raw value plus a display result rounded by the registered precision. `buildSkillSolution` must preserve both so the UI can show correct intermediate work.

- [ ] **Step 4: Migrate FR, SR, combined index, and reverse formulas**

Keep existing IDs and public exports. Replace the switch in `recalculateSkillAnswer` with `evaluateFormula(question.formulaKey, question.variables).answer`.

- [ ] **Step 5: Run old and new tests**

Run: `node --test tests/skill-formula-registry.test.mjs tests/skill-bank.test.mjs`

Expected: PASS; all existing 253 questions retain identical answers.

- [ ] **Step 6: Commit**

```bash
git add lib/skills lib/skill-bank.mjs tests/skill-formula-registry.test.mjs
git commit -m "refactor: add verified skill formula registry"
```

### Task 2: Deterministic Four-Type Question Factory

**Files:**
- Create: `lib/skills/question-factory.mjs`
- Create: `tests/skill-question-factory.test.mjs`

**Interfaces:**
- Consumes: a verified formula definition and literal variant inputs.
- Produces: `createDomainQuestions({ domain, templates, variants }) -> SkillQuestion[]`.

- [ ] **Step 1: Write failing factory tests**

Assert that one domain produces all four `problemType` values: `direct`, `conversion`, `reverse`, `integrated`; IDs are unique; displayed variables reproduce `numericAnswer`; and the generated solution contains all eight required sections.

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/skill-question-factory.test.mjs`

Expected: FAIL because the factory does not exist.

- [ ] **Step 3: Implement literal-variant generation**

```js
export function createDomainQuestions({ domain, templates, variants }) {
  return variants.map((variables, index) => {
    const template = templates[index % templates.length];
    const evaluated = evaluateFormula(template.formulaKey, variables);
    return {
      id: `${domain}-${template.problemType}-${String(index + 1).padStart(3, "0")}`,
      domain,
      problemType: template.problemType,
      formulaKey: template.formulaKey,
      variables,
      numericAnswer: evaluated.answer,
      answerDisplay: evaluated.display,
      solution: template.buildSolution(variables, evaluated),
      origin: "formula-generated",
      status: "verified",
    };
  });
}
```

- [ ] **Step 4: Run tests and verify GREEN**

Run: `node --test tests/skill-question-factory.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/skills/question-factory.mjs tests/skill-question-factory.test.mjs
git commit -m "feat: generate four-type skill question sets"
```

### Task 3: Mixed Exposure and Concentration Domains

**Files:**
- Create: `lib/skills/domains/mixed-exposure.mjs`
- Create: `lib/skills/domains/concentration.mjs`
- Create: `tests/skill-exposure-concentration.test.mjs`

**Interfaces:**
- Produces formula keys for additive mixed exposure and explicitly conditioned concentration conversions.
- Adds at least 40 verified questions per domain, balanced across four problem types.

- [ ] **Step 1: Verify and register official sources before enabling**

Record the exact official document URL, formula/table locator, temperature/pressure assumptions, units, and checked date. Registration remains `enabled: false` until every field is present.

- [ ] **Step 2: Write failing hand-calculated fixtures**

Use literal examples such as an additive exposure ratio where `0.5/1 + 25/50 = 1.0`. Include zero concentration, limit boundary, ppm/mg·m⁻³ condition, reverse unknown, and rounding boundary cases.

- [ ] **Step 3: Run tests and verify RED**

Run: `node --test tests/skill-exposure-concentration.test.mjs`

Expected: FAIL because the domains are not registered.

- [ ] **Step 4: Implement evaluators, templates, and structured techniques**

Fast tips must tell the learner to normalize units before summing ratios and to write temperature/pressure assumptions beside gas conversions. Loss warnings identify numerator/denominator reversal and invalid cross-unit addition.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/skill-exposure-concentration.test.mjs tests/skill-bank.test.mjs`

Expected: PASS; both domains have four problem types and reproducible answers.

- [ ] **Step 6: Commit**

```bash
git add lib/skills/domains/mixed-exposure.mjs lib/skills/domains/concentration.mjs tests/skill-exposure-concentration.test.mjs
git commit -m "feat: add exposure and concentration calculations"
```

### Task 4: Noise Exposure Domain

**Files:**
- Create: `lib/skills/domains/noise.mjs`
- Create: `tests/skill-noise.test.mjs`

**Interfaces:**
- Produces source-verified noise formula keys and at least 40 questions across all four problem types.

- [ ] **Step 1: Lock the current Taiwanese official rule**

Record the exact table/formula locator, exchange rate, reference duration, applicability, and effective version. Do not reuse a foreign OSHA/NIOSH formula when the Taiwanese rule differs.

- [ ] **Step 2: Write failing literal fixtures**

Include reference-level duration, one exchange-step increase, multiple-duration dose sum, reverse permissible time, and a case exactly on the allowed boundary.

- [ ] **Step 3: Run tests and verify RED**

Run: `node --test tests/skill-noise.test.mjs`

Expected: FAIL because the noise evaluator is absent.

- [ ] **Step 4: Implement evaluator and solution techniques**

The solution identifies which table/formula applies, converts minutes/hours before summing, preserves fractional dose, and checks that higher level never yields longer permissible time.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/skill-noise.test.mjs tests/skill-bank.test.mjs`

Expected: PASS and 40+ reproducible noise questions.

- [ ] **Step 6: Commit**

```bash
git add lib/skills/domains/noise.mjs tests/skill-noise.test.mjs
git commit -m "feat: add verified noise exposure calculations"
```

### Task 5: WBGT Heat Domain

**Files:**
- Create: `lib/skills/domains/wbgt.mjs`
- Create: `tests/skill-wbgt.test.mjs`

**Interfaces:**
- Produces indoor/no-solar and outdoor/solar WBGT formula keys plus 40+ balanced questions.

- [ ] **Step 1: Record official formula locators and applicability**

The registry distinguishes natural wet-bulb, globe, and dry-bulb temperatures and prevents use of the solar formula for an indoor/no-solar prompt.

- [ ] **Step 2: Write failing literal fixtures**

Hand-calculate at least one no-solar weighted result, one solar weighted result, one reverse unknown temperature, one unit/label trap, and one rounding boundary.

- [ ] **Step 3: Run tests and verify RED**

Run: `node --test tests/skill-wbgt.test.mjs`

Expected: FAIL because WBGT formulas are absent.

- [ ] **Step 4: Implement formulas and scenario guard**

Reject a question whose `scenario` and `formulaKey` disagree. Fast tips instruct learners to identify solar load before copying coefficients and verify coefficient sum equals 1.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/skill-wbgt.test.mjs tests/skill-bank.test.mjs`

Expected: PASS and both scenarios represented.

- [ ] **Step 6: Commit**

```bash
git add lib/skills/domains/wbgt.mjs tests/skill-wbgt.test.mjs
git commit -m "feat: add WBGT calculation training"
```

### Task 6: General and Local Ventilation Domains

**Files:**
- Create: `lib/skills/domains/general-ventilation.mjs`
- Create: `lib/skills/domains/local-exhaust.mjs`
- Create: `tests/skill-ventilation.test.mjs`

**Interfaces:**
- Produces dilution/general-ventilation and `Q = V × A` local-exhaust keys, each with 40+ balanced questions.

- [ ] **Step 1: Record official source, assumptions, and units**

For dilution calculations, record generation-rate, concentration, safety-factor, density, and time-unit assumptions used by the official reference. For local exhaust, record the exact relation and area/velocity units.

- [ ] **Step 2: Write failing hand-calculated tests**

Fixtures cover direct airflow, reverse area, reverse velocity, circular/rectangular area conversion, minute/second conversion, and an invalid zero-area case.

- [ ] **Step 3: Run tests and verify RED**

Run: `node --test tests/skill-ventilation.test.mjs`

Expected: FAIL because ventilation formulas are absent.

- [ ] **Step 4: Implement evaluators and guards**

Reject non-positive area/time and unit-mismatched variables. Solutions show area conversion separately before airflow substitution. Verification compares the reverse-calculated original variable.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/skill-ventilation.test.mjs tests/skill-bank.test.mjs`

Expected: PASS and 80+ reproducible ventilation questions.

- [ ] **Step 6: Commit**

```bash
git add lib/skills/domains/general-ventilation.mjs lib/skills/domains/local-exhaust.mjs tests/skill-ventilation.test.mjs
git commit -m "feat: add general and local ventilation calculations"
```

### Task 7: Skill Bank Composition and Domain Selection

**Files:**
- Modify: `lib/skill-bank.mjs`
- Modify: `lib/exam-logic.mjs`
- Create: `tests/skill-domain-composition.test.mjs`

**Interfaces:**
- Produces: `selectSkillPractice(questions, { domains, problemTypes, limit, random })`.

- [ ] **Step 1: Write failing distribution tests**

Assert that an integrated 20-question set includes every enabled domain, contains at least one conversion and one reverse problem, uses unique IDs, and never selects a disabled/unverified formula.

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test tests/skill-domain-composition.test.mjs`

Expected: FAIL because selection is currently a plain random slice.

- [ ] **Step 3: Implement balanced domain selection**

Select one question per requested domain first, then one per required problem type, then fill remaining slots from the eligible shuffled pool. Throw an explicit error when the requested coverage cannot be satisfied.

- [ ] **Step 4: Update summary counts**

Expose total questions, enabled domains, four-type coverage, and source-check date through `questionBankSummary` without hard-coded UI numbers.

- [ ] **Step 5: Run tests and verify GREEN**

Run: `node --test tests/skill-domain-composition.test.mjs tests/exam-logic.test.mjs tests/skill-bank.test.mjs`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add lib/skill-bank.mjs lib/exam-logic.mjs tests/skill-domain-composition.test.mjs
git commit -m "feat: balance skill practice by domain and problem type"
```

### Task 8: Technique-Oriented Skill Result UI and Offline Parity

**Files:**
- Create: `app/SkillSolutionPanel.tsx`
- Modify: `app/ExamApp.tsx`
- Modify: `app/globals.css`
- Modify: `scripts/build-offline.mjs`
- Modify: `tests/rendered-html.test.mjs`
- Modify: `tests/offline-artifact.test.mjs`

**Interfaces:**
- Consumes: `question.solution` structured by Task 1.
- Produces: identical online/offline sections for known values, formula, unit conversion, substitution, result, verification, fast tip, and loss warning.

- [ ] **Step 1: Write failing semantic-output tests**

Assert the result output contains `已知與所求`, `單位換算`, `公式代入`, `驗算`, `快解提示`, and `失分警報`. Assert all enabled domain names appear on the home formula dashboard.

- [ ] **Step 2: Run tests and verify RED**

Run: `npm run build && node --test tests/rendered-html.test.mjs tests/offline-artifact.test.mjs`

Expected: FAIL because the current result uses one flat explanation paragraph.

- [ ] **Step 3: Implement `SkillSolutionPanel`**

Use semantic sections and ordered steps. Put formula symbols in `<code>`, preserve readable Traditional Chinese labels, and use native details disclosure for long verification/trap content.

- [ ] **Step 4: Add domain and problem-type controls**

Allow learners to select one domain, several domains, or integrated practice, and filter by direct/conversion/reverse/integrated. Default remains integrated balanced practice.

- [ ] **Step 5: Update offline generator**

Use the same bank and evaluator. Add domain selection and structured solution rendering without external dependencies.

- [ ] **Step 6: Run full tests**

Run: `npm run lint && npm test`

Expected: PASS, including offline script compilation and formula recomputation.

- [ ] **Step 7: Commit**

```bash
git add app/SkillSolutionPanel.tsx app/ExamApp.tsx app/globals.css scripts/build-offline.mjs tests/rendered-html.test.mjs tests/offline-artifact.test.mjs
git commit -m "feat: add skill techniques and domain controls"
```

### Task 9: Final Skill Audit and Checkpoint

**Files:**
- Create: `tests/skill-release-gate.test.mjs`
- Modify: `docs/superpowers/plans/2026-08-19-skill-domain-expansion.md`

**Interfaces:**
- Consumes: all enabled formulas, generated questions, UI renderer, and offline artifact.
- Produces: a release gate covering at least five new verified domains.

- [ ] **Step 1: Write the release-gate test before the last domain is complete**

```js
test("skill release has five new verified domains with four problem types", () => {
  const newDomains = enabledDomains.filter((domain) => domain !== "injury-statistics");
  assert.ok(newDomains.length >= 5);
  for (const domain of newDomains) {
    assert.deepEqual([...new Set(skillQuestions.filter((q) => q.domain === domain).map((q) => q.problemType))].sort(),
      ["conversion", "direct", "integrated", "reverse"]);
  }
});
```

- [ ] **Step 2: Run complete validation**

Run: `npm run lint && npm test`

Expected: all tests PASS; every question recomputes its answer and every enabled formula resolves an official source locator.

- [ ] **Step 3: Exercise agent preview**

Complete one direct, one conversion, one reverse, and one integrated question from different domains; submit and inspect all technique sections on desktop and mobile layouts.

- [ ] **Step 4: Checkpoint and verify deployment**

Run the Sites checkpoint command, monitor its immutable deployment to terminal status, and make the required direct main-agent deployment-status call before reporting the URL.

- [ ] **Step 5: Commit plan completion markers**

```bash
git add tests/skill-release-gate.test.mjs docs/superpowers/plans/2026-08-19-skill-domain-expansion.md
git commit -m "test: enforce skill-domain release quality"
```
