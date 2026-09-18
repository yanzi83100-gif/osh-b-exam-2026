import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

import { scoreQuestion } from "../lib/exam-logic.mjs";
import {
  officialAcademicQuestions,
  questionBankSummary,
  skillPracticeQuestions,
} from "../lib/questions.mjs";
import { skillFormulaDefinitions } from "../lib/skill/formulas.mjs";
import { buildSkillSolutionModel } from "../lib/skill/presentation.mjs";
import {
  getSkillDrawSummary,
  getSkillQuestionPool,
  selectSkillQuestions,
  skillDomainOptions,
  skillProblemTypeOptions,
  skillStageOptions,
} from "../lib/skill/selection.mjs";
import { skillSourceRegistry } from "../lib/skill/source-registry.mjs";

const newDomains = [
  "mixed-exposure",
  "noise-dose",
  "wbgt",
  "dilution-ventilation",
  "local-exhaust",
  "risk-matrix",
  "concentration-conversion",
];
const problemTypes = [
  "direct-substitution",
  "unit-conversion",
  "reverse-unknown",
  "cross-formula-integration",
];
const sectionLabels = ["公式卡", "解題步驟", "驗算", "快解提示", "失分警報", "官方依據"];
const sectionKeys = ["formulaCard", "solutionSteps", "verification", "quickTip", "lossWarning", "officialSources"];
const onlineSkillPresentation = Object.freeze({
  domains: Object.fromEntries(skillDomainOptions),
  problemTypes: Object.fromEntries(skillProblemTypeOptions),
  resultUnits: Object.fromEntries(Object.values(skillFormulaDefinitions).map((definition) => [definition.key, definition.resultUnit])),
  sources: skillSourceRegistry,
});

// This table is intentionally independent of skillFormulaDefinitions and
// calculateFormula(). It is the release oracle: adding or changing a formula
// requires an explicit, hand-reviewed arithmetic entry here.
const formulaOracle = Object.freeze({
  fr: formula("occupational-injury-statistics", "direct-substitution", ["injuries", "hours"], (v) => v.injuries * 1_000_000 / v.hours),
  sr: formula("occupational-injury-statistics", "direct-substitution", ["lostDays", "hours"], (v) => v.lostDays * 1_000_000 / v.hours),
  index: formula("occupational-injury-statistics", "cross-formula-integration", ["fr", "sr"], (v) => Math.sqrt(v.fr * v.sr / 1_000)),
  "fr-reverse": formula("occupational-injury-statistics", "reverse-unknown", ["fr", "hours"], (v) => v.fr * v.hours / 1_000_000),
  "sr-reverse": formula("occupational-injury-statistics", "reverse-unknown", ["sr", "hours"], (v) => v.sr * v.hours / 1_000_000),
  "mixed-exposure-ratio": formula("mixed-exposure", "direct-substitution", ["concentration1", "limit1", "concentration2", "limit2"], (v) => v.concentration1 / v.limit1 + v.concentration2 / v.limit2),
  "mixed-exposure-percent": formula("mixed-exposure", "unit-conversion", ["percentOfLimit1", "percentOfLimit2"], (v) => v.percentOfLimit1 / 100 + v.percentOfLimit2 / 100),
  "mixed-exposure-reverse": formula("mixed-exposure", "reverse-unknown", ["targetRatio", "concentration1", "limit1", "limit2"], (v) => (v.targetRatio - v.concentration1 / v.limit1) * v.limit2),
  "mixed-exposure-integrated": formula("mixed-exposure", "cross-formula-integration", ["concentration1", "limit1", "percentOfLimit2", "percentOfLimit3"], (v) => v.concentration1 / v.limit1 + v.percentOfLimit2 / 100 + v.percentOfLimit3 / 100),
  "noise-dose-ratio": formula("noise-dose", "direct-substitution", ["actualHours", "allowableHours"], (v) => v.actualHours / v.allowableHours * 100),
  "noise-dose-minutes": formula("noise-dose", "unit-conversion", ["actualMinutes", "allowableHours"], (v) => v.actualMinutes / (v.allowableHours * 60) * 100),
  "noise-dose-reverse": formula("noise-dose", "reverse-unknown", ["targetDosePercent", "allowableHours"], (v) => v.targetDosePercent / 100 * v.allowableHours),
  "noise-dose-integrated": formula("noise-dose", "cross-formula-integration", ["level1Db", "actual1Hours", "level2Db", "actual2Hours"], (v) => (
    v.actual1Hours / (8 * 2 ** ((90 - v.level1Db) / 5))
    + v.actual2Hours / (8 * 2 ** ((90 - v.level2Db) / 5))
  ) * 100),
  "wbgt-no-solar": formula("wbgt", "direct-substitution", ["naturalWetBulbC", "globeC"], (v) => 0.7 * v.naturalWetBulbC + 0.3 * v.globeC),
  "wbgt-solar": formula("wbgt", "direct-substitution", ["naturalWetBulbC", "globeC", "dryBulbC"], (v) => 0.7 * v.naturalWetBulbC + 0.2 * v.globeC + 0.1 * v.dryBulbC),
  "wbgt-reverse-wet-bulb": formula("wbgt", "reverse-unknown", ["wbgtC", "globeC"], (v) => (v.wbgtC - 0.3 * v.globeC) / 0.7),
  "wbgt-time-weighted": formula("wbgt", "cross-formula-integration", ["noSolarWetBulbC", "noSolarGlobeC", "noSolarMinutes", "solarWetBulbC", "solarGlobeC", "solarDryBulbC", "solarHours"], (v) => {
    const noSolar = 0.7 * v.noSolarWetBulbC + 0.3 * v.noSolarGlobeC;
    const solar = 0.7 * v.solarWetBulbC + 0.2 * v.solarGlobeC + 0.1 * v.solarDryBulbC;
    const solarMinutes = v.solarHours * 60;
    return (noSolar * v.noSolarMinutes + solar * solarMinutes) / (v.noSolarMinutes + solarMinutes);
  }),
  "wbgt-integrated": formula("wbgt", "unit-conversion", ["wbgt1C", "time1Minutes", "wbgt2C", "time2Hours"], (v) => (
    v.wbgt1C * v.time1Minutes + v.wbgt2C * v.time2Hours * 60
  ) / (v.time1Minutes + v.time2Hours * 60)),
  "ventilation-ach": formula("dilution-ventilation", "direct-substitution", ["flowM3Min", "roomVolumeM3"], (v) => v.flowM3Min * 60 / v.roomVolumeM3),
  "ventilation-ach-m3s": formula("dilution-ventilation", "unit-conversion", ["flowM3S", "roomVolumeM3"], (v) => v.flowM3S * 60 * 60 / v.roomVolumeM3),
  "ventilation-volume-reverse": formula("dilution-ventilation", "reverse-unknown", ["flowM3Min", "ach"], (v) => v.flowM3Min * 60 / v.ach),
  "ventilation-integrated": formula("dilution-ventilation", "cross-formula-integration", ["targetAirChanges", "lengthM", "widthM", "heightM", "durationMinutes"], (v) => v.targetAirChanges * v.lengthM * v.widthM * v.heightM / (v.durationMinutes * 60)),
  "local-exhaust-rectangular": formula("local-exhaust", "direct-substitution", ["velocityMS", "widthM", "heightM"], (v) => v.velocityMS * v.widthM * v.heightM),
  "local-exhaust-rectangular-cm": formula("local-exhaust", "unit-conversion", ["velocityMS", "widthCm", "heightCm"], (v) => v.velocityMS * (v.widthCm / 100) * (v.heightCm / 100) * 60),
  "local-exhaust-velocity-reverse": formula("local-exhaust", "reverse-unknown", ["flowM3S", "widthM", "heightM"], (_v, displayed) => (
    exactDisplayedQuotient(displayed.flowM3S, [displayed.widthM, displayed.heightM])
  )),
  "local-exhaust-circular-integrated": formula("local-exhaust", "cross-formula-integration", ["velocityMS", "diameterMm"], (v) => v.velocityMS * Math.PI * (v.diameterMm / 1_000) ** 2 / 4 * 60),
  "risk-score": formula("risk-matrix", "direct-substitution", ["likelihood", "severity"], (v) => v.likelihood * v.severity),
  "risk-score-percent": formula("risk-matrix", "unit-conversion", ["likelihood", "severity"], (v) => v.likelihood * v.severity / 25 * 100),
  "risk-severity-reverse": formula("risk-matrix", "reverse-unknown", ["targetRisk", "likelihood"], (v) => v.targetRisk / v.likelihood),
  "risk-priority-integrated": formula("risk-matrix", "cross-formula-integration", ["likelihood1", "severity1", "likelihood2", "severity2"], (v) => Math.max(v.likelihood1 * v.severity1, v.likelihood2 * v.severity2)),
  "concentration-percent-to-ppm": formula("concentration-conversion", "direct-substitution", ["percentVv"], (v) => v.percentVv * 10_000),
  "concentration-ppm-to-percent": formula("concentration-conversion", "unit-conversion", ["ppm"], (v) => v.ppm / 10_000),
  "concentration-ppm-to-mgm3": formula("concentration-conversion", "reverse-unknown", ["ppm", "molecularWeight", "temperatureC", "pressureAtm"], (v) => v.ppm * v.molecularWeight / 24.45),
  "concentration-integrated": formula("concentration-conversion", "cross-formula-integration", ["percentVv", "molecularWeight", "temperatureC", "pressureAtm"], (v) => v.percentVv * 10_000 * v.molecularWeight / 24.45),
});

function formula(domain, problemType, variables, calculate) {
  return Object.freeze({
    domain,
    problemType,
    variables: Object.freeze(variables),
    precision: 2,
    tolerance: 0.005,
    calculate,
  });
}

const sourceOracle = Object.freeze({
  statsFr: Object.freeze({
    sourceId: "osha-occupational-injury-statistics",
    locator: "各行業總合傷害指數表附註：失能傷害頻率（FR）公式",
  }),
  statsSr: Object.freeze({
    sourceId: "osha-occupational-injury-statistics",
    locator: "各行業總合傷害指數表附註：失能傷害嚴重率（SR）公式",
  }),
  statsIndex: Object.freeze({
    sourceId: "osha-occupational-injury-statistics",
    locator: "各行業總合傷害指數表附註：總合傷害指數公式",
  }),
  mixed: Object.freeze({
    sourceId: "mol-permissible-exposure-standards",
    locator: "第9條：二種以上有害物相加效應Σ(Ci/Ti)，總和大於1即超出容許濃度",
  }),
  noise: Object.freeze({
    sourceId: "mol-occupational-safety-health-facilities-rules",
    locator: "第300條第1款第1目至第3目及附表：音壓級與工作日容許暴露時間表、多音壓級暴露時間比值總和與5分貝交換率",
  }),
  wbgt: Object.freeze({
    sourceId: "mol-high-temperature-work-rest-standard",
    locator: "第3條第1項第1款、第2款及第2項：有日曬、無日曬及時量平均WBGT公式",
  }),
  ventilation: Object.freeze({
    sourceId: "niosh-ventilation-faq",
    locator: "Ventilation FAQs，FAQ 7 Example 1：ACH = [Q × 60] / room volume；air change 與 60-minute ACH 定義",
  }),
  localExhaust: Object.freeze({
    sourceId: "us-osha-ventilation-technical-manual",
    locator: "Section III, Chapter 3，Measurements item 1及Appendix III:3-2 Glossary：Area (A)、Slot Velocity (Vs = Q/A)、Volume Flow Rate (Q)",
  }),
  risk: Object.freeze({
    sourceId: "taiwan-osha-risk-assessment-guide",
    locator: "風險評估技術指引第1頁：指引方法並非唯一；第3至4頁：風險為嚴重度與可能性之組合、事業單位可自行設計等級基準及控制優先順序",
  }),
  concentrationPercent: Object.freeze({
    sourceId: "us-osha-direct-reading-otm",
    locator: "Section II, Chapter 3，Direct-reading instruments：1 percent = 10,000 ppm",
  }),
  concentrationMass: Object.freeze({
    sourceId: "niosh-oeb-conversion-calculator",
    locator: "Conversion Calculator，mg/m³ to ppm or ppm to mg/m³：25°C、1 atm；X ppm = Y mg/m³ × 24.45 / molecular weight",
  }),
});

const formulaSourceOracle = Object.freeze(Object.fromEntries([
  [["fr", "fr-reverse"], [sourceOracle.statsFr]],
  [["sr", "sr-reverse"], [sourceOracle.statsSr]],
  [["index"], [sourceOracle.statsIndex]],
  [["mixed-exposure-ratio", "mixed-exposure-percent", "mixed-exposure-reverse", "mixed-exposure-integrated"], [sourceOracle.mixed]],
  [["noise-dose-ratio", "noise-dose-minutes", "noise-dose-reverse", "noise-dose-integrated"], [sourceOracle.noise]],
  [["wbgt-no-solar", "wbgt-solar", "wbgt-reverse-wet-bulb", "wbgt-time-weighted", "wbgt-integrated"], [sourceOracle.wbgt]],
  [["ventilation-ach", "ventilation-ach-m3s", "ventilation-volume-reverse", "ventilation-integrated"], [sourceOracle.ventilation]],
  [["local-exhaust-rectangular", "local-exhaust-rectangular-cm", "local-exhaust-velocity-reverse", "local-exhaust-circular-integrated"], [sourceOracle.localExhaust]],
  [["risk-score", "risk-score-percent", "risk-severity-reverse", "risk-priority-integrated"], [sourceOracle.risk]],
  [["concentration-percent-to-ppm", "concentration-ppm-to-percent"], [sourceOracle.concentrationPercent]],
  [["concentration-ppm-to-mgm3"], [sourceOracle.concentrationMass]],
  [["concentration-integrated"], [sourceOracle.concentrationPercent, sourceOracle.concentrationMass]],
].flatMap(([keys, references]) => keys.map((key) => [key, references]))));

function exactKeys(value, expected) {
  return value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).sort().join("\u0000") === [...expected].sort().join("\u0000");
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function promptContainsDisplayedValue(prompt, displayedValue) {
  const normalizedPrompt = String(prompt).normalize("NFKC").replaceAll(",", "");
  const normalizedValue = String(displayedValue).normalize("NFKC").replaceAll(",", "");
  return new RegExp(`(^|[^\\d.])${escapeRegExp(normalizedValue)}(?=$|[^\\d.])`, "u")
    .test(normalizedPrompt);
}

function parseDisplayedNumber(value) {
  const normalized = String(value).normalize("NFKC").replaceAll(",", "").trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/u.test(normalized)) return Number.NaN;
  return Number(normalized);
}

function displayedFraction(value) {
  const normalized = String(value).normalize("NFKC").replaceAll(",", "").trim();
  const match = /^(-?)(\d+)(?:\.(\d+))?$/u.exec(normalized);
  if (!match) throw new RangeError(`invalid displayed decimal: ${value}`);
  const [, sign, whole, fraction = ""] = match;
  const numerator = BigInt(`${sign}${whole}${fraction}`);
  return { numerator, denominator: 10n ** BigInt(fraction.length) };
}

function exactDisplayedQuotient(numeratorValue, denominatorFactors) {
  const numerator = displayedFraction(numeratorValue);
  let resultNumerator = numerator.numerator;
  let resultDenominator = numerator.denominator;
  for (const factorValue of denominatorFactors) {
    const factor = displayedFraction(factorValue);
    resultNumerator *= factor.denominator;
    resultDenominator *= factor.numerator;
  }
  if (resultDenominator === 0n) throw new RangeError("displayed denominator must not be zero");
  return Number(resultNumerator) / Number(resultDenominator);
}

function independentRoundHalfUp(value, precision = 2) {
  const negative = value < 0;
  const [coefficient, exponentText = "0"] = Math.abs(value).toString().toLowerCase().split("e");
  const [whole, fraction = ""] = coefficient.split(".");
  const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/u, "") || "0";
  const shift = Number(exponentText) - fraction.length + precision;
  let rounded;
  if (shift >= 0) {
    rounded = BigInt(digits) * 10n ** BigInt(shift);
  } else {
    const divisor = 10n ** BigInt(-shift);
    const coefficientInteger = BigInt(digits);
    const quotient = coefficientInteger / divisor;
    const remainder = coefficientInteger % divisor;
    rounded = quotient + (remainder * 2n >= divisor ? 1n : 0n);
  }
  const output = rounded.toString().padStart(precision + 1, "0");
  const decimal = precision === 0
    ? output
    : `${output.slice(0, -precision)}.${output.slice(-precision)}`;
  return Number(`${negative ? "-" : ""}${decimal}`);
}

function questionReleaseErrors(question) {
  const errors = [];
  const oracle = formulaOracle[question?.formulaKey];
  if (!oracle) return [`${question?.id ?? "missing-id"}: formulaKey has no independent release oracle`];
  const definition = skillFormulaDefinitions[question.formulaKey];
  if (!definition) errors.push(`${question.id}: formulaKey is not registered`);
  if (question.skillDomain !== oracle.domain || definition?.domain !== oracle.domain) {
    errors.push(`${question.id}: domain differs from the independent oracle`);
  }
  if (question.problemType !== oracle.problemType || definition?.problemType !== oracle.problemType) {
    errors.push(`${question.id}: problem type differs from the independent oracle`);
  }
  if (definition?.precision !== oracle.precision) errors.push(`${question.id}: definition precision differs from the independent oracle`);
  if (definition?.tolerance !== oracle.tolerance) errors.push(`${question.id}: definition tolerance differs from the independent oracle`);
  if (question.tolerance !== oracle.tolerance) errors.push(`${question.id}: tolerance differs from the independent oracle`);
  if (!exactKeys(question.variables, oracle.variables)) errors.push(`${question.id}: calculation variable keys drifted`);

  const card = question.formulaCard;
  if (!card || typeof card !== "object") {
    errors.push(`${question.id}: missing formulaCard`);
  } else {
    if (card.title !== definition?.title || card.expression !== definition?.expression) {
      errors.push(`${question.id}: formulaCard title or expression differs from the registered definition`);
    }
    if (card.precision !== oracle.precision || card.tolerance !== oracle.tolerance) {
      errors.push(`${question.id}: formulaCard precision or tolerance differs from the independent oracle`);
    }
    if (!exactKeys(card.variables, oracle.variables)) errors.push(`${question.id}: formulaCard variable keys drifted`);
    if (!exactKeys(card.variableUnits, oracle.variables)) errors.push(`${question.id}: formulaCard unit keys drifted`);
    for (const key of oracle.variables) {
      if (!Object.is(card.variables?.[key], question.variables?.[key])) {
        errors.push(`${question.id}: formulaCard variable ${key} differs from calculation variables`);
      }
      if (card.variableUnits?.[key] !== definition?.variableUnits?.[key]) {
        errors.push(`${question.id}: formulaCard unit ${key} differs from the registered definition`);
      }
    }
  }
  if (!Array.isArray(question.solutionSteps) || question.solutionSteps.length === 0) errors.push(`${question.id}: missing solutionSteps`);
  if (!question.verification || !hasText(question.verification.method) || !hasText(question.verification.detail) || !hasText(question.verification.result)) {
    errors.push(`${question.id}: missing verification`);
  }
  if (!hasText(question.quickTip)) errors.push(`${question.id}: missing quickTip`);
  if (!hasText(question.lossWarning)) errors.push(`${question.id}: missing lossWarning`);

  const displayed = question.verification?.metrics?.displayedVariables;
  if (!exactKeys(displayed, oracle.variables)) {
    errors.push(`${question.id}: displayed variable keys drifted`);
  } else {
    const parsed = Object.fromEntries(oracle.variables.map((key) => [key, parseDisplayedNumber(displayed[key])]));
    for (const key of oracle.variables) {
      if (!Number.isFinite(parsed[key]) || !Object.is(parsed[key], question.variables[key])) {
        errors.push(`${question.id}: displayed variable ${key} does not round-trip`);
      }
      if (!promptContainsDisplayedValue(question.prompt, displayed[key])) {
        errors.push(`${question.id}: prompt does not display ${key} as an independent numeric token`);
      }
    }
    if (Object.values(parsed).every(Number.isFinite)) {
      const expected = independentRoundHalfUp(oracle.calculate(parsed, displayed), oracle.precision);
      if (!Object.is(expected, question.numericAnswer)) errors.push(`${question.id}: independently recomputed answer differs`);
      if (question.answerDisplay !== expected.toFixed(oracle.precision)) errors.push(`${question.id}: answerDisplay differs from independent rounding`);
    }
  }

  const expectedSourceRefs = formulaSourceOracle[question.formulaKey];
  if (JSON.stringify(question.sourceRefs) !== JSON.stringify(expectedSourceRefs)) {
    errors.push(`${question.id}: formula-specific source locator differs from the independent oracle`);
  }
  if (!Array.isArray(question.sourceRefs) || question.sourceRefs.length === 0) {
    errors.push(`${question.id}: missing official source locator`);
  } else {
    for (const reference of question.sourceRefs) {
      const source = skillSourceRegistry[reference?.sourceId];
      if (!source || source.grade !== "A" || source.primaryOfficial !== true || !/^https:\/\//u.test(source.url)) {
        errors.push(`${question.id}: source is not registered primary official grade A`);
      }
      if (!hasText(reference?.locator) || !source?.locators?.includes(reference.locator)) {
        errors.push(`${question.id}: source locator is not an exact registered locator`);
      }
      if (/(?:tbd|todo|待補|待確認|unknown|第\s*[x○〇?])/iu.test(String(reference?.locator ?? ""))) {
        errors.push(`${question.id}: source locator contains a placeholder`);
      }
    }
  }
  return errors;
}

// Intentionally independent from buildSkillSolutionModel. This is the
// learner-visible presentation oracle: it checks which question field appears
// in which ordered section, rather than merely checking that labels exist in a
// bundle.
function skillPresentationErrors(model, question) {
  const errors = [];
  const expectedDomain = onlineSkillPresentation.domains[question.skillDomain] ?? question.skillDomain ?? "未分類領域";
  const expectedProblemType = onlineSkillPresentation.problemTypes[question.problemType] ?? question.problemType ?? "未分類題型";
  if (model?.summary?.label !== "查看術科完整解析") errors.push(`${question.id}: summary label is missing or wrong`);
  if (model?.summary?.detail !== `${expectedDomain} · ${expectedProblemType}`) errors.push(`${question.id}: summary detail binds the wrong fields`);
  if (!Array.isArray(model?.sections)) return [...errors, `${question.id}: sections are missing`];
  if (model.sections.length !== 6) errors.push(`${question.id}: expected six displayed sections`);

  for (const [index, expectedKey] of sectionKeys.entries()) {
    const section = model.sections[index];
    if (section?.key !== expectedKey) errors.push(`${question.id}: section ${index + 1} must be ${expectedKey}`);
    if (section?.heading !== sectionLabels[index]) errors.push(`${question.id}: ${expectedKey} heading is missing or wrong`);
  }

  const [formulaCard, solutionSteps, verification, quickTip, lossWarning, officialSources] = model.sections;
  const expectedVariables = Object.entries(question.formulaCard.variables).map(([key, value]) => ({
    key,
    value,
    unit: question.formulaCard.variableUnits[key],
  }));
  const expectedAnswer = `${question.answerDisplay}${skillFormulaDefinitions[question.formulaKey].resultUnit}`;
  if (formulaCard?.title !== question.formulaCard.title) errors.push(`${question.id}: formula title binds the wrong field`);
  if (formulaCard?.expression !== question.formulaCard.expression) errors.push(`${question.id}: formula expression binds the wrong field`);
  if (JSON.stringify(formulaCard?.variables) !== JSON.stringify(expectedVariables)) errors.push(`${question.id}: formula variables or units bind the wrong fields`);
  if (formulaCard?.answer !== expectedAnswer) errors.push(`${question.id}: standard answer display is missing or wrong`);
  if (JSON.stringify(solutionSteps?.steps) !== JSON.stringify(question.solutionSteps)) errors.push(`${question.id}: solution steps bind the wrong field`);
  if (verification?.method !== question.verification.method) errors.push(`${question.id}: verification method binds the wrong field`);
  if (verification?.detail !== question.verification.detail) errors.push(`${question.id}: verification detail binds the wrong field`);
  if (verification?.result !== question.verification.result) errors.push(`${question.id}: verification result binds the wrong field`);
  if (quickTip?.text !== question.quickTip) errors.push(`${question.id}: quick tip binds the wrong field`);
  if (lossWarning?.text !== question.lossWarning) errors.push(`${question.id}: loss warning binds the wrong field`);

  const expectedSources = question.sourceRefs.map((reference) => {
    const canonical = skillSourceRegistry[reference.sourceId];
    return {
      title: canonical?.title ?? reference.title ?? question.sourceTitle ?? reference.sourceId ?? "官方來源",
      url: canonical?.url ?? reference.url ?? question.sourceUrl,
      locator: reference.locator ?? "來源頁面",
    };
  });
  if (JSON.stringify(officialSources?.sources) !== JSON.stringify(expectedSources)) {
    errors.push(`${question.id}: official source title, URL, or locator is missing or binds the wrong field`);
  }
  return errors;
}

function auditSkillCorpus(questions, offlineQuestions = questions) {
  const errors = [];
  const formulaQuestions = questions.filter((question) => question.formulaKey);
  const legacyQuestions = questions.filter((question) => !question.formulaKey);
  if (questions.length !== 393) errors.push(`skill total is ${questions.length}, expected 393`);
  if (formulaQuestions.length !== 390) errors.push(`formula total is ${formulaQuestions.length}, expected 390`);
  if (legacyQuestions.length !== 3) errors.push(`legacy total is ${legacyQuestions.length}, expected 3`);
  if (new Set(questions.map(({ id }) => id)).size !== questions.length) errors.push("skill IDs are not unique");
  if (JSON.stringify(offlineQuestions) !== JSON.stringify(questions)) errors.push("offline skill payload differs from online payload");
  for (const question of formulaQuestions) errors.push(...questionReleaseErrors(question));

  for (const domain of newDomains) {
    const domainQuestions = formulaQuestions.filter((question) => question.skillDomain === domain);
    if (domainQuestions.length !== 20) errors.push(`${domain}: expected 20 questions, got ${domainQuestions.length}`);
    for (const problemType of problemTypes) {
      const count = domainQuestions.filter((question) => question.problemType === problemType).length;
      if (count !== 5) errors.push(`${domain}/${problemType}: expected 5 questions, got ${count}`);
    }
  }
  return errors;
}

function fakeNode(tagName = "div") {
  return {
    tagName,
    children: [],
    options: [],
    value: "",
    appendChild(child) { this.children.push(child); this.lastChild = child; return child; },
    classList: { add() {}, toggle() {} },
    setAttribute() {},
  };
}

async function createOfflineRuntime() {
  const html = await readFile(new URL("../public/osh-b-offline.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/giu)];
  assert.equal(scripts.length, 1, "offline artifact must contain one inline script");
  const elements = new Map();
  const optionValues = new Map([
    ["home-domain", ["all", ...skillDomainOptions.map(([value]) => value)]],
    ["home-type", ["all", ...skillProblemTypeOptions.map(([value]) => value)]],
  ]);
  const getElement = (id) => {
    if (!elements.has(id)) {
      const element = fakeNode();
      if (optionValues.has(id)) {
        element.value = "all";
        element.options = optionValues.get(id).map((value) => ({ value, disabled: false }));
      }
      elements.set(id, element);
    }
    return elements.get(id);
  };
  const context = vm.createContext({
    clearInterval() {},
    document: {
      createElement: fakeNode,
      createTextNode(value) { return { tagName: "#text", textContent: String(value), children: [] }; },
      getElementById: getElement,
      querySelectorAll() { return []; },
    },
    localStorage: { getItem() { return null; }, setItem() {} },
    scrollTo() {},
    setInterval() { return 1; },
  }, { codeGeneration: { strings: false, wasm: false } });
  new vm.Script(scripts[0][1]).runInContext(context, { timeout: 5_000 });
  return { context, html };
}

function readOfflineValue(context, expression) {
  return JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, context, { timeout: 10_000 }));
}

function independentPool({ stage, domain, problemType }) {
  return skillPracticeQuestions.filter((question) => (
    hasText(question.formulaKey)
    && question.status === "verified"
    && question.gradable !== false
    && !String(question.gradingStatus ?? "").startsWith("excluded-")
    && question.lawReviewStatus !== "pending-2026"
    && question.exam === "skill"
    && (stage === "must-pass" || question.stage === stage)
    && (domain === "all" || question.skillDomain === domain)
    && (problemType === "all" || question.problemType === problemType)
  ));
}

test("release inventory is exactly 393 = 390 formula + 3 honest legacy, with 140 new drills", () => {
  assert.deepEqual(auditSkillCorpus(skillPracticeQuestions), []);
  assert.equal(Object.keys(skillFormulaDefinitions).length, 34);
  assert.deepEqual(Object.keys(skillFormulaDefinitions).sort(), Object.keys(formulaOracle).sort());
  assert.equal(questionBankSummary.skillVerified, 393);
  assert.equal(questionBankSummary.skillRecalculable, 390);
  assert.deepEqual(
    skillPracticeQuestions.filter((question) => !question.formulaKey).map(({ id }) => id),
    ["S-001", "S-002", "S-003"],
  );
  assert.equal(
    skillPracticeQuestions.filter((question) => newDomains.includes(question.skillDomain)).length,
    140,
  );
});

test("all 390 answers recompute from displayed values through an independent 34-formula oracle", () => {
  const formulaQuestions = skillPracticeQuestions.filter((question) => question.formulaKey);
  assert.equal(formulaQuestions.length, 390);
  for (const question of formulaQuestions) {
    assert.deepEqual(questionReleaseErrors(question), [], question.id);
  }
});

test("release oracle rejects count-preserving and field-level corpus mutations", () => {
  const mutationCases = [
    ["duplicate ID", (questions) => { questions[1].id = questions[0].id; }, /IDs are not unique/u],
    ["missing field", (questions) => { delete questions.find((question) => question.formulaKey).quickTip; }, /missing quickTip/u],
    ["locator placeholder", (questions) => { questions.find((question) => question.formulaKey).sourceRefs[0].locator = "第X條"; }, /locator/u],
    ["domain drift", (questions) => { questions.find((question) => question.skillDomain === "mixed-exposure").skillDomain = "noise-dose"; }, /domain differs/u],
    ["display drift", (questions) => {
      const question = questions.find((item) => item.formulaKey === "ventilation-ach");
      question.verification.metrics.displayedVariables.flowM3Min = "999";
    }, /does not round-trip/u],
    ["learner-visible formula card drift", (questions) => {
      const question = questions.find((item) => item.id === "SG-VENT-DIR-001");
      question.formulaCard.variables.flowM3Min = 999;
    }, /formulaCard.*flowM3Min/u],
    ["learner-visible prompt drift", (questions) => {
      const question = questions.find((item) => item.id === "SG-VENT-DIR-001");
      question.prompt = question.prompt.replace("6m³/min", "999m³/min");
    }, /prompt.*flowM3Min/u],
    ["formula-specific locator drift", (questions) => {
      const question = questions.find((item) => item.id === "SG-FR-001");
      question.sourceRefs[0].locator = "各行業總合傷害指數表附註：失能傷害嚴重率（SR）公式";
    }, /formula-specific source locator/u],
    ["tolerance drift", (questions) => {
      const question = questions.find((item) => item.id === "SG-VENT-DIR-001");
      question.tolerance = 999;
    }, /tolerance/u],
    ["answer drift", (questions) => { questions.find((question) => question.formulaKey).numericAnswer += 1; }, /recomputed answer differs/u],
    ["count-preserving type swap", (questions) => {
      const left = questions.find((question) => question.formulaKey === "wbgt-integrated");
      const right = questions.find((question) => question.formulaKey === "wbgt-time-weighted");
      [left.problemType, right.problemType] = [right.problemType, left.problemType];
    }, /problem type differs/u],
  ];

  for (const [label, mutate, expected] of mutationCases) {
    const candidate = structuredClone(skillPracticeQuestions);
    mutate(candidate);
    const errors = auditSkillCorpus(candidate);
    assert.match(errors.join("\n"), expected, label);
  }

  const truncatedOffline = structuredClone(skillPracticeQuestions).slice(1);
  assert.match(
    auditSkillCorpus(skillPracticeQuestions, truncatedOffline).join("\n"),
    /offline skill payload differs/u,
  );
});

test("online and offline carry the complete skill payload and identical numeric scoring boundaries", async () => {
  const { context } = await createOfflineRuntime();
  const offlineSkill = readOfflineValue(context, "BANK.skill");
  const offlinePresentation = readOfflineValue(context, "SKILL_PRESENTATION");
  assert.deepEqual(offlineSkill, JSON.parse(JSON.stringify(skillPracticeQuestions)));
  assert.deepEqual(offlinePresentation.domains, Object.fromEntries(skillDomainOptions));
  assert.deepEqual(offlinePresentation.problemTypes, Object.fromEntries(skillProblemTypeOptions));
  assert.deepEqual(offlinePresentation.stages, Object.fromEntries(skillStageOptions));
  assert.deepEqual(offlinePresentation.sources, JSON.parse(JSON.stringify(skillSourceRegistry)));

  const offlineScores = readOfflineValue(context, `BANK.skill.filter(q=>q.formulaKey).map(q=>{
    const outside=1e-7;
    const tolerance=0.005;
    const cases=[
      q.numericAnswer,
      q.answerDisplay,
      q.numericAnswer+tolerance,
      q.numericAnswer-tolerance,
      q.numericAnswer+tolerance+outside,
      q.numericAnswer-tolerance-outside,
      "not-a-number"
    ];
    return cases.map(answer=>(answers[q.id]=answer,points(q)));
  })`);

  const formulaQuestions = skillPracticeQuestions.filter((question) => question.formulaKey);
  for (const [index, question] of formulaQuestions.entries()) {
    const outside = 1e-7;
    const tolerance = formulaOracle[question.formulaKey].tolerance;
    const answers = [
      question.numericAnswer,
      question.answerDisplay,
      question.numericAnswer + tolerance,
      question.numericAnswer - tolerance,
      question.numericAnswer + tolerance + outside,
      question.numericAnswer - tolerance - outside,
      "not-a-number",
    ];
    const expected = [question.points, question.points, question.points, question.points, 0, 0, 0];
    assert.deepEqual(answers.map((answer) => scoreQuestion(question, answer)), expected, `online ${question.id}`);
    assert.deepEqual(offlineScores[index], expected, `offline ${question.id}`);
  }
});

test("online render model binds all six sections in order and matches the offline runtime", async () => {
  const { context } = await createOfflineRuntime();
  const formulaQuestions = skillPracticeQuestions.filter((question) => question.formulaKey);
  const onlineModels = formulaQuestions.map((question) => buildSkillSolutionModel(question, onlineSkillPresentation));
  const offlineModels = readOfflineValue(
    context,
    "BANK.skill.filter(q=>q.formulaKey).map(q=>buildSkillSolutionModel(q,SKILL_PRESENTATION))",
  );
  assert.equal(onlineModels.length, 390);
  assert.deepEqual(offlineModels, JSON.parse(JSON.stringify(onlineModels)));
  for (const [index, model] of onlineModels.entries()) {
    assert.deepEqual(skillPresentationErrors(model, formulaQuestions[index]), [], formulaQuestions[index].id);
  }
});

test("render oracle rejects section swap, wrong-field binding, and missing display mutations", () => {
  const question = skillPracticeQuestions.find((item) => item.id === "SG-VENT-DIR-001");
  const base = buildSkillSolutionModel(question, onlineSkillPresentation);
  const mutations = [
    ["section swap", (model) => {
      [model.sections[2], model.sections[3]] = [model.sections[3], model.sections[2]];
    }, /section 3 must be verification|section 4 must be quickTip/u],
    ["wrong-field binding", (model) => {
      model.sections[3].text = question.lossWarning;
    }, /quick tip binds the wrong field/u],
    ["missing displayed answer", (model) => {
      delete model.sections[0].answer;
    }, /standard answer display is missing/u],
    ["missing displayed locator", (model) => {
      model.sections[5].sources[0].locator = "";
    }, /official source.*locator is missing/u],
    ["missing section", (model) => {
      model.sections.splice(4, 1);
    }, /expected six displayed sections|section 5 must be lossWarning/u],
  ];

  for (const [label, mutate, expected] of mutations) {
    const candidate = structuredClone(base);
    mutate(candidate);
    assert.match(skillPresentationErrors(candidate, question).join("\n"), expected, label);
  }
});

test("online artifact and executed offline renderer preserve six-section skill semantics", async () => {
  const { context, html } = await createOfflineRuntime();
  const offlineHeadings = readOfflineValue(
    context,
    "BANK.skill.filter(q=>q.formulaKey).map(q=>renderSkillSolution(q).children[1].children.map(section=>section.children[0].textContent))",
  );
  assert.equal(offlineHeadings.length, 390);
  for (const [index, headings] of offlineHeadings.entries()) {
    assert.deepEqual(headings, sectionLabels, skillPracticeQuestions.filter((question) => question.formulaKey)[index].id);
  }

  const componentSource = await readFile(new URL("../app/SkillSolutionPanel.tsx", import.meta.url), "utf8");
  assert.match(componentSource, /buildSkillSolutionModel\(question, skillPresentation\)/u);
  assert.match(componentSource, /model\.sections\.map/u);

  const assetsUrl = new URL("../dist/client/assets/", import.meta.url);
  const names = await readdir(assetsUrl);
  const clientCode = (await Promise.all(names
    .filter((name) => name.startsWith("ExamApp-") && name.endsWith(".js"))
    .map((name) => readFile(new URL(name, assetsUrl), "utf8")))).join("\n");
  const css = (await Promise.all(names
    .filter((name) => name.endsWith(".css"))
    .map((name) => readFile(new URL(name, assetsUrl), "utf8")))).join("\n");
  for (const label of sectionLabels) assert.match(clientCode, new RegExp(label), `online ${label}`);
  assert.match(clientCode, /skill-solution-panel/u);
  assert.match(clientCode, /details/u);
  assert.match(css, /@media\s*\((?:max-width:680px|width<=680px)\)[\s\S]*\.skill-solution-panel/u);
  assert.match(css, /\.skill-solution-body[^}]*content-visibility:auto/u);
  assert.match(css, /\.skill-solution-section[^}]*overflow-wrap:anywhere/u);
  assert.match(html, /@media\(max-width:680px\)[\s\S]*\.skill-solution-panel/u);
  assert.match(html, /\.skill-solution-body\{[^}]*content-visibility:auto/u);
  assert.match(html, /\.skill-filter-controls select\{[^}]*min-height:44px/u);
  assert.doesNotMatch(html, /<script[^>]+src=/iu);
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet/iu);
});

test("all 135 stage/domain/type states match an independent pool and never enable or overstate zero", async () => {
  const { context } = await createOfflineRuntime();
  const stages = skillStageOptions.map(([value]) => value);
  const domains = ["all", ...skillDomainOptions.map(([value]) => value)];
  const types = ["all", ...skillProblemTypeOptions.map(([value]) => value)];
  let visited = 0;

  for (const stage of stages) {
    for (const domain of domains) {
      for (const problemType of types) {
        visited += 1;
        const selection = { stage, domain, problemType };
        const serialized = JSON.stringify(selection);
        const expected = independentPool(selection);
        const expectedIds = expected.map(({ id }) => id);
        const expectedSummary = {
          availableCount: expected.length,
          drawCount: Math.min(10, expected.length),
          enabled: expected.length > 0,
        };
        const onlinePool = getSkillQuestionPool(skillPracticeQuestions, selection);
        const onlineSummary = getSkillDrawSummary(skillPracticeQuestions, selection);
        const onlineDraw = selectSkillQuestions(skillPracticeQuestions, selection, { random: () => 0.37 });
        const offlinePoolIds = readOfflineValue(context, `getSkillQuestionPool(BANK.skill,${serialized}).map(q=>q.id)`);
        const offlineSummary = readOfflineValue(context, `getSkillDrawSummary(BANK.skill,${serialized})`);
        const offlineDrawIds = readOfflineValue(context, `selectSkillQuestions(BANK.skill,${serialized},{random:()=>0.37}).map(q=>q.id)`);

        assert.deepEqual(onlinePool.map(({ id }) => id), expectedIds, `online pool ${serialized}`);
        assert.deepEqual(offlinePoolIds, expectedIds, `offline pool ${serialized}`);
        assert.deepEqual(onlineSummary, expectedSummary, `online summary ${serialized}`);
        assert.deepEqual(offlineSummary, expectedSummary, `offline summary ${serialized}`);
        assert.equal(onlineDraw.length, expectedSummary.drawCount, `online draw ${serialized}`);
        assert.equal(offlineDrawIds.length, expectedSummary.drawCount, `offline draw ${serialized}`);
        assert.equal(onlineDraw.every(({ id }) => expectedIds.includes(id)), true, `online containment ${serialized}`);
        assert.equal(offlineDrawIds.every((id) => expectedIds.includes(id)), true, `offline containment ${serialized}`);
        if (expected.length === 0) {
          assert.equal(onlineSummary.enabled, false, `online enabled-zero ${serialized}`);
          assert.equal(offlineSummary.enabled, false, `offline enabled-zero ${serialized}`);
        }
      }
    }
  }
  assert.equal(visited, 135);
});

test("academic release invariant remains 1328 full explanations before the skill release", () => {
  assert.equal(officialAcademicQuestions.length, 1328);
  assert.equal(officialAcademicQuestions.filter((question) => question.explanationStatus === "full-v2").length, 1328);
  assert.equal(new Set(officialAcademicQuestions.map(({ id }) => id)).size, 1328);
});
