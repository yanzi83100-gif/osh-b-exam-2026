import assert from "node:assert/strict";
import test from "node:test";

import { ventilationRiskConcentrationQuestions } from "../lib/skill/generators/ventilation-risk-concentration.mjs";
import {
  calculateFormula,
  formatFormulaVariableValue,
  skillFormulaDefinitions,
} from "../lib/skill/formulas.mjs";
import { validateSkillQuestion } from "../lib/skill/schema.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";
import { questionBankSummary } from "../lib/questions.mjs";
import { recalculateSkillAnswer, skillFormulaQuestions } from "../lib/skill-bank.mjs";

const DOMAINS = [
  "dilution-ventilation",
  "local-exhaust",
  "risk-matrix",
  "concentration-conversion",
];
const PROBLEM_TYPES = [
  "direct-substitution",
  "unit-conversion",
  "reverse-unknown",
  "cross-formula-integration",
];

const TASK3_VERIFICATION_ORACLES = Object.freeze({
  "ventilation-ach": ({ flowM3Min, roomVolumeM3 }) => {
    const rawAch = flowM3Min * 60 / roomVolumeM3;
    const recomputedFlowM3Min = rawAch * roomVolumeM3 / 60;
    return { rawAch, recomputedFlowM3Min, flowDifference: Math.abs(recomputedFlowM3Min - flowM3Min), tolerance: 0.005 };
  },
  "ventilation-ach-m3s": ({ flowM3S, roomVolumeM3 }) => {
    const convertedFlowM3Min = flowM3S * 60;
    const rawAch = flowM3S * 3_600 / roomVolumeM3;
    const recomputedFlowM3S = rawAch * roomVolumeM3 / 3_600;
    return { convertedFlowM3Min, rawAch, recomputedFlowM3S, flowDifference: Math.abs(recomputedFlowM3S - flowM3S), tolerance: 0.005 };
  },
  "ventilation-volume-reverse": ({ flowM3Min, ach }) => {
    const rawVolumeM3 = flowM3Min * 60 / ach;
    const recomputedAch = flowM3Min * 60 / rawVolumeM3;
    return { rawVolumeM3, recomputedAch, achDifference: Math.abs(recomputedAch - ach), tolerance: 0.005 };
  },
  "ventilation-integrated": ({ targetAirChanges, lengthM, widthM, heightM, durationMinutes }) => {
    const roomVolumeM3 = lengthM * widthM * heightM;
    const durationSeconds = durationMinutes * 60;
    const rawFlowM3S = targetAirChanges * roomVolumeM3 / durationSeconds;
    const recomputedAirChanges = rawFlowM3S * durationSeconds / roomVolumeM3;
    return { roomVolumeM3, durationSeconds, rawFlowM3S, recomputedAirChanges, airChangeDifference: Math.abs(recomputedAirChanges - targetAirChanges), tolerance: 0.005 };
  },
  "local-exhaust-rectangular": ({ velocityMS, widthM, heightM }) => {
    const areaM2 = widthM * heightM;
    const rawFlowM3S = velocityMS * areaM2;
    const recomputedVelocityMS = rawFlowM3S / areaM2;
    return { areaM2, rawFlowM3S, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - velocityMS), tolerance: 0.005 };
  },
  "local-exhaust-rectangular-cm": ({ velocityMS, widthCm, heightCm }) => {
    const widthM = widthCm / 100;
    const heightM = heightCm / 100;
    const areaM2 = widthM * heightM;
    const rawFlowM3Min = velocityMS * areaM2 * 60;
    const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
    return { widthM, heightM, areaM2, rawFlowM3Min, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - velocityMS), tolerance: 0.005 };
  },
  "local-exhaust-velocity-reverse": ({ flowM3S, widthM, heightM }) => {
    const areaM2 = widthM * heightM;
    const rawVelocityMS = flowM3S / areaM2;
    const recomputedFlowM3S = rawVelocityMS * areaM2;
    return { areaM2, rawVelocityMS, recomputedFlowM3S, flowDifference: Math.abs(recomputedFlowM3S - flowM3S), tolerance: 0.005 };
  },
  "local-exhaust-circular-integrated": ({ velocityMS, diameterMm }) => {
    const diameterM = diameterMm / 1_000;
    const areaM2 = Math.PI * diameterM ** 2 / 4;
    const rawFlowM3Min = velocityMS * areaM2 * 60;
    const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
    return { diameterM, areaM2, rawFlowM3Min, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - velocityMS), tolerance: 0.005 };
  },
  "risk-score": ({ likelihood, severity }) => ({ rawScore: likelihood * severity, minimumScore: 1, maximumScore: 25 }),
  "risk-score-percent": ({ likelihood, severity }) => {
    const rawScore = likelihood * severity;
    const rawPercent = rawScore / 25 * 100;
    const recomputedScore = rawPercent / 100 * 25;
    return { rawScore, rawPercent, recomputedScore, scoreDifference: Math.abs(recomputedScore - rawScore), tolerance: 0.005 };
  },
  "risk-severity-reverse": ({ targetRisk, likelihood }) => {
    const rawSeverity = targetRisk / likelihood;
    const recomputedRisk = likelihood * rawSeverity;
    return { rawSeverity, recomputedRisk, riskDifference: Math.abs(recomputedRisk - targetRisk), tolerance: 0.005 };
  },
  "risk-priority-integrated": ({ likelihood1, severity1, likelihood2, severity2 }) => {
    const risk1 = likelihood1 * severity1;
    const risk2 = likelihood2 * severity2;
    return { risk1, risk2, priorityScore: Math.max(risk1, risk2), minimumScore: 1, maximumScore: 25 };
  },
  "concentration-percent-to-ppm": ({ percentVv }) => {
    const rawPpm = percentVv * 10_000;
    const recomputedPercentVv = rawPpm / 10_000;
    return { rawPpm, recomputedPercentVv, concentrationDifference: Math.abs(recomputedPercentVv - percentVv), tolerance: 0.005 };
  },
  "concentration-ppm-to-percent": ({ ppm }) => {
    const rawPercentVv = ppm / 10_000;
    const recomputedPpm = rawPercentVv * 10_000;
    return { rawPercentVv, recomputedPpm, concentrationDifference: Math.abs(recomputedPpm - ppm), tolerance: 0.005 };
  },
  "concentration-ppm-to-mgm3": ({ ppm, molecularWeight }) => {
    const rawMgm3 = ppm * molecularWeight / 24.45;
    const recomputedPpm = rawMgm3 * 24.45 / molecularWeight;
    return { rawMgm3, recomputedPpm, concentrationDifference: Math.abs(recomputedPpm - ppm), tolerance: 0.005 };
  },
  "concentration-integrated": ({ percentVv, molecularWeight }) => {
    const intermediatePpm = percentVv * 10_000;
    const rawMgm3 = intermediatePpm * molecularWeight / 24.45;
    const recomputedPercentVv = rawMgm3 * 24.45 / molecularWeight / 10_000;
    return { intermediatePpm, rawMgm3, recomputedPercentVv, concentrationDifference: Math.abs(recomputedPercentVv - percentVv), tolerance: 0.005 };
  },
});

function assertApproximatelyEqual(actual, expected, message) {
  const slack = Number.EPSILON * Math.max(1, Math.abs(actual), Math.abs(expected)) * 16;
  assert.ok(Math.abs(actual - expected) <= slack, `${message}: expected ${expected}, received ${actual}`);
}

test("four verified domains contribute exactly 20 reproducible drills each", () => {
  assert.equal(ventilationRiskConcentrationQuestions.length, 80);
  assert.equal(new Set(ventilationRiskConcentrationQuestions.map(({ id }) => id)).size, 80);
  assert.equal(skillFormulaQuestions.length, 390);
  assert.equal(questionBankSummary.skillRecalculable, 390);
  assert.equal(questionBankSummary.skillVerified, 393);

  for (const domain of DOMAINS) {
    const questions = ventilationRiskConcentrationQuestions.filter(
      (question) => skillFormulaDefinitions[question.formulaKey].domain === domain,
    );
    assert.equal(questions.length, 20, domain);
    for (const problemType of PROBLEM_TYPES) {
      assert.equal(
        questions.filter(
          (question) => skillFormulaDefinitions[question.formulaKey].problemType === problemType,
        ).length,
        5,
        `${domain}/${problemType}`,
      );
    }
  }

  for (const question of ventilationRiskConcentrationQuestions) {
    const formula = skillFormulaDefinitions[question.formulaKey];
    assert.equal(question.skillDomain, formula.domain, `${question.id}/skillDomain`);
    assert.equal(question.problemType, formula.problemType, `${question.id}/problemType`);
    assert.equal(question.origin, "formula-generated", question.id);
    assert.equal(question.status, "verified", question.id);
    assert.match(question.versionNote, /自編.*非保密原題/u, question.id);
    assert.equal(recalculateSkillAnswer(question), question.numericAnswer, question.id);
    assert.deepEqual(
      validateSkillQuestion(question, skillSourceRegistry),
      { valid: true, errors: [] },
      question.id,
    );
    assert.ok(question.formulaCard, question.id);
    assert.ok(question.solutionSteps.length >= 6, question.id);
    assert.ok(question.verification?.metrics?.displayedVariables, question.id);
    assert.ok(question.quickTip.length > 0, question.id);
    assert.ok(question.lossWarning.length > 0, question.id);
  }
});

test("formulaKey canonically binds every new domain and problem type", () => {
  for (const question of ventilationRiskConcentrationQuestions) {
    const domainDrift = structuredClone(question);
    domainDrift.skillDomain = DOMAINS.find((domain) => domain !== question.skillDomain);
    assert.match(
      validateSkillQuestion(domainDrift, skillSourceRegistry).errors.join(" "),
      /skillDomain.*公式定義/u,
      question.id,
    );

    const typeDrift = structuredClone(question);
    typeDrift.problemType = PROBLEM_TYPES.find((type) => type !== question.problemType);
    assert.match(
      validateSkillQuestion(typeDrift, skillSourceRegistry).errors.join(" "),
      /problemType.*公式定義/u,
      question.id,
    );
  }
});

test("all displayed values and canonical numeric steps remain independently reproducible", () => {
  const signatures = new Set();
  for (const question of ventilationRiskConcentrationQuestions) {
    const formula = skillFormulaDefinitions[question.formulaKey];
    const calculationSteps = question.solutionSteps.slice(4, -1);
    const detail = calculationSteps.map((step) => `${step.label}：${step.detail}`).join("；");
    assert.match(detail, /＝/u, question.id);
    for (const key of Object.keys(formula.variableUnits)) {
      assert.ok(
        detail.includes(formatFormulaVariableValue(question.variables[key], key)),
        `${question.id}/${key}`,
      );
    }
    signatures.add(detail);

    const promptMutation = structuredClone(question);
    promptMutation.prompt += "（遭竄改）";
    assert.equal(validateSkillQuestion(promptMutation, skillSourceRegistry).valid, false, question.id);
  }
  assert.equal(signatures.size, 80);
});

test("every Task 3 formula exposes independently checked structured verification metrics", () => {
  assert.deepEqual(
    Object.keys(TASK3_VERIFICATION_ORACLES).sort(),
    Object.values(skillFormulaDefinitions)
      .filter(({ domain }) => DOMAINS.includes(domain))
      .map(({ key }) => key)
      .sort(),
  );

  for (const question of ventilationRiskConcentrationQuestions) {
    const expected = TASK3_VERIFICATION_ORACLES[question.formulaKey](question.variables);
    const actual = { ...question.verification.metrics };
    delete actual.displayedVariables;
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), question.id);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(Number.isFinite(actual[key]), true, `${question.id}/${key}`);
      assertApproximatelyEqual(actual[key], value, `${question.id}/${key}`);
    }
  }
});

test("schema rejects an exact semantic verification-metric mutation for every Task 3 formula", () => {
  for (const formulaKey of Object.keys(TASK3_VERIFICATION_ORACLES)) {
    const question = ventilationRiskConcentrationQuestions.find((candidate) => candidate.formulaKey === formulaKey);
    const metricKey = Object.keys(TASK3_VERIFICATION_ORACLES[formulaKey](question.variables))[0];
    const mutation = structuredClone(question);
    mutation.verification.metrics[metricKey] += 0.125;
    const validation = validateSkillQuestion(mutation, skillSourceRegistry);
    assert.equal(validation.valid, false, `${formulaKey}/${metricKey}`);
    assert.match(validation.errors.join(" "), new RegExp(`verification\\.metrics\\.${metricKey}.*獨立重算`, "u"));
  }
});

test("the 45 reviewed verification records visibly substitute inputs and perform inverse checks", () => {
  const byId = (id) => ventilationRiskConcentrationQuestions.find((question) => question.id === id);
  assert.match(byId("SG-VENT-DIR-001").verification.detail, /6×60÷120＝3\.000000.*3\.000000×120÷60＝6\.000000/u);
  assert.match(byId("SG-VENT-UNIT-001").verification.detail, /0\.2×60＝12\.000000.*0\.2×3,600÷120＝6\.000000.*6\.000000×120÷3,600＝0\.200000/u);
  assert.match(byId("SG-LEV-DIR-001").verification.detail, /1\.2×0\.5＝0\.600000.*2\.5×0\.600000＝1\.500000.*1\.500000÷0\.600000＝2\.500000/u);
  assert.match(byId("SG-LEV-UNIT-001").verification.detail, /50÷100＝0\.500000.*40÷100＝0\.400000.*10×0\.200000×60＝120\.000000.*120\.000000÷60÷0\.200000＝10\.000000/u);
  assert.match(byId("SG-LEV-INT-001").verification.detail, /500÷1,000＝0\.500000.*π×0\.500000²÷4＝0\.196350.*10×0\.196350×60＝117\.809725.*117\.809725÷60÷0\.196350＝10\.000000/u);
  assert.match(byId("SG-CONC-DIR-001").verification.detail, /2\.5×10,000＝25000\.000000.*25000\.000000÷10,000＝2\.500000/u);
  assert.match(byId("SG-CONC-UNIT-001").verification.detail, /12,500÷10,000＝1\.250000.*1\.250000×10,000＝12500\.000000/u);
  assert.match(byId("SG-CONC-REV-001").verification.detail, /100×46\.07÷24\.45＝188\.425358.*188\.425358×24\.45÷46\.07＝100\.000000/u);
  assert.match(byId("SG-CONC-INT-001").verification.detail, /0\.1×10,000＝1000\.000000.*1000\.000000×46\.07÷24\.45＝1884\.253579.*1884\.253579×24\.45÷46\.07÷10,000＝0\.100000/u);
});

test("integrated drills perform multiple substantive operations", () => {
  const integrated = ventilationRiskConcentrationQuestions.filter(
    (question) => skillFormulaDefinitions[question.formulaKey].problemType === "cross-formula-integration",
  );
  assert.equal(integrated.length, 20);
  for (const question of integrated) {
    const steps = question.solutionSteps.slice(4, -1);
    assert.ok(steps.length >= 2, question.id);
    const labels = steps.map(({ label }) => label).join("、");
    assert.match(labels, /體積|面積|換算|比較|濃度|風險|優先/u, question.id);
  }
});

test("dilution ventilation handles flow, ACH, room volume, and time conversions", () => {
  assert.equal(calculateFormula("ventilation-ach", { flowM3Min: 6, roomVolumeM3: 120 }), 3);
  assert.equal(calculateFormula("ventilation-ach-m3s", { flowM3S: 0.2, roomVolumeM3: 120 }), 6);
  assert.equal(calculateFormula("ventilation-volume-reverse", { flowM3Min: 10, ach: 5 }), 120);
  assert.equal(calculateFormula("ventilation-integrated", {
    targetAirChanges: 3,
    lengthM: 10,
    widthM: 6,
    heightM: 3,
    durationMinutes: 30,
  }), 0.3);

  const unitQuestion = ventilationRiskConcentrationQuestions.find(({ id }) => id === "SG-VENT-UNIT-001");
  assert.match(unitQuestion.formulaCard.expression, /m³\/s.*×60.*m³\/min.*ACH.*×60/u);
  assert.match(unitQuestion.solutionSteps.map(({ detail }) => detail).join(" "), /0\.2.*12.*6\.000000/u);
});

test("ventilation rejects zero denominators and negative airflow", () => {
  assert.throws(
    () => calculateFormula("ventilation-ach", { flowM3Min: 6, roomVolumeM3: 0 }),
    /roomVolumeM3.*大於 0/u,
  );
  assert.throws(
    () => calculateFormula("ventilation-volume-reverse", { flowM3Min: 10, ach: 0 }),
    /ach.*大於 0/u,
  );
  assert.throws(
    () => calculateFormula("ventilation-integrated", {
      targetAirChanges: 3,
      lengthM: 10,
      widthM: 6,
      heightM: 3,
      durationMinutes: 0,
    }),
    /durationMinutes.*大於 0/u,
  );
  assert.throws(
    () => calculateFormula("ventilation-ach", { flowM3Min: -1, roomVolumeM3: 120 }),
    /flowM3Min.*不得為負/u,
  );
});

test("local exhaust uses Q equals VA for rectangular and circular sections", () => {
  assert.equal(calculateFormula("local-exhaust-rectangular", {
    velocityMS: 2.5,
    widthM: 1.2,
    heightM: 0.5,
  }), 1.5);
  assert.equal(calculateFormula("local-exhaust-rectangular-cm", {
    velocityMS: 10,
    widthCm: 50,
    heightCm: 40,
  }), 120);
  assert.equal(calculateFormula("local-exhaust-velocity-reverse", {
    flowM3S: 1.2,
    widthM: 1.2,
    heightM: 0.5,
  }), 2);
  assert.equal(calculateFormula("local-exhaust-circular-integrated", {
    velocityMS: 10,
    diameterMm: 500,
  }), 117.81);

  const circular = ventilationRiskConcentrationQuestions.find(({ id }) => id === "SG-LEV-INT-001");
  assert.match(circular.formulaCard.expression, /π.*d².*4.*×60/u);
  assert.match(circular.solutionSteps.map(({ detail }) => detail).join(" "), /500.*0\.5.*0\.196350.*117\.809725/u);
});

test("local exhaust rejects zero cross-sectional area", () => {
  assert.throws(
    () => calculateFormula("local-exhaust-rectangular", { velocityMS: 2, widthM: 0, heightM: 1 }),
    /widthM.*大於 0/u,
  );
  assert.throws(
    () => calculateFormula("local-exhaust-velocity-reverse", { flowM3S: 1, widthM: 1, heightM: 0 }),
    /heightM.*大於 0/u,
  );
  assert.throws(
    () => calculateFormula("local-exhaust-circular-integrated", { velocityMS: 10, diameterMm: 0 }),
    /diameterMm.*大於 0/u,
  );
});

test("reverse and integrated verification uses raw values before final rounding", () => {
  const byId = (id) => ventilationRiskConcentrationQuestions.find((question) => question.id === id);
  const ventilationReverse = byId("SG-VENT-REV-005");
  const ventilationIntegrated = byId("SG-VENT-INT-005");
  const localReverse = byId("SG-LEV-REV-005");

  assert.match(ventilationReverse.verification.detail, /未四捨五入體積＝124\.466667.*代回.*4\.500000/u);
  assert.match(ventilationIntegrated.verification.detail, /未四捨五入風量＝0\.390133.*代回.*3\.500000/u);
  assert.match(localReverse.verification.detail, /未四捨五入風速＝5\.025000.*代回.*1\.005000/u);
  assert.equal(calculateFormula("local-exhaust-velocity-reverse", {
    flowM3S: 1.005,
    widthM: 0.5,
    heightM: 0.4,
  }), 5.03);
});

test("risk drills use an explicit custom 5 by 5 scale without claiming a unique legal matrix", () => {
  assert.equal(calculateFormula("risk-score", { likelihood: 4, severity: 5 }), 20);
  assert.equal(calculateFormula("risk-score-percent", { likelihood: 4, severity: 3 }), 48);
  assert.equal(calculateFormula("risk-severity-reverse", { targetRisk: 15, likelihood: 3 }), 5);
  assert.equal(calculateFormula("risk-priority-integrated", {
    likelihood1: 4,
    severity1: 4,
    likelihood2: 5,
    severity2: 3,
  }), 16);

  for (const question of ventilationRiskConcentrationQuestions.filter(({ skillDomain }) => skillDomain === "risk-matrix")) {
    assert.match(question.prompt, /公司自訂5×5.*L、S各1至5.*R＝L×S/u, question.id);
    assert.match(question.prompt, /不是法定唯一尺度/u, question.id);
    assert.match(question.sourceRefs[0].locator, /第1頁.*並非唯一.*第3至4頁/u, question.id);
  }
});

test("risk scale enforces both bounds, integer ratings, and reverse feasibility", () => {
  assert.equal(calculateFormula("risk-score", { likelihood: 1, severity: 1 }), 1);
  assert.equal(calculateFormula("risk-score", { likelihood: 5, severity: 5 }), 25);
  for (const invalid of [0, 1.5, 6]) {
    assert.throws(
      () => calculateFormula("risk-score", { likelihood: invalid, severity: 3 }),
      /likelihood.*1 至 5 的整數/u,
    );
  }
  assert.throws(
    () => calculateFormula("risk-severity-reverse", { targetRisk: 14, likelihood: 3 }),
    /整數.*1 至 5/u,
  );
});

test("concentration conversions preserve percent and ppm multipliers", () => {
  assert.equal(calculateFormula("concentration-percent-to-ppm", { percentVv: 2.5 }), 25_000);
  assert.equal(calculateFormula("concentration-ppm-to-percent", { ppm: 12_500 }), 1.25);
  assert.equal(calculateFormula("concentration-ppm-to-mgm3", {
    ppm: 100,
    molecularWeight: 46.07,
    temperatureC: 25,
    pressureAtm: 1,
  }), 188.43);
  assert.equal(calculateFormula("concentration-integrated", {
    percentVv: 0.1,
    molecularWeight: 46.07,
    temperatureC: 25,
    pressureAtm: 1,
  }), 1884.25);
});

test("concentration contract accepts physical endpoints and rejects every invalid magnitude", () => {
  const legalCases = [
    ["concentration-percent-to-ppm", { percentVv: 0 }, 0],
    ["concentration-percent-to-ppm", { percentVv: 100 }, 1_000_000],
    ["concentration-ppm-to-percent", { ppm: 0 }, 0],
    ["concentration-ppm-to-percent", { ppm: 1_000_000 }, 100],
    ["concentration-ppm-to-mgm3", { ppm: 0, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }, 0],
    ["concentration-ppm-to-mgm3", { ppm: 1_000_000, molecularWeight: 24.45, temperatureC: 25, pressureAtm: 1 }, 1_000_000],
    ["concentration-integrated", { percentVv: 0, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }, 0],
    ["concentration-integrated", { percentVv: 100, molecularWeight: 24.45, temperatureC: 25, pressureAtm: 1 }, 1_000_000],
  ];
  for (const [formulaKey, variables, expected] of legalCases) {
    assert.equal(calculateFormula(formulaKey, variables), expected, formulaKey);
  }

  const upperBoundViolations = [
    ["concentration-percent-to-ppm", { percentVv: 100.000001 }, /percentVv.*不得大於 100/u],
    ["concentration-integrated", { percentVv: 100.000001, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }, /percentVv.*不得大於 100/u],
    ["concentration-ppm-to-percent", { ppm: 1_000_000.001 }, /ppm.*不得大於 1,000,000/u],
    ["concentration-ppm-to-mgm3", { ppm: 1_000_000.001, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }, /ppm.*不得大於 1,000,000/u],
  ];
  for (const [formulaKey, variables, errorPattern] of upperBoundViolations) {
    assert.throws(() => calculateFormula(formulaKey, variables), errorPattern, formulaKey);
  }

  const invalidScalars = [-Number.MIN_VALUE, Number.NaN, Number.POSITIVE_INFINITY];
  for (const invalid of invalidScalars) {
    assert.throws(() => calculateFormula("concentration-percent-to-ppm", { percentVv: invalid }), /不得為負|有限數值/u);
    assert.throws(() => calculateFormula("concentration-ppm-to-percent", { ppm: invalid }), /不得為負|有限數值/u);
    assert.throws(
      () => calculateFormula("concentration-ppm-to-mgm3", { ppm: invalid, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }),
      /不得為負|有限數值/u,
    );
    assert.throws(
      () => calculateFormula("concentration-integrated", { percentVv: invalid, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 }),
      /不得為負|有限數值/u,
    );
  }
});

test("molecular-weight conversions display and enforce temperature and pressure assumptions", () => {
  const molecularWeightQuestions = ventilationRiskConcentrationQuestions.filter(
    ({ formulaKey }) => Object.hasOwn(skillFormulaDefinitions[formulaKey].variableUnits, "molecularWeight"),
  );
  assert.equal(molecularWeightQuestions.length, 10);
  for (const question of molecularWeightQuestions) {
    assert.match(question.prompt, /25°C/u, question.id);
    assert.match(question.prompt, /1 atm/u, question.id);
    assert.match(question.prompt, /分子量.*g\/mol/u, question.id);
    assert.equal(question.variables.temperatureC, 25, question.id);
    assert.equal(question.variables.pressureAtm, 1, question.id);
  }
  assert.throws(
    () => calculateFormula("concentration-ppm-to-mgm3", {
      ppm: 100,
      molecularWeight: 46.07,
      temperatureC: 20,
      pressureAtm: 1,
    }),
    /僅適用25°C與1 atm/u,
  );
});

test("concentration conversion rounds once at the final half-up boundary", () => {
  assert.equal(calculateFormula("concentration-ppm-to-mgm3", {
    ppm: 1,
    molecularWeight: 24.57225,
    temperatureC: 25,
    pressureAtm: 1,
  }), 1.01);
});

test("all new formulas resolve precise primary-official locators", () => {
  const definitions = Object.values(skillFormulaDefinitions).filter(({ domain }) => DOMAINS.includes(domain));
  assert.equal(definitions.length, 16);
  for (const formula of definitions) {
    assert.ok(formula.sourceRefs.length > 0, formula.key);
    for (const ref of formula.sourceRefs) {
      const source = skillSourceRegistry[ref.sourceId];
      assert.equal(source?.grade, "A", formula.key);
      assert.equal(source?.primaryOfficial, true, formula.key);
      assert.ok(source.locators.includes(ref.locator), formula.key);
      assert.match(source.url, /^https:\/\/(www\.osha\.gov\.tw|www\.osha\.gov|www\.cdc\.gov|wwwn\.cdc\.gov)\//u, formula.key);
      assert.match(ref.locator, /Section|Appendix|第[1-4頁]|第1頁|FAQ|Conversion Calculator/u, formula.key);
    }
  }
});
