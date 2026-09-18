export function classifyLawConflict(question) {
  if (!question || question.lawReviewStatus !== "reviewed-conflict") throw new TypeError("只接受已逐題複核的法規衝突題");
  if (question.sourceStatus === "deleted") return { classification: "excluded-deleted", gradableInHistoricalMode: false, reason: "官方來源已刪題，保留紀錄但不計分。" };
  if (question.gradingStatus === "gradable" && question.explanationParts?.historicalGrading) return { classification: "historical-reviewed", gradableInHistoricalMode: true, reason: "歷史與現行法源均已獨立定位；歷史模式依原公布答案計分。" };
  if (question.sourceStatus === "active" && Array.isArray(question.answer) && question.answer.length > 0) return { classification: "historical-official-key", gradableInHistoricalMode: true, reason: "保留官方公開題庫原答案計分；現行修改另行提示，不把舊答案當成現行法答案。" };
  return { classification: "excluded-unproven", gradableInHistoricalMode: false, reason: "缺少可使用的官方原答案或有效來源。" };
}

export function summarizeConflictClasses(questions) {
  const summary = {};
  for (const question of questions) {
    const key = classifyLawConflict(question).classification;
    summary[key] = (summary[key] ?? 0) + 1;
  }
  return summary;
}

