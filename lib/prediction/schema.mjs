import { currentLawQuestions, officialAcademicQuestions } from "../questions.mjs";

function refsFor(question) {
  const refs = question.sourceRefs ?? question.explanationParts?.sourceRefs ?? [];
  if (refs.length > 0) return refs.map((ref) => ({ sourceId: ref.sourceId, title: ref.title, url: ref.url, locator: ref.locator, grade: ref.grade }));
  return [{ title: question.sourceTitle, url: question.sourceUrl, locator: "官方專區所列本題新制主題", grade: question.sourceGrade ?? "A" }];
}

function adapt(question, index, lawChange) {
  return {
    ...question,
    id: `PRED-2026-${String(index + 1).padStart(3, "0")}`,
    sourceConceptId: question.id,
    category: lawChange ? "2026猜題：修法高優先" : `2026猜題：${question.category}`,
    prompt: `2026預測練習：${question.prompt}`,
    sourceRefs: refsFor(question),
    origin: lawChange ? "2026-law-drill-adaptation" : "official-reference-adaptation",
    officialStatus: "non-official-prediction",
    confidence: lawChange ? "high" : "medium",
    predictionBasis: {
      signals: lawChange
        ? [{ type: "2026-law-change", detail: "題目直接對應2026年已施行或分期施行的新修職安法及配套子法。" }]
        : [{ type: "public-reference-core", detail: "題目取自目前官方公開參考題的核心考點；未宣稱為歷屆實際出題頻率。" }],
      rationale: lawChange ? "修法生效日、適用對象與新舊制度分流屬2026高風險混淆點。" : "保留公開題的唯一答案與逐項官方來源，作為核心能力覆蓋題。",
    },
    versionNote: "2026非官方自編預測練習，依公開資料建立，不是保密原題且不保證命中",
    verifiedAt: "2026-08-24",
  };
}

const officialCore = officialAcademicQuestions
  .filter((question) => question.sourceStatus === "active" && question.gradable !== false && question.explanationStatus === "full-v2")
  .slice(0, 80);

export const predictionQuestions2026 = [
  ...currentLawQuestions.map((question, index) => adapt(question, index, true)),
  ...officialCore.map((question, index) => adapt(question, index + 20, false)),
];

export function validatePredictionQuestion(question) {
  const errors = [];
  if (!question?.id?.startsWith("PRED-2026-") || !question?.sourceConceptId) errors.push("identity");
  if (!Array.isArray(question?.answer) || question.answer.length === 0) errors.push("answer");
  if (!Array.isArray(question?.options) || question.options.length < 2 || question.answer.some((id) => !question.options.some((option) => option.id === id))) errors.push("options");
  if (!Array.isArray(question?.sourceRefs) || question.sourceRefs.length === 0 || question.sourceRefs.some((ref) => !ref.url || !ref.locator)) errors.push("sources");
  if (!Array.isArray(question?.predictionBasis?.signals) || question.predictionBasis.signals.length === 0 || !question.predictionBasis.signals.every((signal) => ["2026-law-change", "public-reference-core"].includes(signal.type))) errors.push("basis");
  if (!["high", "medium"].includes(question?.confidence)) errors.push("confidence");
  if (question?.officialStatus !== "non-official-prediction" || !/不保證命中/.test(question?.versionNote ?? "")) errors.push("disclaimer");
  return errors;
}

