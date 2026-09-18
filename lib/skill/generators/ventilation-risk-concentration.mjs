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
  "dilution-ventilation": "整體換氣與稀釋通風",
  "local-exhaust": "局部排氣風量",
  "risk-matrix": "風險矩陣",
  "concentration-conversion": "化學品濃度換算",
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
      { label: "單位統一", detail: unitStep(formula.domain, formula.problemType) },
      ...buildFormulaCalculationSteps(formulaKey, variables),
      { label: "最後四捨五入", detail: `保留完整中間值，最後取至小數點後${formula.precision}位，得${formatFormulaValue(numericAnswer, formula.precision)}${formula.resultUnit}。` },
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
    versionNote: "依官方一手來源與明示假設產生之自編同型練習，非保密原題",
    verifiedAt: "2026-08-22",
    status: "verified",
  };
}

function unitStep(domain, problemType) {
  if (domain === "risk-matrix") return "採題示公司自訂5×5乘積尺度；不將此尺度視為法定唯一矩陣。";
  if (domain === "concentration-conversion") return "百分比與ppm依10,000倍換算；涉及mg/m³時確認25°C、1 atm及分子量。";
  if (problemType === "unit-conversion" || problemType === "cross-formula-integration") {
    return "先將秒、分鐘、公分、毫米或體積流率統一為公式卡指定單位，再代入。";
  }
  return "題值已採公式卡所列相容單位；分母與幾何截面須大於零。";
}

function makeFamily(prefix, formulaKey, variableSets, offset = 0) {
  return variableSets.map((variables, index) => createQuestion({
    id: `SG-${prefix}-${String(index + 1).padStart(3, "0")}`,
    index: offset + index,
    formulaKey,
    variables,
  }));
}

const ventilationQuestions = [
  ...makeFamily("VENT-DIR", "ventilation-ach", [
    { flowM3Min: 6, roomVolumeM3: 120 },
    { flowM3Min: 12, roomVolumeM3: 180 },
    { flowM3Min: 8.5, roomVolumeM3: 255 },
    { flowM3Min: 15, roomVolumeM3: 240 },
    { flowM3Min: 7.25, roomVolumeM3: 150 },
  ]),
  ...makeFamily("VENT-UNIT", "ventilation-ach-m3s", [
    { flowM3S: 0.2, roomVolumeM3: 120 },
    { flowM3S: 0.35, roomVolumeM3: 210 },
    { flowM3S: 0.5, roomVolumeM3: 300 },
    { flowM3S: 0.125, roomVolumeM3: 90 },
    { flowM3S: 0.3335, roomVolumeM3: 200 },
  ], 5),
  ...makeFamily("VENT-REV", "ventilation-volume-reverse", [
    { flowM3Min: 10, ach: 5 },
    { flowM3Min: 12, ach: 6 },
    { flowM3Min: 8, ach: 4 },
    { flowM3Min: 15, ach: 7.5 },
    { flowM3Min: 9.335, ach: 4.5 },
  ], 10),
  ...makeFamily("VENT-INT", "ventilation-integrated", [
    { targetAirChanges: 3, lengthM: 10, widthM: 6, heightM: 3, durationMinutes: 30 },
    { targetAirChanges: 4, lengthM: 8, widthM: 5, heightM: 3, durationMinutes: 20 },
    { targetAirChanges: 2.5, lengthM: 12, widthM: 7, heightM: 3.5, durationMinutes: 45 },
    { targetAirChanges: 6, lengthM: 6, widthM: 4, heightM: 2.8, durationMinutes: 60 },
    { targetAirChanges: 3.5, lengthM: 9.5, widthM: 5.5, heightM: 3.2, durationMinutes: 25 },
  ], 15),
];

const localExhaustQuestions = [
  ...makeFamily("LEV-DIR", "local-exhaust-rectangular", [
    { velocityMS: 2.5, widthM: 1.2, heightM: 0.5 },
    { velocityMS: 4, widthM: 0.8, heightM: 0.4 },
    { velocityMS: 6.5, widthM: 0.6, heightM: 0.35 },
    { velocityMS: 3.2, widthM: 1.1, heightM: 0.45 },
    { velocityMS: 5.005, widthM: 0.5, heightM: 0.4 },
  ]),
  ...makeFamily("LEV-UNIT", "local-exhaust-rectangular-cm", [
    { velocityMS: 10, widthCm: 50, heightCm: 40 },
    { velocityMS: 8, widthCm: 60, heightCm: 30 },
    { velocityMS: 12, widthCm: 45, heightCm: 25 },
    { velocityMS: 7.5, widthCm: 80, heightCm: 35 },
    { velocityMS: 9.335, widthCm: 55, heightCm: 22 },
  ], 5),
  ...makeFamily("LEV-REV", "local-exhaust-velocity-reverse", [
    { flowM3S: 1.2, widthM: 1.2, heightM: 0.5 },
    { flowM3S: 0.96, widthM: 0.8, heightM: 0.4 },
    { flowM3S: 1.5, widthM: 0.75, heightM: 0.5 },
    { flowM3S: 2.1, widthM: 1, heightM: 0.35 },
    { flowM3S: 1.005, widthM: 0.5, heightM: 0.4 },
  ], 10),
  ...makeFamily("LEV-INT", "local-exhaust-circular-integrated", [
    { velocityMS: 10, diameterMm: 500 },
    { velocityMS: 8, diameterMm: 400 },
    { velocityMS: 12, diameterMm: 350 },
    { velocityMS: 7.5, diameterMm: 600 },
    { velocityMS: 9.335, diameterMm: 275 },
  ], 15),
];

const riskQuestions = [
  ...makeFamily("RISK-DIR", "risk-score", [
    { likelihood: 4, severity: 5 },
    { likelihood: 1, severity: 1 },
    { likelihood: 5, severity: 5 },
    { likelihood: 3, severity: 4 },
    { likelihood: 2, severity: 3 },
  ]),
  ...makeFamily("RISK-UNIT", "risk-score-percent", [
    { likelihood: 4, severity: 3 },
    { likelihood: 5, severity: 4 },
    { likelihood: 2, severity: 2 },
    { likelihood: 3, severity: 5 },
    { likelihood: 1, severity: 4 },
  ], 5),
  ...makeFamily("RISK-REV", "risk-severity-reverse", [
    { targetRisk: 15, likelihood: 3 },
    { targetRisk: 20, likelihood: 4 },
    { targetRisk: 8, likelihood: 2 },
    { targetRisk: 12, likelihood: 4 },
    { targetRisk: 5, likelihood: 1 },
  ], 10),
  ...makeFamily("RISK-INT", "risk-priority-integrated", [
    { likelihood1: 4, severity1: 4, likelihood2: 5, severity2: 3 },
    { likelihood1: 2, severity1: 5, likelihood2: 4, severity2: 3 },
    { likelihood1: 3, severity1: 3, likelihood2: 2, severity2: 5 },
    { likelihood1: 5, severity1: 5, likelihood2: 4, severity2: 5 },
    { likelihood1: 1, severity1: 4, likelihood2: 2, severity2: 2 },
  ], 15),
];

const concentrationQuestions = [
  ...makeFamily("CONC-DIR", "concentration-percent-to-ppm", [
    { percentVv: 2.5 },
    { percentVv: 0.1 },
    { percentVv: 1.25 },
    { percentVv: 0.035 },
    { percentVv: 0.0001005 },
  ]),
  ...makeFamily("CONC-UNIT", "concentration-ppm-to-percent", [
    { ppm: 12_500 },
    { ppm: 1_000 },
    { ppm: 350 },
    { ppm: 25_000 },
    { ppm: 100.5 },
  ], 5),
  ...makeFamily("CONC-REV", "concentration-ppm-to-mgm3", [
    { ppm: 100, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 },
    { ppm: 50, molecularWeight: 28.01, temperatureC: 25, pressureAtm: 1 },
    { ppm: 25, molecularWeight: 30.03, temperatureC: 25, pressureAtm: 1 },
    { ppm: 250, molecularWeight: 58.08, temperatureC: 25, pressureAtm: 1 },
    { ppm: 35, molecularWeight: 17.03, temperatureC: 25, pressureAtm: 1 },
  ], 10),
  ...makeFamily("CONC-INT", "concentration-integrated", [
    { percentVv: 0.1, molecularWeight: 46.07, temperatureC: 25, pressureAtm: 1 },
    { percentVv: 0.05, molecularWeight: 28.01, temperatureC: 25, pressureAtm: 1 },
    { percentVv: 0.025, molecularWeight: 30.03, temperatureC: 25, pressureAtm: 1 },
    { percentVv: 0.2, molecularWeight: 58.08, temperatureC: 25, pressureAtm: 1 },
    { percentVv: 0.035, molecularWeight: 17.03, temperatureC: 25, pressureAtm: 1 },
  ], 15),
];

export const ventilationRiskConcentrationQuestions = Object.freeze([
  ...ventilationQuestions,
  ...localExhaustQuestions,
  ...riskQuestions,
  ...concentrationQuestions,
]);
