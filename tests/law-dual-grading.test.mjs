import test from "node:test";
import assert from "node:assert/strict";
import { officialAcademicQuestions, currentLawQuestions } from "../lib/questions.mjs";
import { prepareQuestionsForGrading, resolveQuestionKey } from "../lib/law/grading-mode.mjs";
import { gradeAnswers, selectFormalAcademicExam, selectQuestions } from "../lib/exam-logic.mjs";

test("historical mode grades an active official conflict by its original published key", () => {
  const question = officialAcademicQuestions.find((item) => item.lawReviewStatus === "reviewed-conflict" && item.sourceStatus === "active" && item.gradingStatus === "excluded-no-valid-option");
  assert.ok(question);
  assert.deepEqual(resolveQuestionKey(question, "historical-official"), question.answer);
  const [prepared] = prepareQuestionsForGrading([question], "historical-official");
  const result = gradeAnswers([prepared], { [question.id]: question.answer });
  assert.equal(result.percentage, 100);
});

test("current mode never silently reuses a historical answer", () => {
  const historical = officialAcademicQuestions.find((item) => item.lawReviewStatus === "reviewed-conflict" && item.sourceStatus === "active");
  assert.throws(() => resolveQuestionKey(historical, "current-2026"), /沒有2026現行答案/);
  for (const question of currentLawQuestions) assert.deepEqual(resolveQuestionKey(question, "current-2026"), question.answer);
});

test("historical selectors include active conflicts but still exclude deleted questions", () => {
  const selected = selectFormalAcademicExam(officialAcademicQuestions, {
    random: () => 0.42,
    gradingMode: "historical-official",
  });
  assert.equal(selected.length, 80);
  assert.ok(selected.every((question) => question.gradingMode === "historical-official"));
  assert.ok(selected.every((question) => question.sourceStatus !== "deleted"));

  const conflict = officialAcademicQuestions.find((question) => (
    question.lawReviewStatus === "reviewed-conflict" &&
    question.sourceStatus === "active" &&
    question.gradingStatus === "excluded-no-valid-option"
  ));
  assert.ok(conflict);
  const practice = selectQuestions([conflict], {
    stage: "must-pass",
    exam: "academic",
    gradingMode: "historical-official",
  });
  assert.equal(practice.length, 1);
  assert.equal(practice[0].gradable, true);
});
