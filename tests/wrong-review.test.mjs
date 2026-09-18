import assert from "node:assert/strict";
import test from "node:test";

import * as examLogic from "../lib/exam-logic.mjs";
import { allQuestions, officialAcademicQuestions } from "../lib/questions.mjs";

const deletedId = "OFF-22200-9b96bcd21d";
const historicalId = "OFF-22200-ae154aed15";
const validId = "OFF-22200-46494c5ded";
const unsupportedHistoricalId = "OFF-22200-928b914995";

test("persisted wrong-review IDs restore historically gradable questions but not deleted questions", () => {
  assert.equal(typeof examLogic.selectWrongReviewQuestions, "function");
  if (!examLogic.selectWrongReviewQuestions) return;

  const selected = examLogic.selectWrongReviewQuestions(
    allQuestions,
    [deletedId, historicalId, validId],
    { random: () => 0.42 },
  );

  assert.deepEqual(selected.map((question) => question.id), [historicalId, validId]);
  assert.ok(selected.every(examLogic.isGradableQuestion));
});

test("wrong-review selection excludes the unsupported factor-20 historical key", () => {
  const question = officialAcademicQuestions.find((item) => item.id === unsupportedHistoricalId);
  assert.equal(question.gradingStatus, "excluded-no-valid-option");
  assert.equal(question.gradable, false);
  assert.deepEqual(
    examLogic.selectWrongReviewQuestions(officialAcademicQuestions, [unsupportedHistoricalId]),
    [],
  );
  assert.deepEqual(
    examLogic.gradeAnswers([question], { [unsupportedHistoricalId]: question.sourceAnswer }),
    { earned: 0, total: 0, percentage: 0, correct: 0, incorrect: 0 },
  );
});

test("wrong-review selection keeps a historically gradable conflict when paired with a deleted ID", () => {
  assert.equal(typeof examLogic.selectWrongReviewQuestions, "function");
  if (!examLogic.selectWrongReviewQuestions) return;

  assert.deepEqual(
    examLogic.selectWrongReviewQuestions(officialAcademicQuestions, [deletedId, historicalId]).map((question) => question.id),
    [historicalId],
  );
});
