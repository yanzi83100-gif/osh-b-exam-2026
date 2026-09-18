import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
  officialAcademicSourceInventory,
} from "../lib/questions.mjs";

test("reports renderable inventory without fabricating excluded source questions", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);

  assert.deepEqual(report.inventory, {
    "22200-wi01": 375,
    "22200-wi02": 96,
    "22200-wi03": 461,
    "90006": 100,
    "90007": 100,
    "90008": 99,
    "90009": 97,
  });
  assert.equal(report.total, 1328);
});

test("exposes the exact raw-source inventory separately from renderable coverage", () => {
  assert.deepEqual(officialAcademicSourceInventory.inventory, {
    "22200-wi01": 375,
    "22200-wi02": 96,
    "22200-wi03": 461,
    "90006": 100,
    "90007": 100,
    "90008": 99,
    "90009": 99,
  });
  assert.equal(officialAcademicSourceInventory.total, 1330);
  assert.equal(officialAcademicSourceInventory.nonRenderable, 2);
});

test("derives inventory from the questions supplied to coverage", () => {
  const report = getAcademicExplanationCoverage([
    { subjectCode: "22200", sourceChapter: "wi01", explanationStatus: "full-v2" },
    { subjectCode: "90009", explanationStatus: "official-answer-only" },
  ]);

  assert.deepEqual(report.inventory, { "22200-wi01": 1, "90009": 1 });
  assert.equal(report.total, 2);
});

test("breaks down complete authored explanation, conflict, and grading state", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);

  assert.deepEqual(report.status, { "full-v2": 1328 });
  assert.equal(report.fullV2, 1328);
  assert.equal(report.officialAnswerOnly, 0);
  assert.equal(report.incomplete, 0);
  assert.equal(report.conflicts["pending-2026"], undefined);
  assert.equal(report.conflicts["screened-no-keyword-hit"], 966);
  assert.equal(report.conflicts["reviewed-conflict"], 264);
  assert.equal(report.conflicts["reviewed-no-conflict"], 98);
  assert.deepEqual(report.sourceStatuses, { active: 1313, deleted: 15 });
  assert.deepEqual(report.gradingStatuses, {
    gradable: 1064,
    "excluded-no-valid-option": 252,
    "excluded-source-deleted": 12,
  });
  const historicalGrades = officialAcademicQuestions.filter((question) => question.explanationParts?.historicalGrading);
  assert.equal(historicalGrades.length, 9);
  assert.ok(historicalGrades.every((question) => question.lawReviewStatus === "reviewed-conflict" && question.gradable));
  assert.ok(historicalGrades.every((question) => {
    const historical = question.explanationParts.historicalGrading;
    return historical.basisSourceRef.sourceId.normalize("NFKC").trim().toLowerCase()
      !== historical.currentLawSourceRef.sourceId.normalize("NFKC").trim().toLowerCase();
  }), "all nine historical grades use distinct canonical sourceIds for historical and current law");

  const professional = getAcademicExplanationCoverage(
    officialAcademicQuestions.filter((question) => question.subjectCode === "22200"),
  );
  assert.deepEqual(professional.conflicts, {
    "screened-no-keyword-hit": 638,
    "reviewed-conflict": 199,
    "reviewed-no-conflict": 95,
  });
  assert.deepEqual(professional.gradingStatuses, {
    gradable: 735,
    "excluded-no-valid-option": 190,
    "excluded-source-deleted": 7,
  });
  const wi03 = getAcademicExplanationCoverage(
    officialAcademicQuestions.filter((question) => question.subjectCode === "22200" && question.sourceChapter === "wi03"),
  );
  assert.deepEqual(wi03.conflicts, {
    "screened-no-keyword-hit": 284,
    "reviewed-conflict": 152,
    "reviewed-no-conflict": 25,
  });
  assert.deepEqual(wi03.gradingStatuses, {
    gradable: 307,
    "excluded-no-valid-option": 149,
    "excluded-source-deleted": 5,
  });
});

test("keeps subject and chapter coverage separate from display categories", () => {
  const report = getAcademicExplanationCoverage([
    { id: "Q1", subjectCode: "22200", sourceChapter: "wi01", explanationStatus: "full-v2", lawReviewStatus: "screened-no-keyword-hit" },
    { id: "Q2", subjectCode: "22200", sourceChapter: "wi01", explanationStatus: "official-answer-only", lawReviewStatus: "pending-2026" },
    { id: "Q3", subjectCode: "90006", sourceChapter: "wi01", explanationStatus: "full-v2", lawReviewStatus: "screened-no-keyword-hit" },
  ]);

  assert.deepEqual(report.subjects, {
    "22200": { total: 2, fullV2: 1, incomplete: 1 },
    "90006": { total: 1, fullV2: 1, incomplete: 0 },
  });
  assert.deepEqual(report.chapters, {
    "22200-wi01": { total: 2, fullV2: 1, incomplete: 1 },
  });
  assert.deepEqual(report.conflicts, {
    "pending-2026": 1,
    "screened-no-keyword-hit": 2,
  });
});

test("individually migrates every former stale-law record under historical grading", () => {
  const expected = new Map([
    ["OFF-22200-ae154aed15", "gradable"],
    ["OFF-22200-5f75677e97", "gradable"],
    ["OFF-22200-65ac96940d", "gradable"],
    ["OFF-22200-b7710a3ed2", "excluded-no-valid-option"],
    ["OFF-22200-33e128b7cf", "gradable"],
    ["OFF-22200-75695f7512", "gradable"],
    ["OFF-22200-f3d52cd510", "excluded-no-valid-option"],
    ["OFF-22200-ebe88337ab", "gradable"],
    ["OFF-22200-594e391dd9", "gradable"],
    ["OFF-22200-dfd4cf1807", "gradable"],
    ["OFF-22200-928b914995", "excluded-no-valid-option"],
  ]);

  for (const [questionId, gradingStatus] of expected) {
    const question = officialAcademicQuestions.find((item) => item.id === questionId);
    assert.equal(question?.gradingStatus, gradingStatus, questionId);
    assert.equal(
      Boolean(question?.explanationParts.historicalGrading),
      gradingStatus === "gradable",
      questionId,
    );
  }
  assert.equal(officialAcademicQuestions.some((question) => question.gradingStatus === "excluded-stale-law"), false);
});

test("coverage CLI confirms the completed wi02 authoring queue", () => {
  const result = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "22200",
    "--chapter", "wi02",
    "--require-complete",
  ], { encoding: "utf8" });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /22200-wi02: 96\/96 full-v2, 0 incomplete/);
  assert.match(result.stdout, /screened-no-keyword-hit=58, reviewed-no-conflict=26, reviewed-conflict=12/);
  assert.equal(result.stderr, "");
});

test("unfiltered coverage CLI distinguishes raw source and renderable banks", () => {
  const result = spawnSync(process.execPath, ["scripts/report-explanation-gaps.mjs"], { encoding: "utf8" });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Source inventory: 1330 raw, 1328 renderable, 2 image-only excluded/);
  assert.match(result.stdout, /all subjects: 1328\/1328 full-v2, 0 incomplete/);
});

test("coverage CLI confirms the completed wi03 and professional Task 5 gates", () => {
  const wi03 = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "22200",
    "--chapter", "wi03",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(wi03.status, 0, wi03.stderr || wi03.stdout);
  assert.match(wi03.stdout, /22200-wi03: 461\/461 full-v2, 0 incomplete/);

  const professional = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "22200",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(professional.status, 0, professional.stderr || professional.stdout);
  assert.match(professional.stdout, /^22200: 932\/932 full-v2, 0 incomplete/m);
});
