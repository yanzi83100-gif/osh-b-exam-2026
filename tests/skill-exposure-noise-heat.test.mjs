import assert from "node:assert/strict";
import test from "node:test";

import { exposureNoiseHeatQuestions } from "../lib/skill/generators/exposure-noise-heat.mjs";
import {
  calculateFormula,
  formatFormulaVariableValue,
  skillFormulaDefinitions,
} from "../lib/skill/formulas.mjs";
import { validateSkillQuestion } from "../lib/skill/schema.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";
import { questionBankSummary } from "../lib/questions.mjs";
import { recalculateSkillAnswer, skillFormulaQuestions } from "../lib/skill-bank.mjs";

const DOMAINS = ["mixed-exposure", "noise-dose", "wbgt"];
const PROBLEM_TYPES = [
  "direct-substitution",
  "unit-conversion",
  "reverse-unknown",
  "cross-formula-integration",
];

test("three verified domains contribute exactly 20 reproducible drills each", () => {
  assert.equal(exposureNoiseHeatQuestions.length, 60);
  assert.equal(new Set(exposureNoiseHeatQuestions.map(({ id }) => id)).size, 60);
  assert.equal(skillFormulaQuestions.length, 390);

  for (const domain of DOMAINS) {
    const questions = exposureNoiseHeatQuestions.filter((question) => skillFormulaDefinitions[question.formulaKey].domain === domain);
    assert.equal(questions.length, 20, domain);
    for (const problemType of PROBLEM_TYPES) {
      assert.equal(questions.filter((question) => skillFormulaDefinitions[question.formulaKey].problemType === problemType).length, 5, `${domain}/${problemType}`);
    }
  }

  for (const question of exposureNoiseHeatQuestions) {
    const formula = skillFormulaDefinitions[question.formulaKey];
    assert.equal(question.skillDomain, formula.domain, `${question.id}/skillDomain`);
    assert.equal(question.problemType, formula.problemType, `${question.id}/problemType`);
    assert.equal(question.origin, "formula-generated");
    assert.equal(question.status, "verified");
    assert.match(question.versionNote, /自編.*非保密原題/u, question.id);
    assert.equal(recalculateSkillAnswer(question), question.numericAnswer, question.id);
    assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] }, question.id);
    assert.ok(question.formulaCard, question.id);
    assert.ok(question.solutionSteps.length >= 6, question.id);
    assert.ok(question.verification?.metrics?.displayedVariables, question.id);
    assert.ok(question.quickTip.length > 0, question.id);
    assert.ok(question.lossWarning.length > 0, question.id);
  }
  assert.equal(questionBankSummary.skillRecalculable, 390);
});

test("schema rejects count-preserving WBGT type swaps and other metadata drift", () => {
  const mutated = exposureNoiseHeatQuestions.map((question) => structuredClone(question));
  const unit = mutated.find(({ id }) => id === "SG-WBGT-UNIT-001");
  const integrated = mutated.find(({ id }) => id === "SG-WBGT-INT-001");
  [unit.problemType, integrated.problemType] = [integrated.problemType, unit.problemType];

  for (const problemType of PROBLEM_TYPES) {
    assert.equal(
      mutated.filter((question) => question.skillDomain === "wbgt" && question.problemType === problemType).length,
      5,
      `count-preserving/${problemType}`,
    );
  }
  for (const question of [unit, integrated]) {
    const validation = validateSkillQuestion(question, skillSourceRegistry);
    assert.equal(validation.valid, false, question.id);
    assert.match(validation.errors.join(" "), /problemType.*公式定義/u, question.id);
  }

  const domainDrift = structuredClone(exposureNoiseHeatQuestions[0]);
  domainDrift.skillDomain = "noise-dose";
  assert.match(validateSkillQuestion(domainDrift, skillSourceRegistry).errors.join(" "), /skillDomain.*公式定義/u);

  const typeDrift = structuredClone(exposureNoiseHeatQuestions[0]);
  typeDrift.problemType = "reverse-unknown";
  assert.match(validateSkillQuestion(typeDrift, skillSourceRegistry).errors.join(" "), /problemType.*公式定義/u);
});

test("all 60 drills carry canonical question-specific numeric substitution steps", () => {
  const signatures = new Set();
  for (const question of exposureNoiseHeatQuestions) {
    const formula = skillFormulaDefinitions[question.formulaKey];
    const calculationSteps = question.solutionSteps.slice(4, -1);
    const detail = calculationSteps.map((step) => `${step.label}：${step.detail}`).join("；");
    assert.doesNotMatch(detail, /將公式卡顯示的題值逐項代入/u, question.id);
    assert.match(detail, /＝/u, question.id);
    for (const key of Object.keys(formula.variableUnits)) {
      assert.ok(detail.includes(formatFormulaVariableValue(question.variables[key], key)), `${question.id}/${key}`);
    }
    signatures.add(detail);

    const mutation = structuredClone(question);
    mutation.solutionSteps[4].detail += "（遭竄改）";
    assert.equal(validateSkillQuestion(mutation, skillSourceRegistry).valid, false, `${question.id} mutation`);
  }
  assert.equal(signatures.size, 60);
});

test("problem types have independently testable calculation semantics", () => {
  const mixedIntegrated = skillFormulaDefinitions["mixed-exposure-integrated"];
  assert.deepEqual(Object.keys(mixedIntegrated.variableUnits), ["concentration1", "limit1", "percentOfLimit2", "percentOfLimit3"]);
  assert.match(mixedIntegrated.expression, /C₁÷T₁.*÷100/u);

  const wbgtConversion = skillFormulaDefinitions["wbgt-integrated"];
  assert.equal(wbgtConversion.problemType, "unit-conversion");
  assert.deepEqual(Object.keys(wbgtConversion.variableUnits), ["wbgt1C", "time1Minutes", "wbgt2C", "time2Hours"]);

  const wbgtIntegrated = skillFormulaDefinitions["wbgt-time-weighted"];
  assert.equal(wbgtIntegrated.problemType, "cross-formula-integration");
  assert.ok(Object.hasOwn(wbgtIntegrated.variableUnits, "noSolarWetBulbC"));
  assert.ok(Object.hasOwn(wbgtIntegrated.variableUnits, "solarDryBulbC"));

  const wbgtUnitQuestion = exposureNoiseHeatQuestions.find(({ id }) => id === "SG-WBGT-UNIT-001");
  const wbgtIntegratedQuestion = exposureNoiseHeatQuestions.find(({ id }) => id === "SG-WBGT-INT-001");
  assert.match(wbgtUnitQuestion.verification.method, /時間單位/u);
  assert.doesNotMatch(wbgtUnitQuestion.verification.method, /日曬分流/u);
  assert.match(wbgtIntegratedQuestion.verification.method, /日曬分流/u);

  for (const question of exposureNoiseHeatQuestions.filter(({ formulaKey }) => skillFormulaDefinitions[formulaKey].problemType === "cross-formula-integration")) {
    const calculationLabels = question.solutionSteps.slice(4, -1).map(({ label }) => label).join("、");
    assert.match(calculationLabels, /換算|容許時間|WBGT|比值|加總|平均/u, question.id);
    assert.ok(question.solutionSteps.slice(4, -1).length >= 2, question.id);
  }
});

test("mixed exposure uses the Article 9 additive ratio and treats exactly one as not over", () => {
  assert.equal(calculateFormula("mixed-exposure-ratio", {
    concentration1: 25,
    limit1: 50,
    concentration2: 50,
    limit2: 100,
  }), 1);
  assert.equal(calculateFormula("mixed-exposure-percent", {
    percentOfLimit1: 40,
    percentOfLimit2: 35,
  }), 0.75);
  assert.equal(calculateFormula("mixed-exposure-reverse", {
    targetRatio: 1,
    concentration1: 20,
    limit1: 50,
    limit2: 100,
  }), 60);
  assert.equal(calculateFormula("mixed-exposure-integrated", {
    concentration1: 10,
    limit1: 50,
    percentOfLimit2: 30,
    percentOfLimit3: 20,
  }), 0.7);

  const boundary = exposureNoiseHeatQuestions.find((question) => question.id === "SG-MIX-DIR-001");
  assert.equal(boundary.numericAnswer, 1);
  assert.match(boundary.verification.detail, /總和＝1\.000000/u);
  assert.match(boundary.verification.result, /等於1.*未大於1/u);
});

test("mixed exposure rejects zero limits, negative values, and impossible reverse targets", () => {
  assert.throws(() => calculateFormula("mixed-exposure-ratio", {
    concentration1: 1,
    limit1: 0,
    concentration2: 1,
    limit2: 2,
  }), /limit1.*大於 0/u);
  assert.throws(() => calculateFormula("mixed-exposure-ratio", {
    concentration1: -1,
    limit1: 2,
    concentration2: 1,
    limit2: 2,
  }), /不得為負/u);
  assert.throws(() => calculateFormula("mixed-exposure-reverse", {
    targetRatio: 0.2,
    concentration1: 20,
    limit1: 50,
    limit2: 100,
  }), /目標比值.*不得小於/u);
});

test("noise dose applies actual over allowable time, percentage, minutes, reverse, and 5 dB integration", () => {
  assert.equal(calculateFormula("noise-dose-ratio", { actualHours: 2, allowableHours: 4 }), 50);
  assert.equal(calculateFormula("noise-dose-minutes", { actualMinutes: 90, allowableHours: 3 }), 50);
  assert.equal(calculateFormula("noise-dose-reverse", { targetDosePercent: 50, allowableHours: 8 }), 4);
  assert.equal(calculateFormula("noise-dose-integrated", {
    level1Db: 90,
    actual1Hours: 4,
    level2Db: 95,
    actual2Hours: 2,
  }), 100);
});

test("noise reverse consistently answers in hours and verifies the raw value before rounding", () => {
  const formula = skillFormulaDefinitions["noise-dose-reverse"];
  const question = exposureNoiseHeatQuestions.find(({ id }) => id === "SG-NOISE-REV-005");
  assert.equal(formula.resultUnit, "小時");
  assert.equal(question.answerDisplay, "1.01");
  assert.match(question.prompt, /實際暴露時間（小時/u);
  assert.match(question.solutionSteps.at(-1).detail, /1\.01小時/u);
  assert.match(question.explanation, /1\.01小時/u);
  assert.match(question.verification.detail, /未四捨五入.*1\.005000小時/u);
  assert.match(question.verification.detail, /33\.500000%/u);
  assert.doesNotMatch(question.verification.detail, /33\.67.*一致/u);
  assert.ok(Math.abs(question.verification.metrics.rawResult - 1.005) <= Number.EPSILON * 2);
  assert.equal(question.verification.metrics.recomputedDose, 33.5);
  assert.ok(question.verification.metrics.roundingDifference <= formula.tolerance);
});

test("mixed exposure cards use concrete concentration units and reverse answers carry ppm", () => {
  for (const formula of Object.values(skillFormulaDefinitions).filter(({ domain }) => domain === "mixed-exposure")) {
    for (const unit of Object.values(formula.variableUnits)) {
      assert.doesNotMatch(unit, /同[CT]|目標濃度單位/u, formula.key);
    }
  }
  const reverse = skillFormulaDefinitions["mixed-exposure-reverse"];
  assert.equal(reverse.resultUnit, "ppm");
  const question = exposureNoiseHeatQuestions.find(({ id }) => id === "SG-MIX-REV-001");
  assert.match(question.solutionSteps.at(-1).detail, /60\.00ppm/u);
});

test("every noise and WBGT prompt states the official applicability branch", () => {
  for (const question of exposureNoiseHeatQuestions.filter(({ skillDomain }) => skillDomain === "noise-dose")) {
    assert.match(question.prompt, /工作場所因機械設備所發生/u, question.id);
    assert.match(question.prompt, /連續性或間歇性噪音/u, question.id);
  }
  for (const question of exposureNoiseHeatQuestions.filter(({ skillDomain }) => skillDomain === "wbgt")) {
    assert.match(question.prompt, /高溫作業/u, question.id);
  }
});

test("noise dose rejects zero allowable time and dB/time displacement", () => {
  assert.throws(() => calculateFormula("noise-dose-ratio", { actualHours: 2, allowableHours: 0 }), /allowableHours.*大於 0/u);
  assert.throws(() => calculateFormula("noise-dose-minutes", { actualMinutes: 30, allowableHours: 0 }), /allowableHours.*大於 0/u);
  assert.throws(() => calculateFormula("noise-dose-integrated", {
    level1Db: 8,
    actual1Hours: 90,
    level2Db: 95,
    actual2Hours: 2,
  }), /level1Db.*90 至 115/u);
  assert.throws(() => calculateFormula("noise-dose-integrated", {
    level1Db: 90,
    actual1Hours: -1,
    level2Db: 95,
    actual2Hours: 2,
  }), /不得為負/u);
});

test("WBGT branches exactly between no-solar and solar coefficients", () => {
  assert.equal(calculateFormula("wbgt-no-solar", { naturalWetBulbC: 28, globeC: 36 }), 30.4);
  assert.equal(calculateFormula("wbgt-solar", { naturalWetBulbC: 28, globeC: 40, dryBulbC: 34 }), 31);
  assert.equal(calculateFormula("wbgt-reverse-wet-bulb", { wbgtC: 30.4, globeC: 36 }), 28);
  assert.equal(0.7 + 0.3, 1);
  assert.ok(Math.abs(0.7 + 0.2 + 0.1 - 1) < Number.EPSILON);

  const noSolar = exposureNoiseHeatQuestions.find((question) => question.formulaKey === "wbgt-no-solar");
  const solar = exposureNoiseHeatQuestions.find((question) => question.formulaKey === "wbgt-solar");
  assert.match(noSolar.prompt, /戶內或戶外無日曬/u);
  assert.doesNotMatch(noSolar.formulaCard.expression, /乾球/u);
  assert.match(solar.prompt, /戶外有日曬/u);
  assert.match(solar.formulaCard.expression, /0\.1.*乾球/u);
});

test("time-weighted WBGT converts hours to minutes before integrating both official branches", () => {
  assert.equal(calculateFormula("wbgt-time-weighted", {
    noSolarWetBulbC: 28,
    noSolarGlobeC: 36,
    noSolarMinutes: 30,
    solarWetBulbC: 28,
    solarGlobeC: 40,
    solarDryBulbC: 34,
    solarHours: 0.5,
  }), 30.7);
});

test("WBGT unit conversion is separate from branch integration", () => {
  assert.equal(calculateFormula("wbgt-integrated", {
    wbgt1C: 28,
    time1Minutes: 30,
    wbgt2C: 32,
    time2Hours: 0.5,
  }), 30);
});

test("WBGT rejects zero total time and negative temperatures and rounds only at the final decimal boundary", () => {
  assert.throws(() => calculateFormula("wbgt-time-weighted", {
    noSolarWetBulbC: 28,
    noSolarGlobeC: 36,
    noSolarMinutes: 0,
    solarWetBulbC: 28,
    solarGlobeC: 40,
    solarDryBulbC: 34,
    solarHours: 0,
  }), /總暴露時間.*大於 0/u);
  assert.throws(() => calculateFormula("wbgt-no-solar", { naturalWetBulbC: -1, globeC: 36 }), /不得為負/u);
  assert.equal(calculateFormula("wbgt-no-solar", { naturalWetBulbC: 28.05, globeC: 30.05 }), 28.65);
});

test("all new formulas resolve exact current official locators", () => {
  const newDefinitions = Object.values(skillFormulaDefinitions).filter(({ domain }) => DOMAINS.includes(domain));
  assert.equal(newDefinitions.length, 13);
  for (const formula of newDefinitions) {
    assert.ok(formula.sourceRefs.length > 0, formula.key);
    for (const ref of formula.sourceRefs) {
      const source = skillSourceRegistry[ref.sourceId];
      assert.equal(source?.grade, "A", formula.key);
      assert.equal(source?.primaryOfficial, true, formula.key);
      assert.ok(source.locators.includes(ref.locator), formula.key);
      assert.match(source.url, /^https:\/\/(laws\.mol\.gov\.tw|www\.osha\.gov\.tw)\//u, formula.key);
      assert.match(ref.locator, /第(3|9|300)條/u, formula.key);
    }
  }
  assert.match(skillSourceRegistry["mol-occupational-safety-health-facilities-rules"].locators[0], /第300條第1款第1目至第3目/u);
  assert.match(skillSourceRegistry["mol-occupational-safety-health-facilities-rules"].locators[0], /表/u);
});
