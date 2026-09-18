import assert from "node:assert/strict";
import test from "node:test";

import { lawConflictMatrix } from "../lib/law-conflicts.mjs";
import { officialAcademicQuestions, questionBankSummary } from "../lib/questions.mjs";
import { selectFormalAcademicExam } from "../lib/exam-logic.mjs";

test("2026 law conflict matrix records current and future effective dates with official sources", () => {
  assert.ok(lawConflictMatrix.length >= 7);
  assert.ok(lawConflictMatrix.some((item) => item.effectiveDate === "2026-07-01"));
  assert.ok(lawConflictMatrix.some((item) => item.effectiveDate === "2027-01-01"));
  assert.ok(lawConflictMatrix.some((item) => item.effectiveDate === "2027-07-01"));
  assert.ok(lawConflictMatrix.some((item) => item.effectiveDate === "2028-01-01"));
  assert.ok(lawConflictMatrix.some((item) => item.effectiveDate === "2028-07-01"));

  for (const item of lawConflictMatrix) {
    assert.match(item.sourceUrl, /^https:\/\/www\.osha\.gov\.tw\//, item.id);
    assert.ok(["current", "future"].includes(item.status), item.id);
    assert.ok(item.examDecision.length >= 12, item.id);
    assert.ok(item.oldMaterialRisk.length >= 12, item.id);
  }
});

test("formal exams contain no unresolved 2026 conflict-keyword questions", () => {
  assert.equal(questionBankSummary.lawReviewPending, 0);
  const exam = selectFormalAcademicExam(officialAcademicQuestions, { random: () => 0.42 });
  assert.equal(exam.length, 80);
  assert.equal(exam.filter((item) => item.lawReviewStatus === "pending-2026").length, 0);
});
