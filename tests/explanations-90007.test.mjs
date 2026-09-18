import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import test from "node:test";

import records from "../data/explanations/90007.json" with { type: "json" };
import ethicsEvidence from "./fixtures/new-taipei-workplace-ethics-guide.json" with { type: "json" };
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import { validateFullExplanation } from "../lib/explanations/schema.mjs";
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
} from "../lib/questions.mjs";
import {
  selectFormalAcademicExam,
  selectQuestions,
  selectWrongReviewQuestions,
} from "../lib/exam-logic.mjs";

const subject = officialAcademicQuestions.filter((question) => question.subjectCode === "90007");
const recordsById = new Map(records.map((record) => [record.questionId, record]));
const bankSourceId = "official-bank-90007-A17";
const questionByNumber = (number) => subject.find((question) => question.sourceQuestionNo === number);

const broadEthicsSourceNumbers = [
  35, 37, 38, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 84, 86, 87,
];
const expectedExcludedNumbers = [
  25, 28, 34, 35, 36, 37, 38, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60,
  61, 62, 68, 79, 84, 86, 87, 91,
];

test("90007 has 100 complete records in exact A17 source order", () => {
  assert.equal(subject.length, 100);
  assert.equal(subject[0].category, "工作倫理與職業道德");
  assert.equal(records.length, 100);
  assert.deepEqual(records.map((record) => record.questionId), subject.map((question) => question.id));

  for (const [index, record] of records.entries()) {
    const validation = validateFullExplanation(subject[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(subject[index].explanationStatus, "full-v2", subject[index].id);
  }
});

test("90007 independently analyzes A-D with substantive grade-A evidence", () => {
  const ownersByText = new Map();
  for (const record of records) {
    const question = subject.find((item) => item.id === record.questionId);
    assert.ok(question, record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), ["A", "B", "C", "D"], record.questionId);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs substantive and bank evidence`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === bankSourceId), `${record.questionId} missing bank provenance`);
    assert.ok(
      question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== bankSourceId),
      `${record.questionId} missing resolved grade-A substantive evidence`,
    );
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 12, `${record.questionId} option ${optionId} reason too short`);
    }
    for (const [field, value] of [
      ["correctReason", record.correctReason],
      ...Object.entries(record.optionReasons).map(([optionId, reason]) => [`optionReasons.${optionId}`, reason]),
      ["keyPoint", record.keyPoint],
      ["examTip", record.examTip],
    ]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates another authored field`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("90007 grading and review decisions are explicit and safe", () => {
  for (const question of subject) {
    assert.notEqual(question.lawReviewStatus, "pending-2026", question.id);
    assert.match(question.lawReviewStatus, /^(?:screened-no-keyword-hit|reviewed-(?:no-conflict|conflict))$/, question.id);
    if (question.lawReviewStatus === "reviewed-conflict") {
      assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
      if (!question.gradable) {
        assert.match(question.gradingStatus, /^excluded-/, question.id);
        assert.equal(question.explanationParts.historicalGrading, undefined, question.id);
      }
    }
  }

  const expectedExcluded = new Map([
    [25, "OFF-90007-9d6a0fdd7e"],
    [28, "OFF-90007-07d31c4293"],
    [34, "OFF-90007-2de9da35c3"],
    [35, "OFF-90007-abe17a974d"],
    [36, "OFF-90007-95a5dcdf12"],
    [37, "OFF-90007-abdee3fc9e"],
    [38, "OFF-90007-662df856e4"],
    [50, "OFF-90007-3e47d9c595"],
    [51, "OFF-90007-756866e05e"],
    [52, "OFF-90007-478b0228d9"],
    [53, "OFF-90007-c7a4563f4a"],
    [54, "OFF-90007-c56d405ca5"],
    [55, "OFF-90007-8e8a0d1c76"],
    [56, "OFF-90007-a55123b026"],
    [57, "OFF-90007-bd7a102ae3"],
    [58, "OFF-90007-2780a7152d"],
    [59, "OFF-90007-6ffd76ce77"],
    [60, "OFF-90007-69a4da571c"],
    [61, "OFF-90007-90eb6e02e9"],
    [62, "OFF-90007-72154be0b9"],
    [68, "OFF-90007-5f37bfe5dc"],
    [79, "OFF-90007-64ad0aa568"],
    [84, "OFF-90007-712964ec58"],
    [86, "OFF-90007-12b0d035d9"],
    [87, "OFF-90007-966eb52643"],
    [91, "OFF-90007-e22563bb2b"],
  ]);
  for (const [number, questionId] of expectedExcluded) {
    const question = subject.find((item) => item.sourceQuestionNo === number);
    assert.equal(question?.id, questionId);
    assert.equal(question.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(question.gradable, false, questionId);
  }

  const report = getAcademicExplanationCoverage(subject);
  const historical = subject.find((question) => question.sourceQuestionNo === 91);
  assert.equal(historical?.lawReviewStatus, "reviewed-conflict");
  assert.equal(historical?.gradingStatus, "excluded-no-valid-option");
  assert.equal(historical?.explanationParts.historicalGrading, undefined);

  assert.deepEqual(report.gradingStatuses, { gradable: 74, "excluded-no-valid-option": 26 });
  assert.deepEqual(report.conflicts, {
    "screened-no-keyword-hit": 73,
    "reviewed-conflict": 26,
    "reviewed-no-conflict": 1,
  });
});

test("90007 authority-sensitive adjudications pin the actual provisions and source scope", () => {
  const q2 = recordsById.get("OFF-90007-ce9b78e6cd");
  assert.deepEqual(q2.sourceRefs[0], {
    sourceId: "personal-data-protection-act-operative-2023",
    locator: "第20條第2項、第3項；第48條第1項第3款",
  });
  assert.match(q2.correctReason, /第48條第1項第3款/u);
  assert.match(q2.optionReasons.D, /第48條第1項第3款/u);
  assert.doesNotMatch(JSON.stringify(q2), /第48條第4項/u);

  const q14 = questionByNumber(14);
  assert.equal(q14.gradingStatus, "gradable");
  assert.equal(q14.gradable, true);
  assert.equal(q14.lawReviewStatus, "reviewed-no-conflict");
  assert.match(q14.explanationParts.correctReason, /第101條第1項/u);
  assert.doesNotMatch(
    JSON.stringify(q14.explanationParts),
    /第101條(?:另有|規定法人已盡|的注意義務免罰)/u,
  );
  assert.equal(q14.explanationParts.sourceRefs[0].locator, "第91條、第101條第1項");

  const q36 = questionByNumber(36);
  assert.equal(q36.gradingStatus, "excluded-no-valid-option");
  assert.match(q36.explanationParts.sourceRefs[0].locator, /第3條/u);
  assert.match(q36.explanationParts.sourceRefs[1].locator, /第1條適用範圍/u);
  assert.doesNotMatch(q36.explanationParts.sourceRefs[1].locator, /第2條適用範圍/u);
  assert.match(q36.explanationParts.conflictNote, /題幹未說明.*政府機關.*上市上櫃/u);

  const q91 = questionByNumber(91);
  assert.equal(q91.gradingStatus, "excluded-no-valid-option");
  assert.equal(q91.explanationParts.historicalGrading, undefined);
  assert.match(q91.explanationParts.conflictNote, /A17.*未提供.*日期/u);
});

test("90007 ethics evidence snapshot pins the taxonomy to the final of five content paragraphs", () => {
  const paragraphs = ethicsEvidence.normalizedParagraphs;
  const snapshotHash = createHash("sha256").update(paragraphs.join("\n"), "utf8").digest("hex");

  assert.equal(
    academicSourceRegistry[ethicsEvidence.sourceId].url,
    ethicsEvidence.canonicalUrl,
  );
  assert.equal(paragraphs.length, 5);
  assert.match(paragraphs[2], /提供電子檔免費下載/u);
  assert.doesNotMatch(paragraphs[2], /分成四大類|每類再各分成6種德目/u);
  assert.match(paragraphs[4], /將職場倫理的品性規範分成四大類/u);
  assert.match(paragraphs[4], /每類再各分成6種德目/u);
  assert.equal(snapshotHash, ethicsEvidence.normalizedParagraphsSha256);
  assert.equal(
    ethicsEvidence.locator,
    "內容介紹末段（「將職場倫理的品性規範分成四大類」段）",
  );
});

test("90007 broad ethics citations never turn a taxonomy-only page into a unique answer", () => {
  for (const number of broadEthicsSourceNumbers) {
    const question = questionByNumber(number);
    const record = recordsById.get(question.id);
    const ethicsRef = record.sourceRefs.find((ref) => ref.sourceId === "new-taipei-workplace-ethics-guide");
    assert.equal(ethicsRef?.locator, ethicsEvidence.locator, `Q${number}`);
    assert.equal(question.gradingStatus, "excluded-no-valid-option", `Q${number}`);
    assert.equal(question.gradable, false, `Q${number}`);
    assert.equal(question.lawReviewStatus, "reviewed-conflict", `Q${number}`);
    assert.match(record.conflictNote, /未提供.*情境.*唯一/u, `Q${number}`);
  }
});

test("90007 real-corpus selectors exclude every independently unsupported question", () => {
  const excludedIds = expectedExcludedNumbers.map((number) => questionByNumber(number).id);
  const selectedPracticeIds = new Set(selectQuestions(subject, {
    stage: "must-pass",
    exam: "academic",
    limit: subject.length,
    random: () => 0.42,
  }).map((question) => question.id));
  const selectedWrongIds = new Set(selectWrongReviewQuestions(subject, excludedIds, {
    limit: excludedIds.length,
    random: () => 0.42,
  }).map((question) => question.id));
  const selectedFormalIds = new Set(selectFormalAcademicExam(officialAcademicQuestions, {
    random: () => 0.42,
  }).map((question) => question.id));

  for (const id of excludedIds) {
    assert.equal(selectedPracticeIds.has(id), false, id);
    assert.equal(selectedWrongIds.has(id), false, id);
    assert.equal(selectedFormalIds.has(id), false, id);
  }
});

test("90007 pins corrected primary sources and exact operative locators", () => {
  assert.equal(academicSourceRegistry["corruption-reporting-reward-rules"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=I0070003");
  assert.equal(academicSourceRegistry["witness-protection-act"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0030161");
  assert.equal(academicSourceRegistry["uncac-implementation-act"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=I0070011");
  assert.equal(academicSourceRegistry["procurement-personnel-ethics-guidelines"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0030095");
  assert.equal(academicSourceRegistry["twse-ethical-corporate-management-principles"].url, "https://twse-regulation.twse.com.tw/TW/law/DAT0201.aspx?FLCODE=FL055768");
  assert.equal(academicSourceRegistry["twse-sustainable-development-principles"].url, "https://twse-regulation.twse.com.tw/TW/law/DAT0201.aspx?FLCODE=FL052368");
  assert.match(recordsById.get("OFF-90007-4c0a4f9761").sourceRefs[0].locator, /第7條第1項、第4項/u);
  assert.match(recordsById.get("OFF-90007-b76a17e0fa").sourceRefs[0].locator, /第9條/u);
  assert.match(recordsById.get("OFF-90007-8308cc6b7c").sourceRefs[0].locator, /第3條、第6條、第7條/u);
  assert.match(recordsById.get("OFF-90007-b528e58eb3").sourceRefs[0].locator, /第6條、第7條、第9條、第10條、第13條之1/u);
  assert.match(recordsById.get("OFF-90007-abe17a974d").sourceRefs[0].locator, /第13條.*第19條/u);
  assert.match(recordsById.get("OFF-90007-abdee3fc9e").sourceRefs[0].locator, /第8條.*第20條/u);
  assert.match(recordsById.get("OFF-90007-b02be7655b").sourceRefs[0].locator, /第4條第1款至第3款/u);
  assert.match(recordsById.get("OFF-90007-6c0cd86ffe").sourceRefs[0].locator, /第3條/u);
  assert.match(recordsById.get("OFF-90007-60784010f1").sourceRefs[0].locator, /第4條第1項第5款、第6款；第9條/u);
  assert.match(recordsById.get("OFF-90007-334aa91ea4").sourceRefs[0].locator, /第8條第1項第1款/u);
  assert.match(recordsById.get("OFF-90007-b61e94ee0e").sourceRefs[0].locator, /第38條之1第3項、第4項、第6項/u);
  assert.equal(academicSourceRegistry["hpa-tobacco-control-overview"].url, "https://www.hpa.gov.tw/41/s");
  assert.equal(academicSourceRegistry["hpa-quitting-services-2024"].url, "https://www.hpa.gov.tw/4809/17999/n");
});

test("Task 6 cumulative checkpoint completes all four common subjects", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(report.subjects["90007"], { total: 100, fullV2: 100, incomplete: 0 });
  assert.equal(report.fullV2, 1328);
  assert.equal(report.incomplete, 0);
  assert.equal(report.subjects["90006"].fullV2 + report.subjects["90007"].fullV2, 200);
  assert.equal(report.subjects["90006"].total + report.subjects["90007"].total
    + report.subjects["90008"].total + report.subjects["90009"].total, 396);
  assert.equal(report.subjects["90008"].fullV2, 99);
  assert.equal(report.subjects["90009"].fullV2, 97);
});

test("coverage CLI keeps 90007 and the all-bank strict gate green", () => {
  const subjectGate = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "90007",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(subjectGate.status, 0, subjectGate.stderr || subjectGate.stdout);
  assert.match(subjectGate.stdout, /^90007: 100\/100 full-v2, 0 incomplete/m);

  const allGate = spawnSync(process.execPath, ["scripts/report-explanation-gaps.mjs", "--require-complete"], { encoding: "utf8" });
  assert.equal(allGate.status, 0, allGate.stderr || allGate.stdout);
  assert.match(allGate.stdout, /all subjects: 1328\/1328 full-v2, 0 incomplete/);
});
