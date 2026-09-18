import assert from "node:assert/strict";
import test from "node:test";

import { validateSkillQuestion } from "../lib/skill/schema.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";
import {
  buildFormulaPrompt,
  buildFormulaVerification,
  calculateFormula,
  formatFormulaValue,
  roundFormulaValue,
  skillFormulaDefinitions,
} from "../lib/skill/formulas.mjs";
import { skillFormulaQuestions } from "../lib/skill-bank.mjs";

const validQuestion = () => ({
  id: "SCHEMA-001",
  formulaKey: "fr",
  skillDomain: "occupational-injury-statistics",
  problemType: "direct-substitution",
  prompt: "某事業單位失能傷害次數為3人次，總經歷工時為500,000小時。求失能傷害頻率 FR（取至小數點後2位）。",
  variables: { injuries: 3, hours: 500_000 },
  numericAnswer: 6,
  answerDisplay: "6.00",
  tolerance: 0.005,
  formulaCard: {
    title: "失能傷害頻率 FR",
    expression: "FR＝失能傷害次數×1,000,000÷總經歷工時",
    variableUnits: { injuries: "人次", hours: "小時" },
    variables: { injuries: 3, hours: 500_000 },
    precision: 2,
    tolerance: 0.005,
  },
  solutionSteps: [
    { label: "圈出所求", detail: "求 FR。" },
    { label: "公式代入", detail: "3×1,000,000÷500,000＝6。" },
  ],
  verification: {
    method: "正向重算與四捨五入檢查",
    detail: "正向重算（未四捨五入）：3×1,000,000÷500,000＝6.000000；最後取2位為6.00，與標準答案6.00一致；四捨五入誤差＝0.000000。",
    result: "四捨五入一致",
    metrics: {
      displayedVariables: { injuries: "3", hours: "500,000" },
    },
  },
  quickTip: "先約分工時與一百萬。",
  lossWarning: "不可漏乘 1,000,000。",
  sourceRefs: [{
    sourceId: "osha-occupational-injury-statistics",
    locator: "各行業總合傷害指數表附註：失能傷害頻率（FR）公式",
  }],
});

function calculatedQuestion(formulaKey, variables) {
  const formula = skillFormulaDefinitions[formulaKey];
  const numericAnswer = calculateFormula(formulaKey, variables);
  const question = validQuestion();
  question.formulaKey = formulaKey;
  question.skillDomain = formula.domain;
  question.problemType = formula.problemType;
  question.variables = { ...variables };
  question.numericAnswer = numericAnswer;
  question.answerDisplay = formatFormulaValue(numericAnswer, formula.precision);
  question.tolerance = formula.tolerance;
  question.formulaCard = {
    title: formula.title,
    expression: formula.expression,
    variableUnits: { ...formula.variableUnits },
    variables: { ...variables },
    precision: formula.precision,
    tolerance: formula.tolerance,
  };
  question.prompt = buildFormulaPrompt(formulaKey, variables);
  question.verification = buildFormulaVerification(formulaKey, variables, numericAnswer);
  question.sourceRefs = formula.sourceRefs.map((sourceRef) => ({ ...sourceRef }));
  return question;
}

test("the five migrated formulas keep their established numeric answers", () => {
  assert.equal(calculateFormula("fr", { injuries: 3, hours: 500_000 }), 6);
  assert.equal(calculateFormula("sr", { lostDays: 13, hours: 500_000 }), 26);
  assert.equal(calculateFormula("index", { fr: 2.6, sr: 40 }), 0.32);
  assert.equal(calculateFormula("fr-reverse", { fr: 6, hours: 500_000 }), 3);
  assert.equal(calculateFormula("sr-reverse", { sr: 26, hours: 500_000 }), 13);
});

test("formula definitions expose the complete calculation contract", () => {
  assert.equal(Object.keys(skillFormulaDefinitions).length, 34);
  for (const [key, definition] of Object.entries(skillFormulaDefinitions)) {
    assert.equal(definition.key, key);
    assert.ok(definition.domain.length > 0, key);
    assert.ok(definition.problemType.length > 0, key);
    assert.ok(definition.title.length > 0, key);
    assert.ok(definition.expression.length > 0, key);
    assert.ok(Object.keys(definition.variableUnits).length > 0, key);
    assert.equal(definition.precision, 2, key);
    assert.equal(definition.tolerance, 0.005, key);
    assert.ok(definition.sourceRefs.length > 0, key);
    assert.equal(typeof definition.calculate, "function", key);
  }
});

test("calculateFormula is pure and rejects unknown, non-finite, negative, and zero-denominator inputs", () => {
  const variables = { injuries: 3, hours: 500_000 };
  const snapshot = structuredClone(variables);
  assert.equal(calculateFormula("fr", variables), 6);
  assert.deepEqual(variables, snapshot);

  assert.throws(() => calculateFormula("missing", variables), /未知術科公式/u);
  assert.throws(() => calculateFormula("fr", { injuries: Number.POSITIVE_INFINITY, hours: 500_000 }), /有限數值/u);
  assert.throws(() => calculateFormula("fr", { injuries: -1, hours: 500_000 }), /不得為負/u);
  assert.throws(() => calculateFormula("fr", { injuries: 1, hours: 0 }), /必須大於 0/u);
  assert.throws(() => calculateFormula("sr", { lostDays: 1, hours: 0 }), /必須大於 0/u);
  assert.throws(() => calculateFormula("fr-reverse", { fr: 1, hours: 0 }), /必須大於 0/u);
  assert.throws(() => calculateFormula("index", { fr: -1, sr: 10 }), /不得為負/u);
});

test("prototype-inherited names are unknown formulas and never make validation throw", () => {
  for (const formulaKey of ["__proto__", "constructor", "toString"]) {
    assert.throws(() => calculateFormula(formulaKey, {}), /未知術科公式/u, formulaKey);
    const question = validQuestion();
    question.formulaKey = formulaKey;
    let validation;
    assert.doesNotThrow(() => {
      validation = validateSkillQuestion(question, skillSourceRegistry);
    }, formulaKey);
    assert.equal(validation.valid, false, formulaKey);
    assert.match(validation.errors.join(" "), /未知 formulaKey/u, formulaKey);
  }
});

test("calculateFormula accepts meaningful zero numerators and rounds only the final result", () => {
  assert.equal(calculateFormula("fr", { injuries: 0, hours: 500_000 }), 0);
  assert.equal(calculateFormula("index", { fr: 0, sr: 10 }), 0);
  assert.equal(calculateFormula("fr", { injuries: 1, hours: 6_000_000 }), 0.17);
  assert.equal(calculateFormula("index", { fr: 2.555, sr: 40.005 }), 0.32);
});

test("calculateFormula rejects missing and additional variable keys", () => {
  assert.throws(() => calculateFormula("fr", { hours: 500_000 }), /variables.*injuries/u);
  assert.throws(() => calculateFormula("fr", { injuries: 3, hours: 500_000, extra: 1 }), /variables.*extra/u);
});

test("validateSkillQuestion accepts a fully structured and reproducible drill", () => {
  assert.deepEqual(validateSkillQuestion(validQuestion(), skillSourceRegistry), { valid: true, errors: [] });
});

test("validateSkillQuestion rejects domain and problem-type drift from formulaKey", () => {
  const wrongDomain = validQuestion();
  wrongDomain.skillDomain = "noise-dose";
  assert.match(validateSkillQuestion(wrongDomain, skillSourceRegistry).errors.join(" "), /skillDomain.*公式定義/u);

  const wrongType = validQuestion();
  wrongType.problemType = "reverse-unknown";
  assert.match(validateSkillQuestion(wrongType, skillSourceRegistry).errors.join(" "), /problemType.*公式定義/u);

  const missingDomain = validQuestion();
  delete missingDomain.skillDomain;
  assert.match(validateSkillQuestion(missingDomain, skillSourceRegistry).errors.join(" "), /skillDomain.*公式定義/u);

  const missingType = validQuestion();
  delete missingType.problemType;
  assert.match(validateSkillQuestion(missingType, skillSourceRegistry).errors.join(" "), /problemType.*公式定義/u);
});

test("validateSkillQuestion rejects each missing solution section", () => {
  for (const field of ["formulaCard", "solutionSteps", "verification", "quickTip", "lossWarning"]) {
    const question = validQuestion();
    delete question[field];
    const result = validateSkillQuestion(question, skillSourceRegistry);
    assert.equal(result.valid, false, field);
    assert.ok(result.errors.some((error) => error.includes(field)), `${field}: ${result.errors.join(" | ")}`);
  }
});

test("validateSkillQuestion rejects unknown formulas, non-finite answers, and unreproducible displayed values", () => {
  const unknownFormula = validQuestion();
  unknownFormula.formulaKey = "missing";
  assert.match(validateSkillQuestion(unknownFormula, skillSourceRegistry).errors.join(" "), /未知 formulaKey/u);

  const nonFiniteAnswer = validQuestion();
  nonFiniteAnswer.numericAnswer = Number.NaN;
  assert.match(validateSkillQuestion(nonFiniteAnswer, skillSourceRegistry).errors.join(" "), /numericAnswer 必須為有限數值/u);

  const wrongAnswer = validQuestion();
  wrongAnswer.numericAnswer = 6.004;
  assert.match(validateSkillQuestion(wrongAnswer, skillSourceRegistry).errors.join(" "), /無法由 variables 重新計算/u);

  const hiddenPrecision = validQuestion();
  hiddenPrecision.formulaCard.variables.injuries = 3.004;
  assert.match(validateSkillQuestion(hiddenPrecision, skillSourceRegistry).errors.join(" "), /顯示變數.*不一致/u);
});

test("validateSkillQuestion rejects invalid calculations and missing or unregistered official locators", () => {
  const divideByZero = validQuestion();
  divideByZero.variables.hours = 0;
  divideByZero.formulaCard.variables.hours = 0;
  assert.match(validateSkillQuestion(divideByZero, skillSourceRegistry).errors.join(" "), /無法計算/u);

  const missingLocator = validQuestion();
  delete missingLocator.sourceRefs[0].locator;
  assert.match(validateSkillQuestion(missingLocator, skillSourceRegistry).errors.join(" "), /locator/u);

  const vagueLocator = validQuestion();
  vagueLocator.sourceRefs[0].locator = "附註";
  assert.match(validateSkillQuestion(vagueLocator, skillSourceRegistry).errors.join(" "), /精確 locator/u);

  const unregisteredLocator = validQuestion();
  unregisteredLocator.sourceRefs[0].locator = "第 999 頁虛構公式";
  assert.match(validateSkillQuestion(unregisteredLocator, skillSourceRegistry).errors.join(" "), /未登錄/u);

  const unknownSource = validQuestion();
  unknownSource.sourceRefs[0].sourceId = "missing-source";
  assert.match(validateSkillQuestion(unknownSource, skillSourceRegistry).errors.join(" "), /未登錄官方來源/u);
});

test("validateSkillQuestion rejects missing or additional calculation and formula-card keys", () => {
  const mutations = [
    ["variables missing", (question) => delete question.variables.injuries],
    ["variables extra", (question) => { question.variables.extra = 1; }],
    ["formulaCard.variables missing", (question) => delete question.formulaCard.variables.injuries],
    ["formulaCard.variables extra", (question) => { question.formulaCard.variables.extra = 1; }],
    ["formulaCard.variableUnits missing", (question) => delete question.formulaCard.variableUnits.injuries],
    ["formulaCard.variableUnits extra", (question) => { question.formulaCard.variableUnits.extra = "kg"; }],
  ];
  for (const [name, mutate] of mutations) {
    const question = validQuestion();
    mutate(question);
    const validation = validateSkillQuestion(question, skillSourceRegistry);
    assert.equal(validation.valid, false, name);
    assert.match(validation.errors.join(" "), /欄位.*不一致/u, name);
  }
});

test("validateSkillQuestion rejects tolerance, answer display, and prompt display drift", () => {
  const toleranceDrift = validQuestion();
  toleranceDrift.tolerance = 999;
  assert.match(validateSkillQuestion(toleranceDrift, skillSourceRegistry).errors.join(" "), /tolerance.*公式定義/u);

  const answerDrift = validQuestion();
  answerDrift.answerDisplay = "999.00";
  assert.match(validateSkillQuestion(answerDrift, skillSourceRegistry).errors.join(" "), /answerDisplay/u);

  const promptDrift = validQuestion();
  promptDrift.prompt = "某事業單位失能傷害次數為999人次。";
  assert.match(validateSkillQuestion(promptDrift, skillSourceRegistry).errors.join(" "), /prompt.*結構化顯示/u);
});

test("FR and SR verification states the raw value and rounding error instead of false reverse equality", () => {
  for (const [formulaKey, numeratorKey, numeratorLabel] of [
    ["fr", "injuries", "1"],
    ["sr", "lostDays", "1"],
  ]) {
    const question = validQuestion();
    const variables = { [numeratorKey]: 1, hours: 6_000_000 };
    question.formulaKey = formulaKey;
    question.variables = variables;
    question.numericAnswer = 0.17;
    question.answerDisplay = "0.17";
    question.tolerance = skillFormulaDefinitions[formulaKey].tolerance;
    question.formulaCard = {
      title: skillFormulaDefinitions[formulaKey].title,
      expression: skillFormulaDefinitions[formulaKey].expression,
      variableUnits: { ...skillFormulaDefinitions[formulaKey].variableUnits },
      variables: { ...variables },
      precision: 2,
      tolerance: skillFormulaDefinitions[formulaKey].tolerance,
    };
    question.prompt = formulaKey === "fr"
      ? "某事業單位失能傷害次數為1人次，總經歷工時為6,000,000小時。求失能傷害頻率 FR（取至小數點後2位）。"
      : "某事業單位總損失工作日數為1日，總經歷工時為6,000,000小時。求失能傷害嚴重率 SR（取至小數點後2位）。";
    question.verification = buildFormulaVerification(formulaKey, variables, 0.17);
    question.sourceRefs = skillFormulaDefinitions[formulaKey].sourceRefs.map((sourceRef) => ({ ...sourceRef }));

    assert.match(question.verification.detail, new RegExp(`${numeratorLabel}×1,000,000÷6,000,000＝0\\.166667`, "u"));
    assert.match(question.verification.detail, /最後取2位為0\.17.*誤差＝0\.003333/u);
    assert.doesNotMatch(question.verification.detail, /1\.02.*題給 1.*一致/u);
    assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] });

    question.verification = {
      method: "反算與量綱",
      detail: "反算：0.17×6,000,000÷1,000,000＝1.02，與題給 1 一致。",
      result: "一致",
    };
    assert.match(validateSkillQuestion(question, skillSourceRegistry).errors.join(" "), /verification.*題值/u);
  }
});

test("reverse FR rejects a fractional injury count instead of claiming it is an integer", () => {
  const variables = { fr: 1, hours: 500_000 };
  assert.throws(() => calculateFormula("fr-reverse", variables), /傷害次數.*整數/u);
  assert.throws(() => buildFormulaVerification("fr-reverse", variables, 0.5), /傷害次數.*整數/u);

  const question = validQuestion();
  question.formulaKey = "fr-reverse";
  question.variables = variables;
  question.numericAnswer = 0.5;
  question.answerDisplay = "0.50";
  question.formulaCard = {
    title: skillFormulaDefinitions["fr-reverse"].title,
    expression: skillFormulaDefinitions["fr-reverse"].expression,
    variableUnits: { ...skillFormulaDefinitions["fr-reverse"].variableUnits },
    variables: { ...variables },
    precision: 2,
    tolerance: skillFormulaDefinitions["fr-reverse"].tolerance,
  };
  question.prompt = "某事業單位 FR＝1.00，總經歷工時為500,000小時。反求失能傷害次數。";
  question.verification = {
    method: "代回原式與整數檢查",
    detail: "代回原式後相符；傷害次數 0.50 人次為非負整數。",
    result: "一致",
  };
  question.sourceRefs = skillFormulaDefinitions["fr-reverse"].sourceRefs.map((sourceRef) => ({ ...sourceRef }));

  const validation = validateSkillQuestion(question, skillSourceRegistry);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(" "), /傷害次數.*整數/u);
});

test("prompt validation rejects numeric prefix and suffix collisions", () => {
  const question = structuredClone(skillFormulaQuestions.find((item) => item.id === "SG-FR-001"));
  question.prompt = "某事業單位失能傷害次數為9991人次，總經歷工時為1,500,000小時。求失能傷害頻率 FR（取至小數點後2位）。";
  const validation = validateSkillQuestion(question, skillSourceRegistry);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(" "), /prompt.*結構化顯示/u);
});

test("canonical prompt decimals round-trip across tiny, fractional, grouped, and scientific inputs", () => {
  const cases = [
    [0.0001, "0.0001"],
    [1e-12, "0.000000000001"],
    [3.3339, "3.3339"],
    [1_234_567.89, "1,234,567.89"],
    [1.2345678901234568e30, "1,234,567,890,123,456,800,000,000,000,000"],
  ];

  for (const [hours, expectedDisplay] of cases) {
    const prompt = buildFormulaPrompt("fr", { injuries: 1, hours });
    const match = /總經歷工時為([^小]+)小時/u.exec(prompt);
    assert.equal(match?.[1], expectedDisplay, String(hours));
    assert.equal(Number(match[1].replaceAll(",", "")), hours, String(hours));
  }
});

test("every formula verification carries reversible canonical displayed variables", () => {
  const cases = [
    ["fr", { injuries: 1, hours: 3.3339 }, { injuries: "1", hours: "3.3339" }],
    ["sr", { lostDays: 1.25, hours: 1_234_567.89 }, { lostDays: "1.25", hours: "1,234,567.89" }],
    ["index", { fr: 1.2345, sr: 2.3456 }, { fr: "1.2345", sr: "2.3456" }],
    ["fr-reverse", { fr: 0.6666666666666666, hours: 1_500_000 }, { fr: "0.6666666666666666", hours: "1,500,000" }],
    ["sr-reverse", { sr: 1.2345, hours: 3.3339 }, { sr: "1.2345", hours: "3.3339" }],
  ];

  for (const [formulaKey, variables, expectedDisplays] of cases) {
    const question = calculatedQuestion(formulaKey, variables);
    assert.deepEqual(question.verification.metrics?.displayedVariables, expectedDisplays, formulaKey);
    for (const display of Object.values(expectedDisplays)) {
      assert.match(`${question.prompt} ${question.verification.detail}`, new RegExp(display.replaceAll(".", "\\."), "u"), formulaKey);
    }
    assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] }, formulaKey);
  }

  const fractionalHours = calculatedQuestion("fr", { injuries: 1, hours: 3.3339 });
  const renderedHours = Number(/÷([^＝]+)＝/u.exec(fractionalHours.verification.detail)[1].replaceAll(",", ""));
  assert.equal(renderedHours, 3.3339);
  assert.equal(roundFormulaValue(1_000_000 / renderedHours, 2), 299_949.01);

  const tinyHours = calculatedQuestion("fr", { injuries: 1, hours: 0.0001 });
  assert.match(tinyHours.prompt, /總經歷工時為0\.0001小時/u);
  assert.match(tinyHours.verification.detail, /÷0\.0001＝10000000000\.000000/u);
  assert.equal(tinyHours.numericAnswer, 10_000_000_000);
});

test("schema rejects the exact fractional-hour prompt truncation mutation", () => {
  const question = calculatedQuestion("fr", { injuries: 1, hours: 3.3339 });
  question.prompt = question.prompt.replace("3.3339", "3.334");

  const validation = validateSkillQuestion(question, skillSourceRegistry);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(" "), /prompt.*結構化顯示/u);
});

test("schema rejects the exact zeroed verification denominator mutation", () => {
  const question = calculatedQuestion("fr", { injuries: 1, hours: 0.0001 });
  question.verification.detail = question.verification.detail.replace("÷0.0001", "÷0");
  question.verification.metrics = {
    ...question.verification.metrics,
    displayedVariables: { injuries: "1", hours: "0" },
  };

  const validation = validateSkillQuestion(question, skillSourceRegistry);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(" "), /verification.*題值/u);
  assert.match(validation.errors.join(" "), /displayedVariables\.hours.*variables/u);
});

test("verification final displays use the calculator rounding at exact half boundaries", () => {
  for (const [formulaKey, numeratorKey] of [["fr", "injuries"], ["sr", "lostDays"]]) {
    const variables = { [numeratorKey]: 201, hours: 200_000_000 };
    const question = calculatedQuestion(formulaKey, variables);

    assert.equal(question.numericAnswer, 1.01, formulaKey);
    assert.match(question.verification.detail, /未四捨五入.*1\.005000/u, formulaKey);
    assert.match(question.verification.detail, /最後取2位為1\.01，與標準答案1\.01一致/u, formulaKey);
    assert.doesNotMatch(question.verification.detail, /最後取2位為1\.00/u, formulaKey);
    assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] }, formulaKey);
  }
});

test("rounding-boundary family keeps every displayed final value equal to the engine", () => {
  const boundaryCases = [
    ["fr", { injuries: 201, hours: 200_000_000 }, 1.01],
    ["sr", { lostDays: 201, hours: 200_000_000 }, 1.01],
    ["fr", { injuries: 1, hours: 8_000_000 }, 0.13],
    ["sr", { lostDays: 267, hours: 200_000_000 }, 1.34],
  ];
  for (const [formulaKey, variables, expected] of boundaryCases) {
    const answer = calculateFormula(formulaKey, variables);
    const verification = buildFormulaVerification(formulaKey, variables, answer);
    assert.equal(answer, expected, `${formulaKey} ${JSON.stringify(variables)}`);
    const displayedAnswer = formatFormulaValue(answer, 2);
    assert.match(verification.detail, new RegExp(`最後取2位為${displayedAnswer}，與標準答案${displayedAnswer}一致`, "u"));
  }
});

test("decimal half-up rounding is stable across signs, scales, and exponent notation", () => {
  const cases = [
    [1.005, 2, 1.01],
    [2.675, 2, 2.68],
    [10.075, 2, 10.08],
    [-1.005, 2, -1.01],
    [-2.675, 2, -2.68],
    [-10.075, 2, -10.08],
    [5e-7, 6, 0.000001],
    [-5e-7, 6, -0.000001],
    [Number.MIN_VALUE, 2, 0],
    [Number.MAX_VALUE, 2, Number.MAX_VALUE],
  ];

  for (const [value, precision, expected] of cases) {
    assert.equal(roundFormulaValue(value, precision), expected, `${value} at ${precision} decimals`);
  }

  assert.equal(formatFormulaValue(10.075, 2), "10.08");
  assert.equal(formatFormulaValue(-10.075, 2), "-10.08");
  assert.equal(formatFormulaValue(Number.MAX_VALUE, 2), "1.7976931348623157e+308");
});

test("all formula consumers share decimal half-up results across .005 magnitudes", () => {
  const boundaries = [
    { numerator: 201, hours: 200_000_000, raw: 1.005, rawDisplay: "1.005000", indexSr: 1_010.025, expected: 1.01, expectedDisplay: "1.01" },
    { numerator: 535, hours: 200_000_000, raw: 2.675, rawDisplay: "2.675000", indexSr: 7_155.625, expected: 2.68, expectedDisplay: "2.68" },
    { numerator: 403, hours: 40_000_000, raw: 10.075, rawDisplay: "10.075000", indexSr: 101_505.625, expected: 10.08, expectedDisplay: "10.08" },
  ];

  for (const boundary of boundaries) {
    for (const [formulaKey, numeratorKey] of [["fr", "injuries"], ["sr", "lostDays"]]) {
      const variables = { [numeratorKey]: boundary.numerator, hours: boundary.hours };
      const question = calculatedQuestion(formulaKey, variables);
      assert.equal(question.numericAnswer, boundary.expected, formulaKey);
      assert.equal(question.answerDisplay, boundary.expectedDisplay, formulaKey);
      assert.match(
        question.verification.detail,
        new RegExp(`＝${boundary.rawDisplay}；最後取2位為${boundary.expectedDisplay}，與標準答案${boundary.expectedDisplay}一致`, "u"),
        formulaKey,
      );
      assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] }, formulaKey);
    }

    const indexQuestion = calculatedQuestion("index", { fr: 1, sr: boundary.indexSr });
    assert.equal(indexQuestion.numericAnswer, boundary.expected);
    assert.equal(indexQuestion.answerDisplay, boundary.expectedDisplay);
    assert.deepEqual(validateSkillQuestion(indexQuestion, skillSourceRegistry), { valid: true, errors: [] });

    assert.throws(
      () => calculateFormula("fr-reverse", { fr: boundary.raw, hours: 1_000_000 }),
      /傷害次數.*整數/u,
    );

    const reverseSrQuestion = calculatedQuestion("sr-reverse", { sr: boundary.raw, hours: 1_000_000 });
    assert.equal(reverseSrQuestion.numericAnswer, boundary.expected);
    assert.equal(reverseSrQuestion.answerDisplay, boundary.expectedDisplay);
    assert.equal(reverseSrQuestion.verification.metrics.roundedResult, boundary.expected);
    assert.match(
      reverseSrQuestion.verification.detail,
      new RegExp(`＝${boundary.rawDisplay}.*日數最後取2位為${boundary.expectedDisplay}`, "u"),
    );
    assert.deepEqual(validateSkillQuestion(reverseSrQuestion, skillSourceRegistry), { valid: true, errors: [] });
  }
});

test("reverse SR quantifies rounded-answer tolerance instead of claiming 0.99 equals 1.00", () => {
  const variables = { sr: 1, hours: 333_333 };
  const question = calculatedQuestion("sr-reverse", variables);

  assert.equal(question.numericAnswer, 0.33);
  assert.match(question.verification.detail, /未四捨五入日數.*0\.333333/u);
  assert.match(question.verification.detail, /差值.*容許誤差0\.005000/u);
  assert.doesNotMatch(question.verification.detail, /0\.99.*與題給 SR 1\.00 一致/u);
  assert.deepEqual(validateSkillQuestion(question, skillSourceRegistry), { valid: true, errors: [] });

  question.verification.metrics.difference = 0;
  question.verification.metrics.recomputedRate = 0.99;
  assert.match(validateSkillQuestion(question, skillSourceRegistry).errors.join(" "), /verification\.metrics\.recomputedRate.*獨立重算/u);
  question.verification = buildFormulaVerification("sr-reverse", variables, 0.33);

  question.verification = {
    method: "代回原式與合理範圍",
    detail: "代回原式：0.33×1,000,000÷333,333＝0.99，與題給 SR 1.00 一致；損失日數 0.33 日為非負值。",
    result: "一致",
  };
  assert.match(validateSkillQuestion(question, skillSourceRegistry).errors.join(" "), /verification.*題值/u);
});
