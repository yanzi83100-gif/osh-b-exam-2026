import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import records from "../data/explanations/90006.json" with { type: "json" };
import { validateFullExplanation } from "../lib/explanations/schema.mjs";
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
} from "../lib/questions.mjs";

const subject = officialAcademicQuestions.filter((question) => question.subjectCode === "90006");
const recordsById = new Map(records.map((record) => [record.questionId, record]));
const bankSourceId = "official-bank-90006-A18";

test("90006 completes all 100 renderable questions in exact official A18 order", () => {
  assert.equal(subject.length, 100);
  assert.equal(subject[0].category, "職業安全衛生");
  assert.equal(
    records.length,
    100,
    `missing 90006 records:\n${subject.filter((question) => !recordsById.has(question.id)).map((question) => question.id).join("\n")}`,
  );
  assert.deepEqual(records.map((record) => record.questionId), subject.map((question) => question.id));

  for (const [index, record] of records.entries()) {
    const validation = validateFullExplanation(subject[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(subject[index].explanationStatus, "full-v2", subject[index].id);
  }
});

test("90006 explanations independently analyze A-D and use substantive grade-A evidence", () => {
  const ownersByText = new Map();

  for (const record of records) {
    const question = subject.find((item) => item.id === record.questionId);
    assert.ok(question, record.questionId);
    assert.deepEqual(
      Object.keys(record.optionReasons).sort(),
      question.options.map((option) => option.id).sort(),
      record.questionId,
    );
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === bankSourceId), `${record.questionId} missing bank locator`);
    assert.ok(
      question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== bankSourceId),
      `${record.questionId} missing resolved substantive grade-A source`,
    );

    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 12, `${record.questionId} option ${optionId} reason too short`);
    }
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator for ${ref.sourceId}`);
    }
    for (const [field, value] of [
      ["correctReason", record.correctReason],
      ...Object.entries(record.optionReasons).map(([optionId, reason]) => [`optionReasons.${optionId}`, reason]),
      ["keyPoint", record.keyPoint],
      ["examTip", record.examTip],
    ]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      const priorOwner = ownersByText.get(normalized);
      assert.equal(priorOwner, undefined, `${record.questionId} ${field} duplicates ${priorOwner ?? "another field"}`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("90006 and cumulative Task 6 checkpoint coverage reflect the completed common bank", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(report.subjects["90006"], { total: 100, fullV2: 100, incomplete: 0 });
  assert.equal(report.fullV2, 1328);
  assert.equal(report.incomplete, 0);
  assert.deepEqual(report.status, { "full-v2": 1328 });

  assert.deepEqual(report.subjects["90007"], { total: 100, fullV2: 100, incomplete: 0 });
  assert.deepEqual(report.subjects["90008"], { total: 99, fullV2: 99, incomplete: 0 });
  assert.deepEqual(report.subjects["90009"], { total: 97, fullV2: 97, incomplete: 0 });
});

test("90006 grading and review states are explicit and safe for every conflict", () => {
  for (const question of subject) {
    assert.notEqual(question.lawReviewStatus, "pending-2026", question.id);
    assert.match(question.lawReviewStatus, /^(?:screened-no-keyword-hit|reviewed-(?:no-conflict|conflict))$/, question.id);
    if (question.lawReviewStatus === "reviewed-conflict") {
      assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
      if (question.gradingStatus === "gradable") {
        assert.ok(question.explanationParts.historicalGrading, question.id);
      } else {
        assert.match(question.gradingStatus, /^excluded-/, question.id);
        assert.equal(question.gradable, false, question.id);
        assert.equal(question.explanationParts.historicalGrading, undefined, question.id);
      }
    }
  }

  const subjectReport = getAcademicExplanationCoverage(subject);
  assert.deepEqual(subjectReport.gradingStatuses, {
    gradable: 93,
    "excluded-no-valid-option": 7,
  });
  assert.deepEqual(subjectReport.conflicts, {
    "screened-no-keyword-hit": 93,
    "reviewed-conflict": 7,
  });

  const cumulative = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(cumulative.gradingStatuses, {
    gradable: 1064,
    "excluded-no-valid-option": 252,
    "excluded-source-deleted": 12,
  });
  assert.deepEqual(cumulative.conflicts, {
    "screened-no-keyword-hit": 966,
    "reviewed-conflict": 264,
    "reviewed-no-conflict": 98,
  });
});

test("90006 excludes every unsupported, nonunique, or stale-law key", () => {
  const expected = new Map([
    [27, "OFF-90006-d7d6b03b62"],
    [59, "OFF-90006-b575641758"],
    [60, "OFF-90006-8c21364e4a"],
    [73, "OFF-90006-4a41a7a4e4"],
    [78, "OFF-90006-93200c2a21"],
    [79, "OFF-90006-5d41b81800"],
    [87, "OFF-90006-c66e4f374e"],
  ]);
  for (const [number, questionId] of expected) {
    const question = subject.find((item) => item.sourceQuestionNo === number);
    assert.equal(question?.id, questionId);
    assert.equal(question.lawReviewStatus, "reviewed-conflict");
    assert.equal(question.gradingStatus, "excluded-no-valid-option");
    assert.equal(question.gradable, false);
    assert.equal(question.explanationParts.historicalGrading, undefined);
  }
});

test("90006 review fixes preserve exact authority and evidence boundaries", () => {
  const byNumber = (number) => {
    const question = subject.find((item) => item.sourceQuestionNo === number);
    assert.ok(question, `missing 90006 Q${number}`);
    return recordsById.get(question.id);
  };

  assert.equal(
    byNumber(13).sourceRefs.find((ref) => ref.sourceId === "osha-training-rules")?.locator,
    "第10條第1項第8款",
  );

  const q25 = byNumber(25);
  assert.equal(q25.sourceRefs.find((ref) => ref.sourceId === "osha-act")?.locator, "第8條第2項第1款至第5款");
  assert.ok(!q25.sourceRefs.some((ref) => ref.sourceId === "machinery-type-verification-rules"));

  const q49 = byNumber(49);
  assert.match(q49.sourceRefs.find((ref) => ref.sourceId === "osha-facilities-rules")?.locator ?? "", /第56條/u);
  assert.ok(q49.sourceRefs.some((ref) => ref.sourceId === "us-osha-eye-face-standard"));

  const q54 = byNumber(54);
  assert.match(
    q54.sourceRefs.find((ref) => ref.sourceId === "osha-facilities-rules")?.locator ?? "",
    /第21-1條.*第21-2條/u,
  );
  assert.match(
    q54.sourceRefs.find((ref) => ref.sourceId === "osha-facilities-rules-2024-08-01")?.locator ?? "",
    /第116條第3款、第15款.*2026-12-31前現行適用版本/u,
  );

  assert.ok(byNumber(55).sourceRefs.some((ref) => ref.sourceId === "msa-v-gard-h1-inspection"));
  assert.ok(!byNumber(55).sourceRefs.some((ref) => ref.sourceId === "bsmi-protective-helmet-standards"));
  assert.ok(byNumber(61).sourceRefs.some((ref) => ref.sourceId === "us-niosh-shift-work-cardiovascular"));
  assert.ok(byNumber(65).sourceRefs.some((ref) => ref.sourceId === "us-niosh-regular-predictable-schedules"));
  assert.ok(byNumber(65).sourceRefs.some((ref) => ref.sourceId === "us-niosh-schedule-design-guidelines"));

  const q87 = subject.find((item) => item.sourceQuestionNo === 87);
  assert.equal(q87.gradingStatus, "excluded-no-valid-option");
  assert.equal(q87.gradable, false);
  assert.equal(q87.lawReviewStatus, "reviewed-conflict");
  assert.equal(q87.explanationParts.historicalGrading, undefined);
  assert.ok(byNumber(87).sourceRefs.some((ref) => ref.sourceId === "taiwan-ilosh-unsafe-behavior-alert"));
  assert.ok(!byNumber(87).sourceRefs.some((ref) => ref.sourceId === "taiwan-osha-accident-investigation-case"));
});

test("coverage CLI keeps the exact subject and all-bank gates green after Task 6", () => {
  const subjectGate = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "90006",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(subjectGate.status, 0, subjectGate.stderr || subjectGate.stdout);
  assert.match(subjectGate.stdout, /^90006: 100\/100 full-v2, 0 incomplete/m);

  const allGate = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(allGate.status, 0, allGate.stderr || allGate.stdout);
  assert.match(allGate.stdout, /all subjects: 1328\/1328 full-v2, 0 incomplete/);
});
