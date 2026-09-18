import { skillFormulaDefinitions } from "./skill/formulas.mjs";

export const academicExplanationSummary = {
  total: 1328,
  fullV2: 1328,
  officialAnswerOnly: 0,
  incomplete: 0,
  conflicts: {
    "screened-no-keyword-hit": 966,
    "reviewed-conflict": 264,
    "reviewed-no-conflict": 98,
  },
  gradingStatuses: {
    gradable: 1064,
    "excluded-no-valid-option": 252,
    "excluded-source-deleted": 12,
  },
};

export const questionBankSummary = {
  skillVerified: 393,
  skillRecalculable: 390,
  verifiedAt: "2026-08-19",
};

export const skillFormulaCatalog = Object.values(skillFormulaDefinitions).map((definition) => ({
  key: definition.key,
  title: definition.title,
  formula: definition.expression,
  check: definition.check,
}));

const newSkillDomains = [
  "mixed-exposure",
  "noise-dose",
  "wbgt",
  "dilution-ventilation",
  "local-exhaust",
  "risk-matrix",
  "concentration-conversion",
];

const skillPoolSummary = [
  { stage: "beginner", domain: "occupational-injury-statistics", problemType: "direct-substitution", count: 30 },
  { stage: "beginner", domain: "occupational-injury-statistics", problemType: "cross-formula-integration", count: 15 },
  { stage: "beginner", domain: "occupational-injury-statistics", problemType: "reverse-unknown", count: 30 },
  { stage: "stable", domain: "occupational-injury-statistics", problemType: "direct-substitution", count: 40 },
  { stage: "stable", domain: "occupational-injury-statistics", problemType: "cross-formula-integration", count: 20 },
  { stage: "stable", domain: "occupational-injury-statistics", problemType: "reverse-unknown", count: 40 },
  { stage: "must-pass", domain: "occupational-injury-statistics", problemType: "direct-substitution", count: 100 },
  { stage: "must-pass", domain: "occupational-injury-statistics", problemType: "cross-formula-integration", count: 50 },
  { stage: "must-pass", domain: "occupational-injury-statistics", problemType: "reverse-unknown", count: 100 },
  ...newSkillDomains.flatMap((domain) => [
    { stage: "beginner", domain, problemType: "direct-substitution", count: 5 },
    { stage: "stable", domain, problemType: "unit-conversion", count: 5 },
    { stage: "stable", domain, problemType: "reverse-unknown", count: 5 },
    { stage: "must-pass", domain, problemType: "direct-substitution", count: 5 },
    { stage: "must-pass", domain, problemType: "unit-conversion", count: 5 },
    { stage: "must-pass", domain, problemType: "reverse-unknown", count: 5 },
    { stage: "must-pass", domain, problemType: "cross-formula-integration", count: 5 },
  ]),
];

export function getSkillDrawSummaryFromSummary({
  stage,
  domain = "all",
  problemType = "all",
}, limit = 10) {
  const availableCount = skillPoolSummary
    .filter((row) => (
      row.stage === stage &&
      (domain === "all" || row.domain === domain) &&
      (problemType === "all" || row.problemType === problemType)
    ))
    .reduce((total, row) => total + row.count, 0);
  const numericLimit = Number.isFinite(Number(limit)) ? Math.max(0, Math.floor(Number(limit))) : 10;
  return {
    availableCount,
    drawCount: Math.min(numericLimit, availableCount),
    enabled: availableCount > 0,
  };
}

export function isSkillCombinationAvailableFromSummary({
  domain = "all",
  problemType = "all",
} = {}) {
  return getSkillDrawSummaryFromSummary({
    stage: "must-pass",
    domain,
    problemType,
  }).enabled;
}
