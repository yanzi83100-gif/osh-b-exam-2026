export const skillStageOptions = [
  ["beginner", "新手期"],
  ["stable", "穩定期"],
  ["must-pass", "必考取期"],
];

export const skillDomainOptions = [
  ["occupational-injury-statistics", "職災統計"],
  ["mixed-exposure", "混合暴露"],
  ["noise-dose", "噪音劑量"],
  ["wbgt", "WBGT"],
  ["dilution-ventilation", "稀釋通風"],
  ["local-exhaust", "局部排氣"],
  ["risk-matrix", "風險矩陣"],
  ["concentration-conversion", "濃度換算"],
];

export const skillProblemTypeOptions = [
  ["direct-substitution", "直接代入"],
  ["unit-conversion", "單位換算"],
  ["reverse-unknown", "反求未知數"],
  ["cross-formula-integration", "跨公式整合"],
];

export function getSkillQuestionPool(questions, {
  stage,
  domain = "all",
  problemType = "all",
} = {}) {
  return questions.filter((question) => (
    Boolean(question.formulaKey)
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

export function getSkillDrawSummary(questions, selection, limit = 10) {
  const availableCount = getSkillQuestionPool(questions, selection).length;
  const numericLimit = Number.isFinite(Number(limit)) ? Math.max(0, Math.floor(Number(limit))) : 10;
  return {
    availableCount,
    drawCount: Math.min(numericLimit, availableCount),
    enabled: availableCount > 0,
  };
}

export function isSkillCombinationAvailable(questions, {
  domain = "all",
  problemType = "all",
} = {}) {
  return getSkillQuestionPool(questions, {
    stage: "must-pass",
    domain,
    problemType,
  }).length > 0;
}

export function selectSkillQuestions(questions, selection, {
  limit = 10,
  random = Math.random,
} = {}) {
  const shuffled = [...getSkillQuestionPool(questions, selection)];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  const numericLimit = Number.isFinite(Number(limit)) ? Math.max(0, Math.floor(Number(limit))) : 10;
  return shuffled.slice(0, numericLimit);
}
