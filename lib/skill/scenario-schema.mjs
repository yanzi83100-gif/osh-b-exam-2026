import { officialAcademicQuestions } from "../questions.mjs";

const DOMAIN_RULES = [
  ["contractor-management", "承攬管理", /承攬|共同作業/],
  ["self-inspection", "自動檢查", /自動檢查|定期檢查|檢查表/],
  ["environment-monitoring", "作業環境監測", /作業環境監測|環境監測|監測/],
  ["training", "教育訓練", /教育訓練|訓練/],
  ["emergency-response", "緊急應變", /緊急|急救|避難|搶救/],
  ["accident-investigation", "職災調查", /職業災害|事故調查|通報/],
  ["health-management", "健康管理", /健康|醫師|體格檢查|健康檢查/],
  ["management-plan", "管理計畫", /管理計畫|安全衛生管理|風險評估/],
  ["control-measures", "控制措施", /防護|防止|控制|措施/],
  ["hazard-identification", "危害辨識", /危害|危險|災害/],
];

function answerLabel(question) {
  return (question.answer ?? []).map((id) => {
    const option = question.options?.find((item) => item.id === id);
    return `${id} ${option?.text ?? ""}`.trim();
  }).join("；");
}

function sourceRefsFor(question) {
  const refs = question.sourceRefs ?? question.explanationParts?.sourceRefs ?? [];
  return refs.map((ref) => ({ sourceId: ref.sourceId, title: ref.title, url: ref.url, locator: ref.locator, grade: ref.grade }));
}

function buildScenario(source, domain, domainLabel, sequence) {
  const refs = sourceRefsFor(source);
  const basis = refs.map((ref) => `${ref.title ?? source.sourceTitle} ${ref.locator ?? ""}`.trim()).join("；");
  return {
    id: `SCN-${domain}-${String(sequence).padStart(2, "0")}`,
    sourceQuestionId: source.id,
    stage: sequence <= 4 ? "beginner" : sequence <= 7 ? "stable" : "must-pass",
    exam: "skill",
    type: "scenario",
    options: [],
    category: `術科情境：${domainLabel}`,
    skillDomain: domain,
    points: 10,
    prompt: `情境判斷：${source.prompt} 請寫出判斷結果、理由、依據與應考提醒。`,
    scoringPoints: [
      { label: "判斷結果", answer: answerLabel(source), points: 4 },
      { label: "核心理由", answer: source.explanationParts?.correctReason ?? source.explanation, points: 3 },
      { label: "法規或官方依據", answer: basis, points: 2 },
      { label: "應考提醒", answer: source.explanationParts?.examTip ?? source.explanationParts?.keyPoint ?? source.explanation, points: 1 },
    ],
    plainExplanation: `先判斷題目要問的對象、時間與條件，再依原公開題答案作答：${answerLabel(source)}。`,
    sourceRefs: refs,
    sourceTitle: source.sourceTitle,
    sourceUrl: source.sourceUrl,
    sourceGrade: source.sourceGrade,
    sourceVersion: source.sourceVersion,
    verifiedAt: source.verifiedAt,
    origin: "official-reference-derived-scenario",
    officialStatus: "self-authored-scenario",
    versionNote: "依官方公開學科參考題與逐項解析改寫之術科情境練習，非保密原題",
  };
}

function buildScenarioBank() {
  const used = new Set(); const output = [];
  for (const [domain, label, pattern] of DOMAIN_RULES) {
    const selected = officialAcademicQuestions.filter((question) => {
      if (used.has(question.id) || question.sourceStatus === "deleted") return false;
      return pattern.test(`${question.prompt} ${question.explanation} ${question.category}`);
    }).slice(0, 10);
    if (selected.length !== 10) throw new Error(`${label}找不到10題可驗證公開題`);
    selected.forEach((source, index) => { used.add(source.id); output.push(buildScenario(source, domain, label, index + 1)); });
  }
  return output;
}

export const skillScenarioQuestions = buildScenarioBank();

export function validateScenarioQuestion(question) {
  const errors = [];
  if (!question?.id || question.type !== "scenario" || question.exam !== "skill") errors.push("identity");
  if (!DOMAIN_RULES.some(([domain]) => domain === question?.skillDomain)) errors.push("domain");
  if (!Array.isArray(question?.scoringPoints) || question.scoringPoints.length !== 4) errors.push("scoringPoints");
  if (question?.scoringPoints?.reduce((sum, point) => sum + point.points, 0) !== 10) errors.push("score-total");
  if (question?.scoringPoints?.some((point) => typeof point.answer !== "string" || point.answer.trim().length < 3)) errors.push("answers");
  if (!Array.isArray(question?.sourceRefs) || question.sourceRefs.length === 0 || question.sourceRefs.some((ref) => !ref.url || !ref.locator)) errors.push("sources");
  if (question?.origin !== "official-reference-derived-scenario" || question?.officialStatus !== "self-authored-scenario") errors.push("origin");
  if (!/非保密原題/.test(question?.versionNote ?? "")) errors.push("disclaimer");
  if (typeof question?.plainExplanation !== "string" || question.plainExplanation.length < 20) errors.push("plainExplanation");
  return errors;
}
