import {
  buildFormulaCalculationSteps,
  buildFormulaVerification,
  buildFormulaPrompt,
  calculateFormula,
  formatFormulaValue,
  formatFormulaVariableValue,
  getSkillFormulaDefinition,
} from "./formulas.mjs";

export function validateSkillQuestion(question, registry) {
  const id = typeof question?.id === "string" ? question.id : "術科題目";
  const errors = [];
  const formula = getSkillFormulaDefinition(question?.formulaKey);

  if (!formula) errors.push(`${id} 未知 formulaKey：${String(question?.formulaKey ?? "")}`);
  if (formula && question?.skillDomain !== formula.domain) {
    errors.push(`${id} skillDomain 與 formulaKey 的公式定義不一致`);
  }
  if (formula && question?.problemType !== formula.problemType) {
    errors.push(`${id} problemType 與 formulaKey 的公式定義不一致`);
  }
  if (!Number.isFinite(question?.numericAnswer)) errors.push(`${id} numericAnswer 必須為有限數值`);
  if (!Number.isFinite(question?.tolerance) || question.tolerance < 0) errors.push(`${id} tolerance 必須為非負有限數值`);
  if (formula && question?.tolerance !== formula.tolerance) errors.push(`${id} tolerance 與公式定義不一致`);

  validateCalculationVariables(id, question?.variables, formula, errors);
  validateFormulaCard(id, question, formula, errors);
  validateSolutionSteps(id, question, formula, errors);
  validateVerification(id, question, formula, errors);
  if (!hasText(question?.quickTip)) errors.push(`${id} 缺少 quickTip`);
  if (!hasText(question?.lossWarning)) errors.push(`${id} 缺少 lossWarning`);
  validateSources(id, question?.sourceRefs, formula, registry, errors);

  if (formula && Number.isFinite(question?.numericAnswer)) {
    try {
      const recomputed = calculateFormula(formula.key, question.variables);
      if (!Object.is(recomputed, question.numericAnswer)) {
        errors.push(`${id} numericAnswer 無法由 variables 重新計算`);
      }
      if (question.answerDisplay !== formatFormulaValue(recomputed, formula.precision)) {
        errors.push(`${id} answerDisplay 與公式計算結果不一致`);
      }
      const expectedPrompt = buildFormulaPrompt(formula.key, question.variables);
      if (question.prompt !== expectedPrompt) {
        errors.push(`${id} prompt 與 variables 的結構化顯示不一致`);
      }
    } catch (error) {
      errors.push(`${id} variables 無法計算：${error.message}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function validateCalculationVariables(id, variables, formula, errors) {
  if (!formula) return;
  const expectedKeys = Object.keys(formula.variableUnits);
  if (!hasExactKeys(variables, expectedKeys)) {
    errors.push(`${id} variables 欄位與公式定義不一致`);
  }
}

function validateFormulaCard(id, question, formula, errors) {
  const card = question?.formulaCard;
  if (!card || typeof card !== "object" || Array.isArray(card)) {
    errors.push(`${id} 缺少 formulaCard`);
    return;
  }
  if (!hasText(card.title) || !hasText(card.expression)) errors.push(`${id} formulaCard 缺少標題或公式`);
  if (!card.variableUnits || typeof card.variableUnits !== "object" || Array.isArray(card.variableUnits)) {
    errors.push(`${id} formulaCard.variableUnits 無效`);
  }
  if (!card.variables || typeof card.variables !== "object" || Array.isArray(card.variables)) {
    errors.push(`${id} formulaCard.variables 無效`);
  }
  if (!Number.isInteger(card.precision) || card.precision < 0) errors.push(`${id} formulaCard.precision 無效`);
  if (!Number.isFinite(card.tolerance) || card.tolerance < 0) errors.push(`${id} formulaCard.tolerance 無效`);

  if (!formula) return;
  const expectedKeys = Object.keys(formula.variableUnits);
  if (!hasExactKeys(card.variableUnits, expectedKeys)) {
    errors.push(`${id} formulaCard.variableUnits 欄位與公式定義不一致`);
  }
  if (!hasExactKeys(card.variables, expectedKeys)) {
    errors.push(`${id} formulaCard.variables 欄位與公式定義不一致`);
  }
  if (card.title !== formula.title || card.expression !== formula.expression) {
    errors.push(`${id} formulaCard 與 formulaKey 定義不一致`);
  }
  if (card.precision !== formula.precision || card.tolerance !== formula.tolerance) {
    errors.push(`${id} formulaCard 精度或容許誤差與公式定義不一致`);
  }
  for (const [key, unit] of Object.entries(formula.variableUnits)) {
    if (card.variableUnits?.[key] !== unit) errors.push(`${id} formulaCard.variableUnits.${key} 不一致`);
    if (!Object.is(card.variables?.[key], question?.variables?.[key])) {
      errors.push(`${id} 顯示變數 ${key} 與計算 variables 不一致`);
    }
  }
}

function validateSolutionSteps(id, question, formula, errors) {
  const steps = question?.solutionSteps;
  if (!Array.isArray(steps) || steps.length === 0) {
    errors.push(`${id} 缺少 solutionSteps`);
    return;
  }
  for (const [index, step] of steps.entries()) {
    if (!step || typeof step !== "object" || !hasText(step.label) || !hasText(step.detail)) {
      errors.push(`${id} solutionSteps[${index}] 必須包含 label 與 detail`);
    }
  }
  if (formula && [
    "mixed-exposure",
    "noise-dose",
    "wbgt",
    "dilution-ventilation",
    "local-exhaust",
    "risk-matrix",
    "concentration-conversion",
  ].includes(formula.domain)) {
    try {
      const expected = buildFormulaCalculationSteps(formula.key, question.variables);
      const actual = steps.slice(4, -1);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        errors.push(`${id} solutionSteps 必須包含依題值產生的具體代入與中間值`);
      }
    } catch {
      // The calculation validation reports malformed variables.
    }
  }
}

function validateVerification(id, question, formula, errors) {
  const verification = question?.verification;
  if (!verification || typeof verification !== "object" || Array.isArray(verification)) {
    errors.push(`${id} 缺少 verification`);
    return;
  }
  if (!hasText(verification.method) || !hasText(verification.detail) || !hasText(verification.result)) {
    errors.push(`${id} verification 必須包含 method、detail 與 result`);
  }
  if (!formula) return;
  try {
    const expected = buildFormulaVerification(formula.key, question.variables, question.numericAnswer);
    if (
      verification.method !== expected.method ||
      verification.detail !== expected.detail ||
      verification.result !== expected.result
    ) {
      errors.push(`${id} verification 必須包含依題值產生的具體驗算結果`);
    }
    validateVerificationMetrics(id, question, formula, verification, errors);
  } catch {
    // The calculation validation below reports malformed variables.
  }
}

function validateVerificationMetrics(id, question, formula, verification, errors) {
  const reverseSrKeys = ["rawResult", "roundedResult", "recomputedRate", "difference", "tolerance"];
  const reverseNoiseKeys = ["rawResult", "roundedResult", "recomputedDose", "roundingDifference", "tolerance"];
  const task3Expected = independentlyRecalculateTask3VerificationMetrics(question, formula);
  const semanticKeys = task3Expected
    ? Object.keys(task3Expected)
    : formula.key === "sr-reverse"
      ? reverseSrKeys
      : formula.key === "noise-dose-reverse"
        ? reverseNoiseKeys
        : [];
  const expectedKeys = ["displayedVariables", ...semanticKeys];
  if (!hasExactKeys(verification.metrics, expectedKeys)) {
    errors.push(`${id} verification.metrics 缺少顯示變數或反算語義數值`);
    return;
  }

  const variableKeys = Object.keys(formula.variableUnits);
  if (!hasExactKeys(verification.metrics.displayedVariables, variableKeys)) {
    errors.push(`${id} verification.metrics.displayedVariables 欄位與 variables 不一致`);
  } else {
    for (const key of variableKeys) {
      const expectedDisplay = formatFormulaVariableValue(question.variables[key], key);
      if (verification.metrics.displayedVariables[key] !== expectedDisplay) {
        errors.push(`${id} verification.metrics.displayedVariables.${key} 與 variables 顯示不一致`);
      }
    }
  }

  if (task3Expected) {
    for (const [key, expected] of Object.entries(task3Expected)) {
      if (!Number.isFinite(verification.metrics[key]) || !Object.is(verification.metrics[key], expected)) {
        errors.push(`${id} verification.metrics.${key} 與獨立重算不一致`);
      }
    }
    const differenceKey = Object.keys(task3Expected).find((key) => /Difference$/u.test(key));
    if (
      differenceKey &&
      !withinTolerance(verification.metrics[differenceKey], verification.metrics.tolerance)
    ) {
      errors.push(`${id} verification 獨立反算差值超過容許誤差`);
    }
    return;
  }

  if (formula.key === "noise-dose-reverse") {
    const rawResult = question.variables.targetDosePercent / 100 * question.variables.allowableHours;
    const recomputedDose = rawResult / question.variables.allowableHours * 100;
    const expected = {
      rawResult,
      roundedResult: question.numericAnswer,
      recomputedDose,
      roundingDifference: Math.abs(question.numericAnswer - rawResult),
      tolerance: formula.tolerance,
    };
    for (const key of reverseNoiseKeys) {
      if (!Number.isFinite(verification.metrics[key]) || !Object.is(verification.metrics[key], expected[key])) {
        errors.push(`${id} verification.metrics.${key} 與獨立重算不一致`);
      }
    }
    if (!withinTolerance(verification.metrics.roundingDifference, verification.metrics.tolerance)) {
      errors.push(`${id} verification 捨入差值超過容許誤差，不得宣稱一致`);
    }
    return;
  }

  if (formula.key !== "sr-reverse") return;
  const rawResult = question.variables.sr * question.variables.hours / 1_000_000;
  const recomputedRate = rawResult * 1_000_000 / question.variables.hours;
  const expected = {
    rawResult,
    roundedResult: question.numericAnswer,
    recomputedRate,
    difference: Math.abs(recomputedRate - question.variables.sr),
    tolerance: formula.tolerance,
  };
  for (const key of reverseSrKeys) {
    if (!Number.isFinite(verification.metrics[key]) || !Object.is(verification.metrics[key], expected[key])) {
      errors.push(`${id} verification.metrics.${key} 與獨立重算不一致`);
    }
  }
  if (verification.metrics.difference > verification.metrics.tolerance) {
    errors.push(`${id} verification 差值超過容許誤差，不得宣稱一致`);
  }
}

function independentlyRecalculateTask3VerificationMetrics(question, formula) {
  const v = question.variables;
  switch (formula.key) {
    case "ventilation-ach": {
      const rawAch = v.flowM3Min * 60 / v.roomVolumeM3;
      const recomputedFlowM3Min = rawAch * v.roomVolumeM3 / 60;
      return { rawAch, recomputedFlowM3Min, flowDifference: Math.abs(recomputedFlowM3Min - v.flowM3Min), tolerance: formula.tolerance };
    }
    case "ventilation-ach-m3s": {
      const convertedFlowM3Min = v.flowM3S * 60;
      const rawAch = v.flowM3S * 3_600 / v.roomVolumeM3;
      const recomputedFlowM3S = rawAch * v.roomVolumeM3 / 3_600;
      return { convertedFlowM3Min, rawAch, recomputedFlowM3S, flowDifference: Math.abs(recomputedFlowM3S - v.flowM3S), tolerance: formula.tolerance };
    }
    case "ventilation-volume-reverse": {
      const rawVolumeM3 = v.flowM3Min * 60 / v.ach;
      const recomputedAch = v.flowM3Min * 60 / rawVolumeM3;
      return { rawVolumeM3, recomputedAch, achDifference: Math.abs(recomputedAch - v.ach), tolerance: formula.tolerance };
    }
    case "ventilation-integrated": {
      const roomVolumeM3 = v.lengthM * v.widthM * v.heightM;
      const durationSeconds = v.durationMinutes * 60;
      const rawFlowM3S = v.targetAirChanges * roomVolumeM3 / durationSeconds;
      const recomputedAirChanges = rawFlowM3S * durationSeconds / roomVolumeM3;
      return { roomVolumeM3, durationSeconds, rawFlowM3S, recomputedAirChanges, airChangeDifference: Math.abs(recomputedAirChanges - v.targetAirChanges), tolerance: formula.tolerance };
    }
    case "local-exhaust-rectangular": {
      const areaM2 = v.widthM * v.heightM;
      const rawFlowM3S = v.velocityMS * areaM2;
      const recomputedVelocityMS = rawFlowM3S / areaM2;
      return { areaM2, rawFlowM3S, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - v.velocityMS), tolerance: formula.tolerance };
    }
    case "local-exhaust-rectangular-cm": {
      const widthM = v.widthCm / 100;
      const heightM = v.heightCm / 100;
      const areaM2 = widthM * heightM;
      const rawFlowM3Min = v.velocityMS * areaM2 * 60;
      const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
      return { widthM, heightM, areaM2, rawFlowM3Min, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - v.velocityMS), tolerance: formula.tolerance };
    }
    case "local-exhaust-velocity-reverse": {
      const areaM2 = v.widthM * v.heightM;
      const rawVelocityMS = v.flowM3S / areaM2;
      const recomputedFlowM3S = rawVelocityMS * areaM2;
      return { areaM2, rawVelocityMS, recomputedFlowM3S, flowDifference: Math.abs(recomputedFlowM3S - v.flowM3S), tolerance: formula.tolerance };
    }
    case "local-exhaust-circular-integrated": {
      const diameterM = v.diameterMm / 1_000;
      const areaM2 = Math.PI * diameterM ** 2 / 4;
      const rawFlowM3Min = v.velocityMS * areaM2 * 60;
      const recomputedVelocityMS = rawFlowM3Min / 60 / areaM2;
      return { diameterM, areaM2, rawFlowM3Min, recomputedVelocityMS, velocityDifference: Math.abs(recomputedVelocityMS - v.velocityMS), tolerance: formula.tolerance };
    }
    case "risk-score":
      return { rawScore: v.likelihood * v.severity, minimumScore: 1, maximumScore: 25 };
    case "risk-score-percent": {
      const rawScore = v.likelihood * v.severity;
      const rawPercent = rawScore / 25 * 100;
      const recomputedScore = rawPercent / 100 * 25;
      return { rawScore, rawPercent, recomputedScore, scoreDifference: Math.abs(recomputedScore - rawScore), tolerance: formula.tolerance };
    }
    case "risk-severity-reverse": {
      const rawSeverity = v.targetRisk / v.likelihood;
      const recomputedRisk = v.likelihood * rawSeverity;
      return { rawSeverity, recomputedRisk, riskDifference: Math.abs(recomputedRisk - v.targetRisk), tolerance: formula.tolerance };
    }
    case "risk-priority-integrated": {
      const risk1 = v.likelihood1 * v.severity1;
      const risk2 = v.likelihood2 * v.severity2;
      return { risk1, risk2, priorityScore: Math.max(risk1, risk2), minimumScore: 1, maximumScore: 25 };
    }
    case "concentration-percent-to-ppm": {
      const rawPpm = v.percentVv * 10_000;
      const recomputedPercentVv = rawPpm / 10_000;
      return { rawPpm, recomputedPercentVv, concentrationDifference: Math.abs(recomputedPercentVv - v.percentVv), tolerance: formula.tolerance };
    }
    case "concentration-ppm-to-percent": {
      const rawPercentVv = v.ppm / 10_000;
      const recomputedPpm = rawPercentVv * 10_000;
      return { rawPercentVv, recomputedPpm, concentrationDifference: Math.abs(recomputedPpm - v.ppm), tolerance: formula.tolerance };
    }
    case "concentration-ppm-to-mgm3": {
      const rawMgm3 = v.ppm * v.molecularWeight / 24.45;
      const recomputedPpm = rawMgm3 * 24.45 / v.molecularWeight;
      return { rawMgm3, recomputedPpm, concentrationDifference: Math.abs(recomputedPpm - v.ppm), tolerance: formula.tolerance };
    }
    case "concentration-integrated": {
      const intermediatePpm = v.percentVv * 10_000;
      const rawMgm3 = intermediatePpm * v.molecularWeight / 24.45;
      const recomputedPercentVv = rawMgm3 * 24.45 / v.molecularWeight / 10_000;
      return { intermediatePpm, rawMgm3, recomputedPercentVv, concentrationDifference: Math.abs(recomputedPercentVv - v.percentVv), tolerance: formula.tolerance };
    }
    default:
      return null;
  }
}

function withinTolerance(difference, tolerance) {
  const slack = Number.EPSILON * Math.max(1, Math.abs(difference), Math.abs(tolerance)) * 8;
  return difference <= tolerance + slack;
}

function validateSources(id, sourceRefs, formula, registry, errors) {
  if (!Array.isArray(sourceRefs) || sourceRefs.length === 0) {
    errors.push(`${id} 缺少官方 sourceRefs 與 locator`);
    return;
  }

  for (const sourceRef of sourceRefs) {
    if (!hasText(sourceRef?.sourceId)) {
      errors.push(`${id} sourceRef 缺少 sourceId`);
      continue;
    }
    if (!hasText(sourceRef?.locator)) {
      errors.push(`${id} sourceRef 缺少 locator`);
      continue;
    }
    if (!isPreciseLocator(sourceRef.locator)) {
      errors.push(`${id} sourceRef 必須提供精確 locator`);
      continue;
    }
    const source = registry?.[sourceRef.sourceId];
    if (!source || source.grade !== "A" || source.primaryOfficial !== true || !hasText(source.url)) {
      errors.push(`${id} sourceRef 未登錄官方來源：${sourceRef.sourceId}`);
      continue;
    }
    if (!source.locators?.includes(sourceRef.locator)) {
      errors.push(`${id} sourceRef locator 未登錄：${sourceRef.locator}`);
    }
  }

  if (formula) {
    for (const requiredRef of formula.sourceRefs) {
      if (!sourceRefs.some((ref) => ref?.sourceId === requiredRef.sourceId && ref?.locator === requiredRef.locator)) {
        errors.push(`${id} sourceRefs 未包含公式 ${formula.key} 的官方 locator`);
      }
    }
  }
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function hasExactKeys(value, expectedKeys) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actualKeys = Object.keys(value);
  return actualKeys.length === expectedKeys.length && actualKeys.every((key) => expectedKeys.includes(key));
}

function isPreciseLocator(value) {
  const normalized = value.normalize("NFKC").trim();
  return normalized.length >= 8 && !/^(附註|頁面|公式|待補|待確認|unknown|n\/?a)$/iu.test(normalized);
}
