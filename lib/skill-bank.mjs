import {
  buildFormulaPrompt,
  buildFormulaVerification,
  calculateFormula,
  formatFormulaValue,
  roundFormulaValue,
  skillFormulaDefinitions,
} from "./skill/formulas.mjs";
import { skillSourceRegistry } from "./skill/source-registry.mjs";
import { exposureNoiseHeatQuestions } from "./skill/generators/exposure-noise-heat.mjs";
import { ventilationRiskConcentrationQuestions } from "./skill/generators/ventilation-risk-concentration.mjs";

const STATS_URL = "https://osha-performance.osha.gov.tw/common/Download.ashx?id=36&t=download";

const round2 = (value) => roundFormulaValue(value, 2);
const stageFor = (index) => index < 15 ? "beginner" : index < 35 ? "stable" : "must-pass";
const display = (value) => formatFormulaValue(Number(value), 2);

export const skillFormulaCatalog = Object.values(skillFormulaDefinitions).map((definition) => ({
  key: definition.key,
  title: definition.title,
  formula: definition.expression,
  check: definition.check,
}));

export function recalculateSkillAnswer(question) {
  return calculateFormula(question.formulaKey, question.variables);
}

function baseQuestion({ id, index, formulaKey, variables, explanation }) {
  const formula = skillFormulaDefinitions[formulaKey];
  const canonicalSource = skillSourceRegistry[formula.sourceRefs[0].sourceId];
  const draft = {
    id,
    stage: stageFor(index),
    exam: "skill",
    type: "numeric",
    category: "職災統計公式訓練",
    points: 10,
    prompt: buildFormulaPrompt(formulaKey, variables),
    variables,
    formulaKey,
    skillDomain: formula.domain,
    problemType: formula.problemType,
    origin: "formula-generated",
    tolerance: formula.tolerance,
    explanationStatus: "full",
    explanation,
    sourceTitle: "勞動部職安署：各行業總合傷害指數附註",
    sourceUrl: STATS_URL,
    sourceGrade: "A",
    sourceVersion: "公式查核版 2026-08-19",
    versionNote: "依職安署統計公式產生之自編計算練習，非保密原題",
    verifiedAt: "2026-08-19",
    status: "verified",
  };
  const numericAnswer = recalculateSkillAnswer(draft);
  const formulaCard = {
    title: formula.title,
    expression: formula.expression,
    variableUnits: { ...formula.variableUnits },
    variables: { ...variables },
    precision: formula.precision,
    tolerance: formula.tolerance,
  };
  const knownValues = Object.keys(formula.variableUnits)
    .map((key) => `${formula.variableLabels[key]}＝${variables[key]}${formula.variableUnits[key]}`)
    .join("；");
  const solutionSteps = [
    { label: "圈出所求", detail: `本題要求${formula.title}。` },
    { label: "抄寫已知量與單位", detail: knownValues },
    { label: "選公式", detail: formula.expression },
    { label: "單位統一", detail: "題目所列數值已依公式所需單位統一，可直接代入。" },
    { label: "公式代入", detail: explanation },
    { label: "最後四捨五入", detail: `中間值不先截斷，最後取至小數點後 ${formula.precision} 位，得 ${display(numericAnswer)}${formula.resultUnit}。` },
  ];
  return {
    ...draft,
    numericAnswer,
    answerDisplay: display(numericAnswer),
    formulaCard,
    solutionSteps,
    verification: buildFormulaVerification(formulaKey, variables, numericAnswer),
    quickTip: formula.quickTip,
    lossWarning: formula.lossWarning,
    sourceRefs: formula.sourceRefs.map((sourceRef) => ({ ...sourceRef })),
    sourceTitle: canonicalSource.title,
    sourceUrl: canonicalSource.url,
    sourceGrade: canonicalSource.grade,
    sourceVersion: canonicalSource.version,
  };
}

const generated = [];
const hourMultipliers = [1, 2, 4, 5, 8];

for (let index = 0; index < 50; index += 1) {
  const sequence = index + 1;
  const hours = 500_000 * hourMultipliers[index % hourMultipliers.length];
  const injuries = sequence;
  const fr = round2(injuries * 1_000_000 / hours);
  generated.push(baseQuestion({
    id: `SG-FR-${String(sequence).padStart(3, "0")}`, index, formulaKey: "fr",
    variables: { injuries, hours },
    prompt: `某事業單位失能傷害次數為${injuries}人次，總經歷工時為${hours.toLocaleString("en-US")}小時。求失能傷害頻率 FR（取至小數點後2位）。`,
    explanation: `FR＝失能傷害次數×1,000,000÷總經歷工時＝${injuries}×1,000,000÷${hours.toLocaleString("en-US")}＝${display(fr)}。`,
  }));

  const lostDays = 10 + sequence * 3;
  const sr = round2(lostDays * 1_000_000 / hours);
  generated.push(baseQuestion({
    id: `SG-SR-${String(sequence).padStart(3, "0")}`, index, formulaKey: "sr",
    variables: { lostDays, hours },
    prompt: `某事業單位總損失工作日數為${lostDays}日，總經歷工時為${hours.toLocaleString("en-US")}小時。求失能傷害嚴重率 SR（取至小數點後2位）。`,
    explanation: `SR＝總損失工作日數×1,000,000÷總經歷工時＝${lostDays}×1,000,000÷${hours.toLocaleString("en-US")}＝${display(sr)}。`,
  }));

  const indexFr = round2(0.5 + sequence * 0.13);
  const indexSr = 12 + sequence * 4;
  const combined = round2(Math.sqrt(indexFr * indexSr / 1_000));
  generated.push(baseQuestion({
    id: `SG-IDX-${String(sequence).padStart(3, "0")}`, index, formulaKey: "index",
    variables: { fr: indexFr, sr: indexSr },
    prompt: `已知 FR＝${display(indexFr)}、SR＝${display(indexSr)}，求總合傷害指數（取至小數點後2位）。`,
    explanation: `總合傷害指數＝√(FR×SR÷1,000)＝√(${display(indexFr)}×${display(indexSr)}÷1,000)＝${display(combined)}。`,
  }));

  const reverseInjuries = sequence;
  const reverseFr = reverseInjuries * 1_000_000 / hours;
  generated.push(baseQuestion({
    id: `SG-FRR-${String(sequence).padStart(3, "0")}`, index, formulaKey: "fr-reverse",
    variables: { fr: reverseFr, hours },
    prompt: `某事業單位 FR＝${display(reverseFr)}，總經歷工時為${hours.toLocaleString("en-US")}小時。反求失能傷害次數。`,
    explanation: `失能傷害次數＝FR×總經歷工時÷1,000,000＝${display(reverseFr)}×${hours.toLocaleString("en-US")}÷1,000,000＝${display(reverseInjuries)}人次。`,
  }));

  const reverseDays = 5 * sequence;
  const reverseSr = reverseDays * 1_000_000 / hours;
  generated.push(baseQuestion({
    id: `SG-SRR-${String(sequence).padStart(3, "0")}`, index, formulaKey: "sr-reverse",
    variables: { sr: reverseSr, hours },
    prompt: `某事業單位 SR＝${display(reverseSr)}，總經歷工時為${hours.toLocaleString("en-US")}小時。反求總損失工作日數。`,
    explanation: `總損失工作日數＝SR×總經歷工時÷1,000,000＝${display(reverseSr)}×${hours.toLocaleString("en-US")}÷1,000,000＝${display(reverseDays)}日。`,
  }));
}

export const skillFormulaQuestions = [
  ...generated,
  ...exposureNoiseHeatQuestions,
  ...ventilationRiskConcentrationQuestions,
];
