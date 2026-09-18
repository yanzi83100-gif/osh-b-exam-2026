import {
  buildFormulaCalculationSteps,
  buildFormulaPrompt,
  buildFormulaVerification,
  calculateFormula,
  formatFormulaValue,
  formatFormulaVariableValue,
  skillFormulaDefinitions,
} from "../formulas.mjs";
import { skillSourceRegistry } from "../source-registry.mjs";

const DOMAIN_LABELS = Object.freeze({
  "mixed-exposure": "有害物混合暴露",
  "noise-dose": "噪音暴露劑量",
  wbgt: "WBGT高溫作業",
});

const stageFor = (index) => index < 5 ? "beginner" : index < 15 ? "stable" : "must-pass";

function createQuestion({ id, index, formulaKey, variables }) {
  const formula = skillFormulaDefinitions[formulaKey];
  const numericAnswer = calculateFormula(formulaKey, variables);
  const sourceRefs = formula.sourceRefs.map((sourceRef) => ({ ...sourceRef }));
  const canonicalSource = skillSourceRegistry[sourceRefs[0].sourceId];
  const knownValues = Object.keys(formula.variableUnits)
    .map((key) => `${formula.variableLabels[key]}＝${formatFormulaVariableValue(variables[key], key)}${formula.variableUnits[key]}`)
    .join("；");

  return {
    id,
    stage: stageFor(index),
    exam: "skill",
    type: "numeric",
    category: `${DOMAIN_LABELS[formula.domain]}公式訓練`,
    points: 10,
    prompt: buildFormulaPrompt(formulaKey, variables),
    variables: { ...variables },
    formulaKey,
    skillDomain: formula.domain,
    problemType: formula.problemType,
    origin: "formula-generated",
    numericAnswer,
    answerDisplay: formatFormulaValue(numericAnswer, formula.precision),
    tolerance: formula.tolerance,
    formulaCard: {
      title: formula.title,
      expression: formula.expression,
      variableUnits: { ...formula.variableUnits },
      variables: { ...variables },
      precision: formula.precision,
      tolerance: formula.tolerance,
    },
    solutionSteps: [
      { label: "圈出所求", detail: `本題要求${formula.title}。` },
      { label: "抄寫已知量與單位", detail: knownValues },
      { label: "選公式", detail: formula.expression },
      { label: "單位統一", detail: unitStep(formula.problemType) },
      ...buildFormulaCalculationSteps(formulaKey, variables),
      { label: "最後四捨五入", detail: `最後取至小數點後${formula.precision}位，得${formatFormulaValue(numericAnswer, formula.precision)}${formula.resultUnit}。` },
    ],
    verification: buildFormulaVerification(formulaKey, variables, numericAnswer),
    quickTip: formula.quickTip,
    lossWarning: formula.lossWarning,
    explanationStatus: "full",
    explanation: `依${formula.expression}逐步代入，答案為${formatFormulaValue(numericAnswer, formula.precision)}${formula.resultUnit}。`,
    sourceRefs,
    sourceTitle: canonicalSource.title,
    sourceUrl: canonicalSource.url,
    sourceGrade: canonicalSource.grade,
    sourceVersion: canonicalSource.version,
    versionNote: "依勞動部現行官方公式產生之自編同型練習，非保密原題",
    verifiedAt: "2026-08-22",
    status: "verified",
  };
}

function unitStep(problemType) {
  if (problemType === "unit-conversion") return "依題意先將百分比化為比值，或把小時乘60換為分鐘，再代入公式。";
  return "題目各組數值已使用公式卡標示的相容單位；同組分子、分母單位一致。";
}

function makeFamily(prefix, formulaKey, variableSets, offset = 0) {
  return variableSets.map((variables, index) => createQuestion({
    id: `SG-${prefix}-${String(index + 1).padStart(3, "0")}`,
    index: offset + index,
    formulaKey,
    variables,
  }));
}

const mixedExposureQuestions = [
  ...makeFamily("MIX-DIR", "mixed-exposure-ratio", [
    { concentration1: 25, limit1: 50, concentration2: 50, limit2: 100 },
    { concentration1: 10, limit1: 50, concentration2: 20, limit2: 100 },
    { concentration1: 18, limit1: 30, concentration2: 12, limit2: 40 },
    { concentration1: 16, limit1: 80, concentration2: 45, limit2: 90 },
    { concentration1: 7, limit1: 20, concentration2: 28, limit2: 40 },
  ]),
  ...makeFamily("MIX-UNIT", "mixed-exposure-percent", [
    { percentOfLimit1: 40, percentOfLimit2: 35 },
    { percentOfLimit1: 50, percentOfLimit2: 50 },
    { percentOfLimit1: 62.5, percentOfLimit2: 25 },
    { percentOfLimit1: 80, percentOfLimit2: 30 },
    { percentOfLimit1: 33.335, percentOfLimit2: 67.17 },
  ], 5),
  ...makeFamily("MIX-REV", "mixed-exposure-reverse", [
    { targetRatio: 1, concentration1: 20, limit1: 50, limit2: 100 },
    { targetRatio: 0.8, concentration1: 10, limit1: 50, limit2: 60 },
    { targetRatio: 1.2, concentration1: 30, limit1: 100, limit2: 40 },
    { targetRatio: 0.95, concentration1: 15, limit1: 30, limit2: 80 },
    { targetRatio: 1, concentration1: 12.5, limit1: 50, limit2: 75 },
  ], 10),
  ...makeFamily("MIX-INT", "mixed-exposure-integrated", [
    { concentration1: 10, limit1: 50, percentOfLimit2: 30, percentOfLimit3: 20 },
    { concentration1: 5, limit1: 20, percentOfLimit2: 25, percentOfLimit3: 50 },
    { concentration1: 12, limit1: 30, percentOfLimit2: 20, percentOfLimit3: 40 },
    { concentration1: 18, limit1: 60, percentOfLimit2: 30, percentOfLimit3: 20 },
    { concentration1: 22, limit1: 40, percentOfLimit2: 30, percentOfLimit3: 15 },
  ], 15),
];

const noiseQuestions = [
  ...makeFamily("NOISE-DIR", "noise-dose-ratio", [
    { actualHours: 2, allowableHours: 4 },
    { actualHours: 4, allowableHours: 8 },
    { actualHours: 1.5, allowableHours: 3 },
    { actualHours: 2.25, allowableHours: 6 },
    { actualHours: 1, allowableHours: 0.5 },
  ]),
  ...makeFamily("NOISE-UNIT", "noise-dose-minutes", [
    { actualMinutes: 90, allowableHours: 3 },
    { actualMinutes: 30, allowableHours: 1 },
    { actualMinutes: 15, allowableHours: 0.5 },
    { actualMinutes: 45, allowableHours: 2 },
    { actualMinutes: 20.1, allowableHours: 1 },
  ], 5),
  ...makeFamily("NOISE-REV", "noise-dose-reverse", [
    { targetDosePercent: 50, allowableHours: 8 },
    { targetDosePercent: 75, allowableHours: 4 },
    { targetDosePercent: 100, allowableHours: 2 },
    { targetDosePercent: 25, allowableHours: 6 },
    { targetDosePercent: 33.5, allowableHours: 3 },
  ], 10),
  ...makeFamily("NOISE-INT", "noise-dose-integrated", [
    { level1Db: 90, actual1Hours: 4, level2Db: 95, actual2Hours: 2 },
    { level1Db: 95, actual1Hours: 1, level2Db: 100, actual2Hours: 0.5 },
    { level1Db: 100, actual1Hours: 1, level2Db: 105, actual2Hours: 0.5 },
    { level1Db: 105, actual1Hours: 0.25, level2Db: 110, actual2Hours: 0.125 },
    { level1Db: 90, actual1Hours: 2.005, level2Db: 95, actual2Hours: 1 },
  ], 15),
];

const wbgtDirectQuestions = [
  createQuestion({ id: "SG-WBGT-DIR-001", index: 0, formulaKey: "wbgt-no-solar", variables: { naturalWetBulbC: 28, globeC: 36 } }),
  createQuestion({ id: "SG-WBGT-DIR-002", index: 1, formulaKey: "wbgt-solar", variables: { naturalWetBulbC: 28, globeC: 40, dryBulbC: 34 } }),
  createQuestion({ id: "SG-WBGT-DIR-003", index: 2, formulaKey: "wbgt-no-solar", variables: { naturalWetBulbC: 27.5, globeC: 35.5 } }),
  createQuestion({ id: "SG-WBGT-DIR-004", index: 3, formulaKey: "wbgt-solar", variables: { naturalWetBulbC: 29, globeC: 42, dryBulbC: 36 } }),
  createQuestion({ id: "SG-WBGT-DIR-005", index: 4, formulaKey: "wbgt-no-solar", variables: { naturalWetBulbC: 28.05, globeC: 30.05 } }),
];

const wbgtQuestions = [
  ...wbgtDirectQuestions,
  ...makeFamily("WBGT-UNIT", "wbgt-integrated", [
    { wbgt1C: 28, time1Minutes: 30, wbgt2C: 32, time2Hours: 0.5 },
    { wbgt1C: 29.5, time1Minutes: 45, wbgt2C: 31.5, time2Hours: 0.25 },
    { wbgt1C: 27, time1Minutes: 20, wbgt2C: 33, time2Hours: 0.5 },
    { wbgt1C: 30.2, time1Minutes: 25, wbgt2C: 31.8, time2Hours: 0.75 },
    { wbgt1C: 28.335, time1Minutes: 30, wbgt2C: 29.675, time2Hours: 0.5 },
  ], 5),
  ...makeFamily("WBGT-REV", "wbgt-reverse-wet-bulb", [
    { wbgtC: 30.4, globeC: 36 },
    { wbgtC: 29.1, globeC: 34 },
    { wbgtC: 31.6, globeC: 40 },
    { wbgtC: 28.75, globeC: 33.5 },
    { wbgtC: 30.05, globeC: 35.05 },
  ], 10),
  ...makeFamily("WBGT-INT", "wbgt-time-weighted", [
    { noSolarWetBulbC: 28, noSolarGlobeC: 36, noSolarMinutes: 30, solarWetBulbC: 28, solarGlobeC: 40, solarDryBulbC: 34, solarHours: 0.5 },
    { noSolarWetBulbC: 27, noSolarGlobeC: 35, noSolarMinutes: 45, solarWetBulbC: 29, solarGlobeC: 41, solarDryBulbC: 35, solarHours: 0.75 },
    { noSolarWetBulbC: 29, noSolarGlobeC: 37, noSolarMinutes: 60, solarWetBulbC: 30, solarGlobeC: 43, solarDryBulbC: 37, solarHours: 0.5 },
    { noSolarWetBulbC: 26.5, noSolarGlobeC: 34, noSolarMinutes: 20, solarWetBulbC: 28.5, solarGlobeC: 40.5, solarDryBulbC: 35, solarHours: 1 },
    { noSolarWetBulbC: 28.05, noSolarGlobeC: 36.05, noSolarMinutes: 33, solarWetBulbC: 29.05, solarGlobeC: 41.05, solarDryBulbC: 35.05, solarHours: 0.55 },
  ], 15),
];

export const exposureNoiseHeatQuestions = Object.freeze([
  ...mixedExposureQuestions,
  ...noiseQuestions,
  ...wbgtQuestions,
]);
