import test from "node:test";
import assert from "node:assert/strict";
import { officialAcademicQuestions } from "../lib/questions.mjs";
import { classifyLawConflict, summarizeConflictClasses } from "../lib/law/conflict-classification.mjs";

test("all 264 conflicts receive an explicit historical-safe classification", () => {
  const conflicts = officialAcademicQuestions.filter((question) => question.lawReviewStatus === "reviewed-conflict");
  assert.equal(conflicts.length, 264);
  const summary = summarizeConflictClasses(conflicts);
  assert.deepEqual(summary, {
    "historical-reviewed": 9,
    "historical-official-key": 249,
    "excluded-deleted": 6,
  });
  assert.equal(Object.values(summary).reduce((sum, count) => sum + count, 0), 264);
});

test("deleted records stay excluded while active official keys remain historical practice", () => {
  for (const question of officialAcademicQuestions.filter((item) => item.lawReviewStatus === "reviewed-conflict")) {
    const classification = classifyLawConflict(question);
    if (question.sourceStatus === "deleted") assert.equal(classification.gradableInHistoricalMode, false, question.id);
    else assert.equal(classification.gradableInHistoricalMode, true, question.id);
  }
});

