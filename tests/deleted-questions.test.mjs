import assert from "node:assert/strict";
import test from "node:test";

import { gradeAnswers, scoreQuestion, selectFormalAcademicExam, selectQuestions } from "../lib/exam-logic.mjs";
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
  officialAcademicSourceInventory,
} from "../lib/questions.mjs";

const deleted = officialAcademicQuestions.filter((question) => question.sourceStatus === "deleted");
const question27 = officialAcademicQuestions.find((question) => question.id === "OFF-22200-9b96bcd21d");
const staleQuestion19 = officialAcademicQuestions.find((question) => question.id === "OFF-22200-ae154aed15");

test("all 15 deleted source records remain in inventory as explicit non-gradable history", () => {
  assert.equal(officialAcademicSourceInventory.total, 1330);
  assert.equal(officialAcademicQuestions.length, 1328);
  assert.equal(deleted.length, 15);
  assert.equal(getAcademicExplanationCoverage(officialAcademicQuestions).total, 1328);

  for (const question of deleted) {
    assert.deepEqual(question.sourceAnswer, question.answer, question.id);
    assert.equal(question.sourceStatus, "deleted", question.id);
    assert.equal(question.gradable, false, question.id);
    assert.match(question.gradingStatus, /^excluded-/, question.id);
    assert.match(question.explanation, /刪題.*歷史|歷史.*刪題/, question.id);
  }
});

test("deleted questions are excluded from every selector and direct grading", () => {
  const formal = selectFormalAcademicExam(officialAcademicQuestions, { random: () => 0.42 });
  const practice = selectQuestions(officialAcademicQuestions, {
    stage: "must-pass",
    exam: "academic",
    limit: officialAcademicQuestions.length,
    random: () => 0.42,
  });

  assert.equal(formal.filter((question) => question.gradable === false).length, 0);
  assert.equal(practice.filter((question) => question.gradable === false).length, 0);
  assert.equal(scoreQuestion(question27, question27.sourceAnswer), 0);
  assert.deepEqual(gradeAnswers([question27], { [question27.id]: question27.sourceAnswer }), {
    earned: 0,
    total: 0,
    percentage: 0,
    correct: 0,
    incorrect: 0,
  });
});

test("deleted question 27 preserves C historically but exposes the current no-valid-option conflict", () => {
  assert.ok(question27);
  assert.equal(question27.sourceStatus, "deleted");
  assert.deepEqual(question27.sourceAnswer, ["C"]);
  assert.equal(question27.explanationStatus, "full-v2");
  assert.equal(question27.lawReviewStatus, "reviewed-conflict");
  assert.equal(question27.gradingStatus, "excluded-no-valid-option");
  assert.equal(question27.gradable, false);
  assert.match(question27.explanationParts.correctReason, /5萬元以上300萬元以下/);
  assert.match(question27.explanationParts.correctReason, /沒有.*有效|均非.*有效/);
  assert.match(question27.explanationParts.conflictNote, /2026-07-01/);
  assert.equal(
    question27.explanationParts.sourceRefs.find((ref) => ref.sourceId === "osha-act")?.locator,
    "第43條第1項第6款（2026-07-01施行）",
  );
});

test("historical question 19 grades by the contemporaneous four-class definition and exposes the current update", () => {
  assert.ok(staleQuestion19);
  assert.equal(staleQuestion19.lawReviewStatus, "reviewed-conflict");
  assert.equal(staleQuestion19.gradingStatus, "gradable");
  assert.equal(staleQuestion19.gradable, true);
  assert.match(staleQuestion19.explanationParts.correctReason, /公營事業機構/);
  assert.match(staleQuestion19.explanationParts.correctReason, /歷史答案C應計分/);
  assert.match(staleQuestion19.explanationParts.conflictNote, /2020-06-10/);
  assert.equal(staleQuestion19.explanationParts.historicalGrading.basisDate, "2000-07-19");
  assert.equal(staleQuestion19.explanationParts.historicalGrading.currentLawDate, "2020-06-10");
});
