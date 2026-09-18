import { classifyLawConflict } from "./conflict-classification.mjs";

export function resolveQuestionKey(question, mode) {
  if (!question || !Array.isArray(question.answer) || question.answer.length === 0) throw new TypeError("題目沒有可用答案");
  if (mode === "current-2026") {
    if (question.lawReviewStatus !== "reviewed-2026") throw new Error("這一道歷史題沒有2026現行答案；請改用新法專練題。");
    return [...question.answer];
  }
  if (mode !== "historical-official") throw new TypeError("未知計分模式");
  if (question.lawReviewStatus === "reviewed-conflict" && !classifyLawConflict(question).gradableInHistoricalMode) throw new Error("這一道題已刪除或無法依歷史答案計分");
  return [...question.answer];
}

export function prepareQuestionsForGrading(questions, mode) {
  return questions.map((question) => {
    const answer = resolveQuestionKey(question, mode);
    return { ...question, answer, gradable: true, gradingStatus: "gradable", gradingMode: mode };
  });
}

