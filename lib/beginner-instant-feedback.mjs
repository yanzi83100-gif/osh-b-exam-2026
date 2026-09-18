export function confirmBeginnerAnswer(confirmedIds, questionId, answer) {
  const existing = Array.isArray(confirmedIds) ? confirmedIds : [];
  const hasAnswer = Array.isArray(answer) ? answer.length > 0 : String(answer ?? "").trim().length > 0;
  if (!hasAnswer || typeof questionId !== "string" || questionId.length === 0 || existing.includes(questionId)) return existing;
  return [...existing, questionId];
}

export function canRevealBeginnerFeedback({ stage, confirmedIds, questionId }) {
  return stage === "beginner" && Array.isArray(confirmedIds) && confirmedIds.includes(questionId);
}

