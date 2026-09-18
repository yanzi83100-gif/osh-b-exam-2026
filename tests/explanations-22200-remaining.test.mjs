import assert from "node:assert/strict";
import test from "node:test";

import wi02Records from "../data/explanations/22200-wi02.json" with { type: "json" };
import wi03Records from "../data/explanations/22200-wi03.json" with { type: "json" };
import { validateFullExplanation } from "../lib/explanations/schema.mjs";
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import { officialAcademicQuestions } from "../lib/questions.mjs";

const professional = officialAcademicQuestions.filter((question) => question.subjectCode === "22200");
const wi01 = professional.filter((question) => question.sourceChapter === "wi01");
const wi02 = professional.filter((question) => question.sourceChapter === "wi02");
const wi03 = professional.filter((question) => question.sourceChapter === "wi03");
const wi02RecordsById = new Map(wi02Records.map((record) => [record.questionId, record]));
const wi03RecordsById = new Map(wi03Records.map((record) => [record.questionId, record]));
const wi03Batch1Records = wi03Records.slice(0, 50);
const wi03Batch2Records = wi03Records.slice(50, 100);
const wi03Batch3Records = wi03Records.slice(100, 150);
const wi03Batch4Records = wi03Records.slice(150, 200);
const wi03Batch5Records = wi03Records.slice(200, 250);
const wi03Batch6Records = wi03Records.slice(250, 300);
const wi03Batch7Records = wi03Records.slice(300, 350);
const wi03Batch8Records = wi03Records.slice(350, 400);
const wi03Batch9Records = wi03Records.slice(400, 450);
const wi03Batch10Records = wi03Records.slice(450, 461);

const originalWi02KeywordHits = new Set([
  "OFF-22200-08fe4d67b8",
  "OFF-22200-3f6b3d124c",
  "OFF-22200-bad59481b6",
  "OFF-22200-eeb2d1e955",
  "OFF-22200-efdfe89d16",
  "OFF-22200-13b78cb6bc",
  "OFF-22200-75695f7512",
  "OFF-22200-1ca50e2f06",
  "OFF-22200-ee96d98bc1",
  "OFF-22200-6c63876afe",
  "OFF-22200-c8ebfad446",
  "OFF-22200-68995d67ca",
  "OFF-22200-197ae65653",
  "OFF-22200-a5ef2e0d63",
  "OFF-22200-e94c63b3f6",
  "OFF-22200-ca986ebeed",
  "OFF-22200-5101310aba",
  "OFF-22200-f3d52cd510",
  "OFF-22200-df6eca3692",
  "OFF-22200-8ceb59550a",
  "OFF-22200-b3ea87bbdd",
  "OFF-22200-2850486d54",
  "OFF-22200-fb5c01114f",
  "OFF-22200-e7fbff0456",
  "OFF-22200-4ed7a575ab",
  "OFF-22200-9b66393e33",
  "OFF-22200-4e3b343e1e",
  "OFF-22200-6e29b9aa53",
  "OFF-22200-931212541e",
  "OFF-22200-77456f4c89",
  "OFF-22200-ebe88337ab",
  "OFF-22200-e49a2407e7",
]);

test("wi02 completes all 96 questions in exact official source order", () => {
  assert.equal(wi02.length, 96);
  assert.equal(
    wi02Records.length,
    96,
    `missing wi02 records:\n${wi02.filter((question) => !wi02RecordsById.has(question.id)).map((question) => question.id).join("\n")}`,
  );
  assert.deepEqual(
    wi02Records.map((record) => record.questionId),
    wi02.map((question) => question.id),
  );

  for (const [index, record] of wi02Records.entries()) {
    const validation = validateFullExplanation(wi02[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(wi02[index].explanationStatus, "full-v2", wi02[index].id);
  }
});

test("wi02 explanations have independent option analysis and resolved primary provenance", () => {
  assert.equal(wi02Records.length, 96);
  const ownersByText = new Map();

  for (const record of wi02Records) {
    const question = wi02.find((item) => item.id === record.questionId);
    assert.ok(question, record.questionId);
    assert.deepEqual(
      Object.keys(record.optionReasons).sort(),
      question.options.map((option) => option.id).sort(),
      record.questionId,
    );
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(
      record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"),
      `${record.questionId} missing official-bank locator`,
    );
    assert.ok(
      question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"),
      `${record.questionId} missing resolved grade-A primary source`,
    );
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

test("wi02 individually adjudicates all 32 keyword hits and every grading conflict", () => {
  assert.equal(originalWi02KeywordHits.size, 32);
  const pending = wi02.filter((question) => question.lawReviewStatus === "pending-2026");
  assert.deepEqual(
    pending.map((question) => question.id),
    [],
    `pending wi02 reviews:\n${pending.map((question) => question.id).join("\n")}`,
  );

  for (const question of wi02.filter((item) => originalWi02KeywordHits.has(item.id))) {
    assert.match(question.lawReviewStatus, /^reviewed-(?:no-conflict|conflict)$/, question.id);
    assert.match(question.explanationParts.conflictNote ?? "", /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
  }
  for (const question of wi02.filter((item) => item.lawReviewStatus === "reviewed-conflict")) {
    if (question.gradingStatus === "gradable") {
      assert.ok(question.explanationParts.historicalGrading, question.id);
      assert.equal(question.gradable, true, question.id);
    } else {
      assert.match(question.gradingStatus, /^excluded-/, question.id);
      assert.equal(question.gradable, false, question.id);
    }
    assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, question.id);
  }
  for (const question of wi02.filter((item) => item.lawReviewStatus === "reviewed-no-conflict")) {
    if (question.sourceStatus === "deleted") {
      assert.equal(question.gradingStatus, "excluded-source-deleted", question.id);
      assert.equal(question.gradable, false, question.id);
    } else {
      assert.equal(question.gradingStatus, "gradable", question.id);
      assert.equal(question.gradable, true, question.id);
    }
  }
});

test("wi02 pins the 2026 transition thresholds, deleted item, and non-unique actors", () => {
  assert.equal(academicSourceRegistry["osha-management-measures"].version, "2026-06-29（2026-07-01施行）");
  assert.equal(academicSourceRegistry["osha-enforcement-rules"].version, "2026-06-26（2026-07-01施行）");
  assert.equal(academicSourceRegistry["osha-enforcement-rules-2020-02-27"].version, "2020-02-27（沿用至2026-06-30）");

  const expectedStatuses = new Map([
    ["OFF-22200-75695f7512", "gradable"], // Historical 16; current Article 12-1 has 15.
    ["OFF-22200-ee96d98bc1", "excluded-no-valid-option"], // current boundary is under 30, not 30 or fewer.
    ["OFF-22200-08a545d01f", "excluded-source-deleted"],
    ["OFF-22200-02bd3da6af", "excluded-no-valid-option"], // no official rule uniquely assigns form drafting.
    ["OFF-22200-f3d52cd510", "excluded-no-valid-option"], // no independent historical authority proves B.
    ["OFF-22200-debfed3327", "excluded-no-valid-option"],
    ["OFF-22200-0737b22092", "excluded-no-valid-option"],
    ["OFF-22200-b7dc431789", "excluded-no-valid-option"],
    ["OFF-22200-2850486d54", "excluded-no-valid-option"],
    ["OFF-22200-6e29b9aa53", "excluded-no-valid-option"],
    ["OFF-22200-bc59b25d31", "excluded-no-valid-option"],
    ["OFF-22200-931212541e", "excluded-no-valid-option"],
    ["OFF-22200-ebe88337ab", "gradable"],
  ]);
  for (const [questionId, status] of expectedStatuses) {
    const question = wi02.find((item) => item.id === questionId);
    assert.ok(question, questionId);
    assert.equal(question.gradingStatus, status, questionId);
    assert.equal(question.gradable, status === "gradable", questionId);
    assert.match(question.explanationParts.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, questionId);
  }

  for (const questionId of [
    "OFF-22200-efdfe89d16",
    "OFF-22200-13b78cb6bc",
    "OFF-22200-1ca50e2f06",
    "OFF-22200-77456f4c89",
    "OFF-22200-1995103f19",
  ]) {
    const question = wi02.find((item) => item.id === questionId);
    assert.equal(question.gradingStatus, "gradable", questionId);
    assert.equal(question.gradable, true, questionId);
  }

  const threshold = wi02.find((question) => question.id === "OFF-22200-1995103f19");
  assert.deepEqual(threshold.answer, ["C", "D"]);
  assert.ok(threshold.sourceRefs.some((ref) => ref.sourceId === "osha-management-measures" && ref.locator.includes("第12條之2")));
});

test("wi02 uses the exact operative management-rule article hierarchy", () => {
  const exactLocators = new Map([
    ["OFF-22200-efdfe89d16", "第12條之1第4項第8款、第9款、第11款"],
    ["OFF-22200-13b78cb6bc", "第12條之1第4項第13款"],
    ["OFF-22200-75695f7512", "第12條之1第4項第1款至第15款（2026-07-01施行）"],
    ["OFF-22200-ee96d98bc1", "第12條之1第2項"],
    ["OFF-22200-511a9eb5d8", "第12條之1第4項第13款"],
    ["OFF-22200-5101310aba", "第12條之1第4項第6款"],
    ["OFF-22200-08a545d01f", "第12條之1第3項"],
    ["OFF-22200-2f6357385c", "第3條之2、第12條之2第1項第1款"],
    ["OFF-22200-e70a388ec3", "第12條之1第4項第6款"],
    ["OFF-22200-931212541e", "第12條之1第4項第13款"],
    ["OFF-22200-77456f4c89", "第12條之1第4項第1款、第6款、第12款"],
    ["OFF-22200-ebe88337ab", "第12條之1第2項（2026-07-01施行：各級主管依職責指揮、監督所屬人員）"],
    ["OFF-22200-7697f5805f", "第5條之1、第12條之1第2項、第3項"],
    ["OFF-22200-c098335d9f", "第12條之1第4項第6款、第13款"],
  ]);

  for (const [questionId, locator] of exactLocators) {
    const record = wi02RecordsById.get(questionId);
    assert.equal(record.sourceRefs.find((ref) => ref.sourceId === "osha-management-measures")?.locator, locator, questionId);
  }
});

test("wi02 pins every 2026 management-plan guidance citation to a stable section", () => {
  const exactLocators = new Map([
    ["OFF-22200-bad59481b6", "參、二、（二）目標（領先指標與落後指標）"],
    ["OFF-22200-6ec09521e1", "參、二、（一）政策"],
    ["OFF-22200-6ed169ed25", "參、二、（三）各單位職責"],
    ["OFF-22200-1ca50e2f06", "參、一、定義"],
    ["OFF-22200-ee96d98bc1", "參、一、定義"],
    ["OFF-22200-6c63876afe", "參、二、（一）政策"],
    ["OFF-22200-c8ebfad446", "參、二、（二）目標（領先指標與落後指標）"],
    ["OFF-22200-68995d67ca", "參、二、（二）目標"],
    ["OFF-22200-197ae65653", "參、一、定義；參、二、（二）目標"],
    ["OFF-22200-a5ef2e0d63", "參、二、（八）績效考核"],
    ["OFF-22200-e94c63b3f6", "參、二、（一）政策；參、二、（二）目標"],
    ["OFF-22200-ca986ebeed", "參、二、（二）目標"],
    ["OFF-22200-5101310aba", "參、二、（四）計畫項目第6目：安全衛生作業標準"],
    ["OFF-22200-da29702798", "參、二、（五）實施方法與績效指標；參、二、（六）實施單位及人員、完成期限（鍋爐範例）"],
    ["OFF-22200-edea7a754d", "參、二、（四）計畫項目第7目：定期檢查、重點檢查、作業檢點及現場巡視"],
    ["OFF-22200-d79138acdb", "參、二、（三）各單位職責"],
    ["OFF-22200-02bd3da6af", "參、二、（三）各單位職責；參、二、（六）實施單位及人員、完成期限"],
    ["OFF-22200-f3d52cd510", "參、二、（三）各單位職責"],
    ["OFF-22200-ddae16632d", "貳、二、（一）規章之架構第7目：頒布實施及修正"],
    ["OFF-22200-38f2a091d7", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目"],
    ["OFF-22200-de3ad0b593", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目"],
    ["OFF-22200-e70a388ec3", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目"],
    ["OFF-22200-debfed3327", "參、二、（三）各單位職責"],
    ["OFF-22200-0737b22092", "參、二、（三）各單位職責"],
    ["OFF-22200-b7dc431789", "參、二、（三）各單位職責"],
    ["OFF-22200-d5f1a55c9d", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目；參、二、（四）計畫項目第8目：安全衛生教育訓練"],
    ["OFF-22200-c36e67a539", "參、二、（七）經費編列"],
    ["OFF-22200-6e29b9aa53", "參、二、（八）績效考核"],
    ["OFF-22200-bc59b25d31", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目；第9類「事故處理」"],
    ["OFF-22200-931212541e", "貳、二、（二）規章之種類第9類「事故處理」；參、二、（八）績效考核"],
    ["OFF-22200-e49a2407e7", "參、二、（二）目標"],
    ["OFF-22200-c098335d9f", "貳、二、（二）規章之種類第6類「安全衛生管控」第7目、第14目"],
  ]);
  const uses = wi02Records.filter((record) => record.sourceRefs.some((ref) => ref.sourceId === "osha-management-plan-guidance-2026"));
  assert.equal(uses.length, 32);
  assert.deepEqual(new Set(uses.map((record) => record.questionId)), new Set(exactLocators.keys()));

  for (const [questionId, locator] of exactLocators) {
    const record = wi02RecordsById.get(questionId);
    assert.equal(record.sourceRefs.find((ref) => ref.sourceId === "osha-management-plan-guidance-2026")?.locator, locator, questionId);
  }
});

test("wi02 preserves exact dedicated-unit, contracting, evacuation, and unsupported-answer semantics", () => {
  const q17 = wi02RecordsById.get("OFF-22200-9202aa113a");
  const q17Text = [q17.correctReason, ...Object.values(q17.optionReasons), q17.keyPoint].join(" ");
  assert.match(q17Text, /一級管理單位.*專責|專責.*一級管理單位/);
  assert.match(q17Text, /業務主管.*專職/);
  assert.doesNotMatch(q17Text, /放寬.*專責.*一級|專責[／及、]一級/);

  const q50 = wi02RecordsById.get("OFF-22200-8ceb59550a");
  assert.match(q50.optionReasons.D, /事業單位.*要求.*承攬人.*開工前.*提出.*施工(?:說明|計畫)/);
  assert.equal(q50.sourceRefs.find((ref) => ref.sourceId === "contractor-management-guideline")?.locator, "第4點（五）第4目：事業單位應要求承攬人於正式開工前提出施工說明書或計畫書");

  const q52 = wi02RecordsById.get("OFF-22200-2850486d54");
  assert.match(q52.correctReason, /勞工法令.*職業安全衛生法令|職業安全衛生法令.*勞工法令/);
  assert.equal(q52.sourceRefs.find((ref) => ref.sourceId === "osha-act")?.locator, "第27條第1項第4款、第5款；第32條第1項");
  assert.equal(q52.sourceRefs.find((ref) => ref.sourceId === "osha-management-measures")?.locator, "第12條之5第1項");

  const q36 = wi02RecordsById.get("OFF-22200-40759eb2a4");
  assert.match(`${q36.correctReason} ${q36.keyPoint}`, /至少應規劃二條疏散路線及二處集合地點/);
  assert.match(`${q36.correctReason} ${q36.keyPoint}`, /定期檢查.*通暢可用/);
  assert.doesNotMatch(`${q36.correctReason} ${q36.keyPoint}`, /通常/);
  assert.equal(q36.sourceRefs.find((ref) => ref.sourceId === "emergency-response-guideline")?.locator, "第4點（四）第4目：至少二條疏散路線、二處集合地點及定期檢查");

  for (const questionId of ["OFF-22200-6e29b9aa53", "OFF-22200-bc59b25d31"]) {
    const record = wi02RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.match(record.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, questionId);
  }
});

test("wi02 status totals stay explicit after adjudicating keyword and non-keyword conflicts", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi02, (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 58, "reviewed-no-conflict": 26, "reviewed-conflict": 12 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi02, (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 85, "excluded-no-valid-option": 10, "excluded-source-deleted": 1 },
  );
});

test("wi03 batch 1 completes the first 50 questions in exact official source order", () => {
  const batch = wi03.slice(0, 50);
  assert.equal(wi03.length, 461);
  assert.equal(wi03Batch1Records.length, 50);
  assert.deepEqual(wi03Batch1Records.map((record) => record.questionId), batch.map((question) => question.id));

  for (const [index, record] of wi03Batch1Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 1 explanations have independent option analysis and primary provenance", () => {
  const ownersByText = new Map();
  for (const record of wi03Batch1Records) {
    const question = wi03.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary source`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator`);
    }
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates prior text`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("wi03 batch 2 completes questions 51 through 100 in exact official source order", () => {
  const batch = wi03.slice(50, 100);
  assert.equal(wi03Records.slice(0, 100).length, 100);
  assert.equal(wi03Batch2Records.length, 50);
  assert.deepEqual(wi03Batch2Records.map((record) => record.questionId), batch.map((question) => question.id));

  for (const [index, record] of wi03Batch2Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 2 explanations have independent option analysis and primary provenance", () => {
  assert.equal(wi03Batch2Records.length, 50);
  const ownersByText = new Map();
  for (const record of wi03Batch1Records) {
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      ownersByText.set(value.trim().replace(/\s+/g, " "), `${record.questionId} ${field}`);
    }
  }
  for (const record of wi03Batch2Records) {
    const question = wi03.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) {
      assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    }
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary source`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator`);
    }
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates prior text`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("wi03 batch 2 pins equipment scope, dimensions, fall controls, and fire chemistry", () => {
  const exactLocators = new Map([
    ["OFF-22200-1b2bc90b7d", ["machinery-equipment-safety-standard", "第2條、第5章第71條至第84條：適用機械範圍及動力堆高機安全標準"]],
    ["OFF-22200-04eb04634e", ["machinery-equipment-safety-standard", "第60條第1項：木材加工用圓盤鋸設反撥預防裝置（橫切用或反撥無危害者除外）"]],
    ["OFF-22200-0e99297e3e", ["machinery-equipment-safety-standard", "第79條第2款：堆高機頂蓬上框各開口之寬度或長度不得超過16公分"]],
    ["OFF-22200-e543e2781c", ["machinery-equipment-safety-standard", "第5條第2款第1目：安全模上死點之上模與下模間隙在8毫米以下"]],
    ["OFF-22200-74cde2be15", ["construction-safety-standards", "第20條第1款：護欄高度應在90公分以上"]],
    ["OFF-22200-23e6dfc3e0", ["construction-safety-standards", "第48條第2款：工作臺舖滿密接板料，板料間縫隙不得大於3公分"]],
    ["OFF-22200-ba02fc383d", ["osha-facilities-rules", "第231條第3款：梯式施工架以一梯連接另一梯時至少疊接1.5公尺並紮結牢固"]],
    ["OFF-22200-ea8238e346", ["osha-facilities-rules", "第237條：自高度3公尺以上場所投下物體有危害之虞時，設適當滑槽、承受設備並指派監視人員"]],
    ["OFF-22200-4e6f2d90bd", ["osha-facilities-rules", "第175條：化學設備靜電防災採接地、除電劑、加濕、無引火源除電裝置或其他除靜電裝置"]],
    ["OFF-22200-a170348a76", ["osha-facilities-rules", "第184條第3款：氧化性物質不得接觸促進分解之物質，亦不得加熱、摩擦或撞擊"]],
    ["OFF-22200-b52be1c6de", ["lifting-equipment-safety-rules", "第100條、第102條、第103條：吊籠工作臺禁放腳墊梯子；安全帽與全身背負式安全帶；下方危險區管制及警告"]],
    ["OFF-22200-c18ea6426c", ["construction-safety-standards", "第59條第1款、第3款、第4款、第6款：鋼材構架、移動架固定與禁載人移動、金屬配件連接及架空線路防護"]],
    ["OFF-22200-9998db6c50", ["construction-safety-standards", "第157條第1款、第2款、第6款、第7款：不同高度作業、由上而下拆除、飛落物優先拆除及灑水抑塵"]],
  ]);
  for (const [questionId, [sourceId, locator]] of exactLocators) {
    assert.equal(wi03RecordsById.get(questionId).sourceRefs.find((ref) => ref.sourceId === sourceId)?.locator, locator, questionId);
  }

  assert.match(`${wi03RecordsById.get("OFF-22200-f661f60c90").optionReasons.B} ${wi03RecordsById.get("OFF-22200-f661f60c90").examTip}`, /散火點.*題庫原文|題庫原文.*散火點/);
  assert.match(`${wi03RecordsById.get("OFF-22200-e99fbbc9d2").correctReason} ${wi03RecordsById.get("OFF-22200-f661f60c90").correctReason}`, /不需.*火源.*最低溫度|最低溫度.*不需.*火源/);
  assert.match(`${wi03RecordsById.get("OFF-22200-4e614ada56").optionReasons.D} ${wi03RecordsById.get("OFF-22200-666811857c").correctReason}`, /泡沫.*窒息|水.*冷卻/);
  assert.doesNotMatch(wi03RecordsById.get("OFF-22200-1b2bc90b7d").sourceRefs.map((ref) => ref.locator).join(" "), /第74條至第84條/);
});

test("wi03 batch 2 pins live conveyor metadata and does not fabricate an agriculture scope", () => {
  const source = academicSourceRegistry["osha-conveyor-hazard-bulletin"];
  assert.equal(source.title, "職安署辦理「砂石場與預拌混凝土場作業安全觀摩」，提升防災知能避免災害發生");
  assert.equal(source.version, "2024-07-11（發布及最後異動；2026-08-20查核）");
  assert.equal(source.url, "https://www.osha.gov.tw/48110/48417/48423/173131/");
  const q59 = wi03RecordsById.get("OFF-22200-cc41509679");
  const text = [source.title, q59.correctReason, ...Object.values(q59.optionReasons), q59.keyPoint, q59.examTip, ...q59.sourceRefs.map((ref) => ref.locator)].join(" ");
  assert.doesNotMatch(text, /農糧/);
  assert.match(text, /砂石.*預拌混凝土|預拌混凝土.*砂石/);
  assert.match(text, /被夾.*被捲|被捲.*被夾/);
  assert.match(text, /感電/);
});

test("wi03 batch 2 keeps CNC occurrence, generic lathe ranking, and passageway scope distinct", () => {
  const q62 = wi03RecordsById.get("OFF-22200-6973abc7e6");
  assert.equal(q62.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q62.correctReason} ${q62.conflictNote}`, /數值控制|CNC/);
  assert.match(`${q62.correctReason} ${q62.conflictNote}`, /主要.*排序|比較.*排序|四選項.*排序/);

  const q70 = wi03RecordsById.get("OFF-22200-a811ecce6d");
  assert.equal(q70.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q70.correctReason} ${q70.keyPoint} ${q70.conflictNote}`, /通道.*機械防護跨橋|機械防護跨橋.*通道/);
  assert.doesNotMatch(`${q70.correctReason} ${q70.keyPoint}`, /跨越設備/);
  assert.match(q70.conflictNote, /有墜落之虞之場所/);
});

test("wi03 batch 2 uses the official disaster classification for grinding-wheel rupture", () => {
  const q63 = wi03RecordsById.get("OFF-22200-cd31e088b6");
  assert.equal(q63.gradingStatus, undefined);
  assert.equal(q63.conflictAdjudication, undefined);
  assert.match(q63.correctReason, /研磨.*砂輪.*物體飛落/);
  assert.match(q63.optionReasons.A, /容器.*裝置.*物理.*壓力|物理.*壓力.*容器.*裝置/);
  assert.equal(
    q63.sourceRefs.find((ref) => ref.sourceId === "osha-occupational-accident-type-classification")?.locator,
    "代碼4『物體飛落』、代碼15『物體破裂』：研磨機砂輪破裂等機械破裂歸物體飛落；物體破裂限容器、裝置因物理壓力破裂",
  );
});

test("wi03 batch 2 excludes Q78 when Article 230 does not establish tread area", () => {
  const q78 = wi03RecordsById.get("OFF-22200-795124e583");
  assert.equal(q78.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q78.optionReasons.B} ${q78.conflictNote}`, /適當面積/);
  assert.match(`${q78.optionReasons.B} ${q78.conflictNote}`, /安全之防滑梯面/);
  assert.match(q78.conflictNote, /2026-08-20/);
});

test("wi03 batch 2 grades the historical type-inspection item and excludes independent defects", () => {
  const expected = new Map([
    ["OFF-22200-594e391dd9", "gradable"],
    ["OFF-22200-cec7f6650b", "excluded-no-valid-option"],
    ["OFF-22200-0343fd24b6", "excluded-no-valid-option"],
    ["OFF-22200-7c19add068", "excluded-no-valid-option"],
    ["OFF-22200-1793a47976", "excluded-no-valid-option"],
    ["OFF-22200-cc41509679", "excluded-no-valid-option"],
    ["OFF-22200-6973abc7e6", "excluded-no-valid-option"],
    ["OFF-22200-85f1fd6538", "excluded-no-valid-option"],
    ["OFF-22200-444a88e6ec", "excluded-no-valid-option"],
    ["OFF-22200-a811ecce6d", "excluded-no-valid-option"],
    ["OFF-22200-795124e583", "excluded-no-valid-option"],
    ["OFF-22200-359e745d3d", "excluded-no-valid-option"],
    ["OFF-22200-ef8d6bc6ca", "excluded-no-valid-option"],
    ["OFF-22200-8a01e43ddb", "excluded-no-valid-option"],
    ["OFF-22200-0d2ba96afc", "excluded-no-valid-option"],
    ["OFF-22200-876afa5b3c", "excluded-no-valid-option"],
    ["OFF-22200-5018975c08", "excluded-no-valid-option"],
  ]);
  for (const [questionId, status] of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, status, questionId);
    assert.match(record.conflictNote, /\b20\d{2}-\d{2}-\d{2}\b/, questionId);
  }
});

test("wi03 Q51 option analysis proves historical B before stating the current-law update", () => {
  const q51 = wi03RecordsById.get("OFF-22200-594e391dd9");
  assert.match(q51.optionReasons.A, /2006-01-27.*明列.*動力衝剪機械/);
  assert.match(q51.optionReasons.B, /2006.*未列.*木材加工用鑽孔機.*唯一/);
  assert.match(q51.optionReasons.C, /2006.*明列.*動力堆高機/);
  assert.match(q51.optionReasons.D, /2006.*明列.*研磨機/);
  assert.match(`${q51.correctReason} ${q51.keyPoint} ${q51.examTip}`, /歷史|原題/);
  assert.match(`${q51.correctReason} ${q51.keyPoint} ${q51.examTip}`, /現行/);
});

test("wi03 batch 2 status totals include one historically gradable conflict", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(50, 100), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "reviewed-conflict": 17, "screened-no-keyword-hit": 33 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(50, 100), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 34, "excluded-no-valid-option": 16 },
  );
});

test("wi03 batch 3 completes questions 101 through 150 in exact official source order", () => {
  const batch = wi03.slice(100, 150);
  assert.equal(wi03Records.slice(0, 150).length, 150);
  assert.equal(wi03Batch3Records.length, 50);
  assert.deepEqual(wi03Batch3Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch3Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 3 explanations have independent option analysis and primary provenance", () => {
  const ownersByText = new Map();
  for (const record of [...wi03Batch1Records, ...wi03Batch2Records]) {
    for (const value of [record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip]) ownersByText.set(value.trim().replace(/\s+/g, " "), record.questionId);
  }
  for (const record of wi03Batch3Records) {
    const question = wi03.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary source`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator`);
    }
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates prior text`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("wi03 batch 3 pins current dimensions, formulas, equipment scope, and effective dates", () => {
  const exactLocators = new Map([
    ["OFF-22200-cf90637fec", ["construction-safety-standards", "第18條第1項、第2項：雇主指派專人督導；易踏穿屋頂另由屋頂作業主管現場指揮；第1項第3款要求30公分以上踏板及下方格柵或安全網"]],
    ["OFF-22200-d2ef46b2ac", ["construction-safety-standards", "第20條第1款、第2款第3目、第5款：護欄高90公分以上、腳趾板高10公分以上、任何方向承受75公斤荷重無顯著變形"]],
    ["OFF-22200-d046d08a94", ["construction-safety-standards", "第22條第1款、第4款至第6款、第8款：符合CNS 14252、留足淨空、落物立即清除、承接或損壞後測試更換及每週檢查"]],
    ["OFF-22200-2c86679b44", ["construction-safety-standards", "第71條：露天開挖垂直最大深度達1.5公尺以上且使勞工進入開挖面作業時設擋土支撐；經專任工程人員或相關執業技師簽認之特殊地質或替代方法除外"]],
    ["OFF-22200-b6541db012", ["hazardous-machinery-inspection-rules-current", "第4條第2款第3目：最高使用壓力（kg/cm²）數值×內容積（m³）數值＞0.2"]],
    ["OFF-22200-61768888a9", ["hazardous-machinery-inspection-rules-current", "第12條：固定式起重機設置完成或變更設置位置，均申請竣工檢查"]],
    ["OFF-22200-bb1a930ed4", ["hazardous-machinery-inspection-rules-current", "第12條：固定式起重機設置完成或變更設置位置，均申請竣工檢查"]],
    ["OFF-22200-243fece8ce", ["hazardous-machinery-inspection-rules-current", "第16條第2項：竣工檢查合格證有效期限最長為2年"]],
  ]);
  for (const [questionId, [sourceId, locator]] of exactLocators) assert.equal(wi03RecordsById.get(questionId).sourceRefs.find((ref) => ref.sourceId === sourceId)?.locator, locator, questionId);
  const q115 = wi03RecordsById.get("OFF-22200-25246e3d00");
  assert.equal(
    q115.sourceRefs.find((ref) => ref.sourceId === "us-epa-air-monitoring-hazardous-materials")?.locator,
    "Combustible Gas Indicators, Comparison of LEL Readings with Actual Concentrations：hexane LEL 1.1 vol%；100%LEL=1.1 vol%、50%LEL=0.55 vol%、10%LEL=0.11 vol%",
  );
  assert.equal(
    q115.sourceRefs.find((ref) => ref.sourceId === "us-niosh-pocket-guide-introduction")?.locator,
    "Physical properties：LEL是空氣中可燃下限，以室溫體積百分比（% by volume）表示",
  );
  assert.match(q115.correctReason, /5 vol%.*(?:1\s*\+\s*4).*1 vol%.*1 vol%.*5 vol%.*20%LEL/);
  assert.match(q115.keyPoint, /5 vol%.*1 vol%.*5 vol%.*20%LEL.*無因次|無因次.*20%LEL/);
  assert.match(wi03RecordsById.get("OFF-22200-50ce29ca20").conflictNote, /7公尺.*330平方公尺|330平方公尺.*7公尺/);
  assert.match(wi03RecordsById.get("OFF-22200-7dc51ebb1a").conflictNote, /或/);
  assert.match(`${wi03RecordsById.get("OFF-22200-e63ad562c2").correctReason} ${wi03RecordsById.get("OFF-22200-e63ad562c2").conflictNote}`, /50平方公尺以上未滿500平方公尺/);
  assert.match(wi03RecordsById.get("OFF-22200-773038cd72").conflictNote, /2026-08-20/);
  assert.match(`${wi03RecordsById.get("OFF-22200-243fece8ce").correctReason} ${wi03RecordsById.get("OFF-22200-243fece8ce").examTip}`, /最長.*2年|2年.*最長/);
});

test("wi03 batch 3 explicitly excludes deleted and non-unique current-law items", () => {
  for (const questionId of ["OFF-22200-c8d447f34a", "OFF-22200-5fbc46db90"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-no-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-source-deleted", questionId);
  }
  for (const questionId of ["OFF-22200-b216ce0943", "OFF-22200-2487b07492", "OFF-22200-de3ccc30b8", "OFF-22200-cf90637fec", "OFF-22200-50ce29ca20", "OFF-22200-2c86679b44", "OFF-22200-6a63f18b63", "OFF-22200-d6dfcd7ef5", "OFF-22200-545ff49bac", "OFF-22200-d0bec0c4f2", "OFF-22200-7dc51ebb1a", "OFF-22200-e63ad562c2"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.match(record.conflictNote, /2026-08-20/, questionId);
  }
  const q149 = wi03RecordsById.get("OFF-22200-773038cd72");
  assert.equal(q149.conflictAdjudication, "reviewed-no-conflict");
  assert.equal(q149.gradingStatus, "gradable");
});

test("wi03 batch 3 status totals record twelve authority exclusions and two deletions", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(100, 150), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "screened-no-keyword-hit": 35, "reviewed-conflict": 12, "reviewed-no-conflict": 3 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(100, 150), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 36, "excluded-no-valid-option": 12, "excluded-source-deleted": 2 });
});

test("wi03 batch 4 completes questions 151 through 200 in exact official source order", () => {
  const batch = wi03.slice(150, 200);
  assert.equal(wi03Records.slice(0, 200).length, 200);
  assert.equal(wi03Batch4Records.length, 50);
  assert.deepEqual(wi03Batch4Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch4Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 4 explanations have independent option analysis and primary provenance", () => {
  const ownersByText = new Map();
  for (const record of [...wi03Batch1Records, ...wi03Batch2Records, ...wi03Batch3Records]) {
    for (const value of [record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip]) ownersByText.set(value.trim().replace(/\s+/g, " "), record.questionId);
  }
  for (const record of wi03Batch4Records) {
    const question = wi03.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary source`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator`);
    }
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates prior text`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("wi03 batch 4 pins current inspection and materials-handling provisions", () => {
  const exactLocators = new Map([
    ["OFF-22200-66a855745a", ["boiler-pressure-vessel-safety-rules", "第17條第2項：過熱器用安全閥調整為較鍋爐本體安全閥先行吹洩"]],
    ["OFF-22200-c340a7b0aa", ["hazardous-machinery-inspection-rules-current", "第21條、第31條、第41條、第51條、第61條、第70條：固定式起重機、移動式起重機、人字臂起重桿、營建用升降機、營建用提升機及吊籠停用超過檢查合格證有效期1年以上欲復用，雇主向檢查機構申請重新檢查；第7條定義檢查機構"]],
    ["OFF-22200-4b7a367ff2", ["hazardous-machinery-inspection-rules-current", "第23條：國外進口之移動式起重機，使用前由雇主申請使用檢查；合格後始得使用"]],
    ["OFF-22200-b76f7e2280", ["hazardous-machinery-inspection-rules-current", "第89條第1款、第114條第1項第1款：從外國進口之鍋爐及第一種壓力容器，由所有人或雇主申請重新檢查"]],
    ["OFF-22200-80bac17f13", ["hazardous-machinery-inspection-rules-current", "第138條第1款：從外國進口之高壓氣體特定設備，由所有人或雇主向檢查機構申請重新檢查"]],
    ["OFF-22200-2aa1306a27", ["hazardous-machinery-inspection-rules-current", "第150條：國內製造之高壓氣體容器，製造人於製造完成時申請構造檢查"]],
    ["OFF-22200-67e0d55235", ["osha-facilities-rules", "第150條、第151條：上坡或水平間距6公尺、下坡20公尺、下坡速率每小時15公里以下；坡度千分之十以上設有效煞車"]],
    ["OFF-22200-7379407d05", ["osha-facilities-rules", "第161條第1款：高低差1.5公尺以上設安全上下設備；第2款第1目：高低差2.5公尺以上除前款規定外，指定專人決定作業方法及順序並指揮作業"]],
    ["OFF-22200-3b532110ea", ["osha-facilities-rules", "第162條：袋裝容器積垛高度2公尺以上，積垛間下端距離10公分以上"]],
    ["OFF-22200-dfedf8253c", ["osha-facilities-rules", "第167條：載貨台單一物料重量超越100公斤以上，指定專人決定方法及順序並指揮；保留原文重複門檻措辭"]],
  ]);
  for (const [questionId, [sourceId, locator]] of exactLocators) assert.equal(wi03RecordsById.get(questionId).sourceRefs.find((ref) => ref.sourceId === sourceId)?.locator, locator, questionId);
  assert.equal(academicSourceRegistry["hazardous-machinery-inspection-rules-current"].version, "2025-12-23（第3條、第19條、第29條自2026-12-23施行；其餘修正條文自發布日施行）");
  const slingRecord = wi03RecordsById.get("OFF-22200-ec4b0b1b17");
  const slingText = `${slingRecord.correctReason} ${slingRecord.keyPoint} ${slingRecord.examTip} ${slingRecord.sourceRefs.find((ref) => ref.sourceId === "us-osha-safe-sling-use-wire-rope")?.locator}`;
  assert.doesNotMatch(slingText, /T\s*=|W／|cosθ|餘弦/);
  assert.match(slingText, /兩腿夾角α.*水平夾角β.*β=90°−α／2/);
  assert.match(slingText, /鉛直夾角θ=α／2/);
  assert.match(`${wi03RecordsById.get("OFF-22200-58179e741f").correctReason} ${wi03RecordsById.get("OFF-22200-d805a189ff").correctReason}`, /40°C|攝氏40度/);
});

test("wi03 batch 4 resolves pending reviews and preserves deleted source items", () => {
  for (const questionId of ["OFF-22200-572e004142", "OFF-22200-21d8cdd4d6", "OFF-22200-cb20a32f7c"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-no-conflict", questionId);
    assert.equal(record.gradingStatus, "gradable", questionId);
    assert.match(record.conflictNote, /2026-08-20/, questionId);
  }
  for (const questionId of ["OFF-22200-5e8d669513", "OFF-22200-eaa85fa274"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-no-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-source-deleted", questionId);
  }
});

test("wi03 batch 4 excludes unsupported boiler, formula, toxicology, and domestic-history claims", () => {
  for (const questionId of [
    "OFF-22200-58d6f4cde6",
    "OFF-22200-5535e59e3a",
    "OFF-22200-e68fdd36b9",
    "OFF-22200-38218e2d3f",
    "OFF-22200-ffb66804bc",
    "OFF-22200-1e4d9c6770",
    "OFF-22200-c030b2dabb",
    "OFF-22200-7e0ec2be76",
    "OFF-22200-064376c506",
    "OFF-22200-1cc4d79cc5",
    "OFF-22200-7ebdb4b922",
    "OFF-22200-5903bc8b7a",
  ]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.match(record.conflictNote, /2026-08-20/, questionId);
  }
  assert.match(`${wi03RecordsById.get("OFF-22200-1e4d9c6770").correctReason} ${wi03RecordsById.get("OFF-22200-1e4d9c6770").conflictNote}`, /嚴重度.*可能性|可能性.*嚴重度/);
  assert.match(`${wi03RecordsById.get("OFF-22200-064376c506").optionReasons.A} ${wi03RecordsById.get("OFF-22200-064376c506").optionReasons.D}`, /肺.*肝.*腎|肝.*腎.*肺/);
  assert.match(wi03RecordsById.get("OFF-22200-7ebdb4b922").conflictNote, /國內.*工廠|工廠.*國內/);
});

test("wi03 batch 4 pins direct toxicology authorities and exposure outcomes", () => {
  const expectedSources = new Map([
    ["OFF-22200-7f7e131443", "us-niosh-npg-vinyl-chloride"],
    ["OFF-22200-0e194109c2", "us-niosh-npg-polychlorinated-biphenyl"],
    ["OFF-22200-c33fa2cf54", "us-niosh-isocyanates"],
    ["OFF-22200-5903bc8b7a", "us-niosh-npg-toluene-diisocyanate"],
    ["OFF-22200-313a0889db", "us-osha-crystalline-silica-health-effects"],
    ["OFF-22200-547c3b374b", "us-niosh-silica-health-effects"],
    ["OFF-22200-e78e7ee2c0", "atsdr-cadmium-chronic-effects"],
    ["OFF-22200-908a537f38", "us-niosh-manganese-welding-health-effects"],
  ]);
  for (const [questionId, sourceId] of expectedSources) assert.ok(wi03RecordsById.get(questionId).sourceRefs.some((ref) => ref.sourceId === sourceId), `${questionId} missing ${sourceId}`);
  assert.match(wi03RecordsById.get("OFF-22200-e78e7ee2c0").correctReason, /鎘.*痛痛病|痛痛病.*鎘/);
  assert.match(wi03RecordsById.get("OFF-22200-908a537f38").correctReason, /中樞神經/);
  const q193 = wi03RecordsById.get("OFF-22200-c33fa2cf54");
  assert.match(q193.sourceRefs.find((ref) => ref.sourceId === "us-niosh-isocyanates")?.locator, /TDI.*呼吸道刺激.*致敏.*再暴露.*嚴重氣喘/);
  const q194 = wi03RecordsById.get("OFF-22200-5903bc8b7a");
  assert.match(q194.conflictNote, /2026-08-20/);
  assert.match(q194.optionReasons.B, /致敏.*氣喘|氣喘.*致敏/);
  assert.match(q194.optionReasons.D, /Ca.*potential occupational carcinogen|potential occupational carcinogen.*Ca/);
  assert.match(q194.sourceRefs.find((ref) => ref.sourceId === "us-niosh-npg-toluene-diisocyanate")?.locator, /Ca.*potential occupational carcinogen|potential occupational carcinogen.*Ca/);
  const q195 = wi03RecordsById.get("OFF-22200-4962d9f18b");
  assert.match(q195.sourceRefs.find((ref) => ref.sourceId === "us-epa-indoor-air-quality-reference-manual")?.locator, /Extremely water-soluble gases.*upper airway/);
});

test("wi03 batch 4 status totals record twelve authority exclusions and two deletions", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(150, 200), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "screened-no-keyword-hit": 33, "reviewed-conflict": 12, "reviewed-no-conflict": 5 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(150, 200), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 36, "excluded-no-valid-option": 12, "excluded-source-deleted": 2 });
});

test("wi03 batch 5 completes questions 201 through 250 in exact official source order", () => {
  const batch = wi03.slice(200, 250);
  assert.ok(wi03Records.length >= 250);
  assert.equal(wi03Batch5Records.length, 50);
  assert.deepEqual(wi03Batch5Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch5Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 5 explanations have independent option analysis and primary provenance", () => {
  const ownersByText = new Map();
  for (const record of [...wi03Batch1Records, ...wi03Batch2Records, ...wi03Batch3Records, ...wi03Batch4Records]) {
    for (const value of [record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip]) ownersByText.set(value.trim().replace(/\s+/g, " "), record.questionId);
  }
  for (const record of wi03Batch5Records) {
    const question = wi03.find((item) => item.id === record.questionId);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), question.options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(question.sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing primary source`);
    for (const ref of record.sourceRefs) {
      assert.ok(academicSourceRegistry[ref.sourceId], `${record.questionId} unknown source ${ref.sourceId}`);
      assert.ok(ref.locator.trim().length >= 3, `${record.questionId} empty locator`);
    }
    for (const [field, value] of [["correctReason", record.correctReason], ...Object.entries(record.optionReasons), ["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const normalized = value.trim().replace(/\s+/g, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates prior text`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("wi03 batch 5 pins current facilities, fall-protection, noise, and electrical PPE rules", () => {
  const exactLocators = new Map([
    ["OFF-22200-23090e5b14", ["osha-facilities-rules", "第318條第2項第1款：刺激物、腐蝕性物質或毒性物質污染工作場所，每15人設1個冷熱水沖淋設備"]],
    ["OFF-22200-caa3761165", ["osha-facilities-rules", "第322條第2款：餐廳面積以同時進餐人數每人1平方公尺以上為原則"]],
    ["OFF-22200-9b848dece3", ["osha-facilities-rules", "第322條第5款：通風窗面積不得少於總面積12%"]],
    ["OFF-22200-0a326ea62f", ["us-osha-electrical-protective-equipment", "29 CFR 1910.137(a)、(c)：rubber insulating gloves之設計、電壓級別、檢查及使用要求"]],
    ["OFF-22200-085959a498", ["osha-facilities-rules", "第281條第2項：指定高處作業應使勞工使用全身背負式安全帶，以防止墜落危害"]],
    ["OFF-22200-33a05380a6", ["lifting-equipment-safety-rules", "第102條：吊籠工作台作業勞工佩戴安全帽及符合國家標準之全身背負式安全帶"]],
    ["OFF-22200-917d51edd0", ["us-osha-noise-technical-manual", "Section III, Chapter 5, Appendix F：估計衰減=(NRR−7)×50%；(17−7)×0.5=5 dB"]],
  ]);
  for (const [questionId, [sourceId, locator]] of exactLocators) assert.equal(wi03RecordsById.get(questionId).sourceRefs.find((ref) => ref.sourceId === sourceId)?.locator, locator, questionId);
  const q218 = wi03RecordsById.get("OFF-22200-dfd4cf1807");
  assert.equal(q218.gradingStatus, "gradable");
  assert.equal(q218.historicalGrading.basisDate, "2023-05-23");
  assert.equal(q218.historicalGrading.currentLawDate, "2023-07-01");
  assert.equal(q218.historicalGrading.basisSourceRef.sourceId, "bsmi-work-safety-belt-through-2023-06-30");
  assert.equal(q218.historicalGrading.currentLawSourceRef.sourceId, "bsmi-work-safety-belt-from-2023-07-01");
  assert.match(q218.historicalGrading.currentLawSourceRef.locator, /第3段.*2023-07-01/);
  assert.match(`${q218.correctReason} ${q218.conflictNote}`, /腰帶.*腰部|腰部.*腰帶/);
  assert.equal(
    academicSourceRegistry["bsmi-work-safety-belt-through-2023-06-30"].version,
    "2023-05-23發布說明（舊檢驗規定適用至2023-06-30）",
  );
  assert.deepEqual(
    academicSourceRegistry["bsmi-work-safety-belt-through-2023-06-30"].evidenceDates,
    ["2023-05-23"],
  );
  assert.equal(
    academicSourceRegistry["bsmi-work-safety-belt-from-2023-07-01"].version,
    "2023-05-23發布；新修正檢驗規定2023-07-01實施",
  );
  assert.deepEqual(
    academicSourceRegistry["bsmi-work-safety-belt-from-2023-07-01"].evidenceDates,
    ["2023-07-01"],
  );
});

test("wi03 batch 5 excludes unsupported factor 20 and pins Taiwan current technical guidance", () => {
  const q221 = wi03RecordsById.get("OFF-22200-928b914995");
  assert.equal(q221.conflictAdjudication, "reviewed-conflict");
  assert.equal(q221.gradingStatus, "excluded-no-valid-option");
  assert.equal(q221.historicalGrading, undefined);
  assert.match(`${q221.correctReason} ${q221.conflictNote}`, /A15.*grade-B.*20.*(?:無法|未找到|缺乏).*獨立|獨立.*A15.*20/);
  assert.match(
    q221.sourceRefs.find((ref) => ref.sourceId === "taiwan-osha-respiratory-protection-manual-2020")?.locator,
    /PDF第6頁.*MUC.*PDF第45頁.*APF 10/,
  );
  assert.match(q221.sourceRefs.find((ref) => ref.sourceId === "us-osha-respiratory-standard")?.locator, /僅作比較/);
  const q226 = wi03RecordsById.get("OFF-22200-3141d478fb");
  assert.match(q226.sourceRefs.find((ref) => ref.sourceId === "us-osha-respiratory-standard")?.locator, /19\.5%.*IDLH.*SCBA.*SAR/);
  const q229 = wi03RecordsById.get("OFF-22200-af4c62c1fd");
  assert.match(`${q229.correctReason} ${q229.keyPoint}`, /3%.*30,?000 ppm.*IDLH 10 ppm|30,?000 ppm.*3%.*10 ppm/);
});

test("wi03 batch 5 preserves distinct eye, head, CPR, shock, and burn conditions", () => {
  const q230 = wi03RecordsById.get("OFF-22200-42dd283bfa");
  assert.match(q230.sourceRefs.find((ref) => ref.sourceId === "us-osha-eye-face-standard")?.locator, /injurious light radiation/);
  const q233 = wi03RecordsById.get("OFF-22200-4a384279d8");
  assert.match(q233.sourceRefs.find((ref) => ref.sourceId === "us-osha-eye-face-standard")?.locator, /side protection.*flying objects|flying objects.*side protection/);
  for (const questionId of ["OFF-22200-1d84ce51da", "OFF-22200-35fb2a6847", "OFF-22200-27e9758e6f", "OFF-22200-86562ab6cc", "OFF-22200-9d7d368d34", "OFF-22200-84c3a29139", "OFF-22200-613bdea9b7", "OFF-22200-9cac3e3adc"]) {
    assert.ok(wi03RecordsById.get(questionId).sourceRefs.some((ref) => ref.sourceId === "mohw-cpr-guideline-2021"), questionId);
  }
  assert.match(`${wi03RecordsById.get("OFF-22200-1d84ce51da").correctReason} ${wi03RecordsById.get("OFF-22200-35fb2a6847").correctReason}`, /100.*120.*30:2|30:2.*100.*120/);
  assert.match(wi03RecordsById.get("OFF-22200-27e9758e6f").correctReason, /成人.*5至6公分.*兒童.*5公分.*嬰兒.*4公分/);
  const q244 = wi03RecordsById.get("OFF-22200-613bdea9b7");
  assert.equal(q244.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q244.correctReason} ${q244.conflictNote}`, /只有一個人.*沒有手機.*五個循環|沒有手機.*只有一個人.*五個循環/);
  const q248 = wi03RecordsById.get("OFF-22200-6ab3826a18");
  assert.equal(q248.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q248.correctReason} ${q248.conflictNote}`, /不得抬高頭部|不要抬高頭部/);
  assert.match(`${q248.correctReason} ${q248.conflictNote}`, /30公分.*30度|30度.*30公分/);
  assert.match(wi03RecordsById.get("OFF-22200-13d7c9bc60").correctReason, /大量.*清水.*沖洗/);
  assert.match(wi03RecordsById.get("OFF-22200-dcffb2bd38").correctReason, /沖脫泡蓋送/);
});

test("wi03 batch 5 review fixes primary causation, toxicology, helmet, first-aid, CPR, and shock provenance", () => {
  const q203 = wi03RecordsById.get("OFF-22200-6aeb3c78ff");
  assert.match(q203.sourceRefs.find((ref) => ref.sourceId === "taiwan-osha-occupational-disease-recognition-guidance")?.locator, /作業經歷.*職業暴露史.*健康檢查.*生活史.*家族病史/);

  const q204 = wi03RecordsById.get("OFF-22200-2860e02b5a");
  assert.equal(q204.gradingStatus, "excluded-no-valid-option");
  assert.match(q204.sourceRefs.find((ref) => ref.sourceId === "us-niosh-npg-carbon-dioxide")?.locator, /headache.*dizziness.*coma.*convulsions/);

  const q236 = wi03RecordsById.get("OFF-22200-573f1d80b6");
  assert.match(q236.sourceRefs.find((ref) => ref.sourceId === "bsmi-protective-helmet-standards")?.locator, /CNS 1336.*CNS 2396.*不同/);

  const q237 = wi03RecordsById.get("OFF-22200-141a88f228");
  assert.match(q237.sourceRefs.find((ref) => ref.sourceId === "lancashire-first-aid-course")?.locator, /preserve life.*prevent.*worsening.*promote recovery/);
  assert.match(q237.conflictNote, /短期treatment.*不能.*唯一非目的/);

  const q239 = wi03RecordsById.get("OFF-22200-35fb2a6847");
  assert.equal(q239.gradingStatus, "excluded-no-valid-option");
  assert.match(q239.correctReason, /30:2.*15:2.*未限定.*B、D/);

  const q248 = wi03RecordsById.get("OFF-22200-6ab3826a18");
  assert.match(q248.sourceRefs.find((ref) => ref.sourceId === "nfa-fire-monthly-2012-first-aid")?.locator, /第83頁.*平躺.*頭偏一側.*雙腳抬高/);
});

test("wi03 batch 5 excludes every unsupported or non-unique official key", () => {
  const expected = new Map([
    ["OFF-22200-f8b9e307fe", "excluded-no-valid-option"],
    ["OFF-22200-2860e02b5a", "excluded-no-valid-option"],
    ["OFF-22200-928b914995", "excluded-no-valid-option"],
    ["OFF-22200-6330c94435", "excluded-no-valid-option"],
    ["OFF-22200-493437f923", "excluded-no-valid-option"],
    ["OFF-22200-38adfec833", "excluded-no-valid-option"],
    ["OFF-22200-4134129e16", "excluded-no-valid-option"],
    ["OFF-22200-141a88f228", "excluded-no-valid-option"],
    ["OFF-22200-35fb2a6847", "excluded-no-valid-option"],
    ["OFF-22200-84c3a29139", "excluded-no-valid-option"],
    ["OFF-22200-613bdea9b7", "excluded-no-valid-option"],
    ["OFF-22200-7ce7f1bb67", "excluded-no-valid-option"],
    ["OFF-22200-9953b92357", "excluded-no-valid-option"],
    ["OFF-22200-6ab3826a18", "excluded-no-valid-option"],
  ]);
  for (const [questionId, gradingStatus] of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, gradingStatus, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
});

test("wi03 batch 5 status totals record fourteen independent exclusions and one historical grade", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(200, 250), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "screened-no-keyword-hit": 35, "reviewed-conflict": 15 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(200, 250), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 36, "excluded-no-valid-option": 14 });
});

test("wi03 batch 6 completes questions 251 through 300 in exact official source order", () => {
  const batch = wi03.slice(250, 300);
  assert.ok(wi03Records.length >= 300);
  assert.equal(wi03Batch6Records.length, 50);
  assert.deepEqual(wi03Batch6Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch6Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), batch[index].options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(batch[index].sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing independent primary source`);
  }
});

test("wi03 batch 7 completes questions 301 through 350 in exact official source order", () => {
  const batch = wi03.slice(300, 350);
  assert.ok(wi03Records.length >= 350);
  assert.equal(wi03Batch7Records.length, 50);
  assert.deepEqual(wi03Batch7Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch7Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), batch[index].options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(batch[index].sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing independent primary source`);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 8 completes questions 351 through 400 in exact official source order", () => {
  const batch = wi03.slice(350, 400);
  assert.ok(wi03Records.length >= 400);
  assert.equal(wi03Batch8Records.length, 50);
  assert.deepEqual(wi03Batch8Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch8Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), batch[index].options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.correctReason.trim().length >= 18, `${record.questionId} correctReason too short`);
    assert.ok(record.keyPoint.trim().length >= 12, `${record.questionId} keyPoint too short`);
    assert.ok(record.examTip.trim().length >= 12, `${record.questionId} examTip too short`);
    assert.ok(record.sourceRefs.length >= 2, `${record.questionId} needs primary and bank locators`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(batch[index].sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing independent primary source`);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 8 excludes unsupported exact constants and non-unique legacy keys", () => {
  const expected = [
    "OFF-22200-458c10c5f7", "OFF-22200-f349e207e7", "OFF-22200-46a3a7fffc",
    "OFF-22200-9b6c30504a", "OFF-22200-ada3e40b13", "OFF-22200-3dc79a3f13",
    "OFF-22200-bfdc7ef1e4", "OFF-22200-618f832f98", "OFF-22200-534fec13ad",
    "OFF-22200-ed5fa14c69", "OFF-22200-8430bf0fa6", "OFF-22200-698eab6b14",
    "OFF-22200-e840eb80c5", "OFF-22200-3f4e0a139d", "OFF-22200-d03b2837d4",
    "OFF-22200-def3c675f5", "OFF-22200-19bab06ba1", "OFF-22200-591ef3032a",
    "OFF-22200-d53af7a732", "OFF-22200-6c30c7cb41", "OFF-22200-40107aeff8",
  ];
  for (const questionId of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(record.historicalGrading, undefined, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
});

test("wi03 batch 8 preserves exact formulas, units, actors, and official locators", () => {
  const byId = (id) => wi03RecordsById.get(id);
  assert.match(byId("OFF-22200-7b32ec743f").correctReason, /2小時.*25%.*100%.*90\s*dB/u);
  assert.match(byId("OFF-22200-e6c67186c1").correctReason, /1\s*mg\/m³.*1\s*ppm.*24\.45/u);
  assert.match(byId("OFF-22200-9c98ead1db").correctReason, /f\/c\.c\.|fiber.*cm³/iu);
  assert.match(byId("OFF-22200-cd9571366e").correctReason, /-30.*18.*-12.*mmH₂O/u);
  assert.match(byId("OFF-22200-580141924a").correctReason, /3².*9/u);
  assert.match(byId("OFF-22200-28bf294298").correctReason, /衣領.*呼吸帶/u);
  assert.match(byId("OFF-22200-35b17f3c61").sourceRefs.find((ref) => ref.sourceId === "organic-solvent-rules").locator, /第14條/u);
  assert.match(byId("OFF-22200-8140211517").sourceRefs.find((ref) => ref.sourceId === "us-osha-ventilation-technical-manual").locator, /Pitot|皮托/u);
  assert.ok(byId("OFF-22200-9b6c30504a").sourceRefs.some((ref) => ref.sourceId === "fluke-1ac-ii-voltage-tester"));
  assert.ok(byId("OFF-22200-ada3e40b13").sourceRefs.some((ref) => ref.sourceId === "taiwan-osha-automatic-electric-shock-prevention"));
  assert.ok(byId("OFF-22200-3dc79a3f13").sourceRefs.some((ref) => ref.sourceId === "fluke-115-digital-multimeter"));
  assert.equal(byId("OFF-22200-9b6c30504a").sourceRefs.some((ref) => ref.sourceId.startsWith("us-nasa-")), false);
  assert.equal(byId("OFF-22200-ada3e40b13").sourceRefs.some((ref) => ref.sourceId.startsWith("us-nasa-")), false);
  assert.equal(byId("OFF-22200-3dc79a3f13").sourceRefs.some((ref) => ref.sourceId.startsWith("us-nasa-")), false);
});

test("wi03 batch 8 status totals are twenty-nine gradable and twenty-one independently excluded", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(350, 400), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { "excluded-no-valid-option": 21, gradable: 29 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(350, 400), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "reviewed-conflict": 21, "screened-no-keyword-hit": 28, "reviewed-no-conflict": 1 });
});

test("wi03 batch 7 excludes unsupported or non-unique official keys without historical grading", () => {
  const expected = [
    "OFF-22200-ca52b3580b", "OFF-22200-21cd51dadf", "OFF-22200-7f96c8905a",
    "OFF-22200-65954d6b5b", "OFF-22200-b6090a0199", "OFF-22200-2f260e4b16",
    "OFF-22200-d083f91694", "OFF-22200-ae2e044726",
    "OFF-22200-c61338f996", "OFF-22200-674d3b8d5c", "OFF-22200-dcb6bddd33",
    "OFF-22200-91238cf100", "OFF-22200-caf3128131", "OFF-22200-f7553830bf",
    "OFF-22200-844564bc02", "OFF-22200-cc9f46cd7e", "OFF-22200-544a461f46",
    "OFF-22200-e1fc5166f9", "OFF-22200-f14bed246e", "OFF-22200-a66403d9f1",
  ];
  for (const questionId of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(record.historicalGrading, undefined, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
});

test("wi03 batch 7 preserves exact statutory units formulas and source locators", () => {
  const byId = (id) => wi03RecordsById.get(id);
  assert.match(byId("OFF-22200-92afbe2501").correctReason, /1\.4.*°C/u);
  assert.match(byId("OFF-22200-6a40bb789e").correctReason, /27.*°C/u);
  assert.match(byId("OFF-22200-574734bdef").correctReason, /37.*°C/u);
  assert.match(byId("OFF-22200-9a4b8b29f6").correctReason, /10.*m³/u);
  assert.match(byId("OFF-22200-0c23e5ca14").correctReason, /0\.6.*m³\/min/u);
  assert.match(byId("OFF-22200-f070917ec3").correctReason, /不超過/u);
  assert.doesNotMatch(byId("OFF-22200-f070917ec3").correctReason, /低於/u);
  assert.match(byId("OFF-22200-9a4b8b29f6").correctReason, /超過4公尺/u);
  assert.doesNotMatch(`${byId("OFF-22200-9a4b8b29f6").correctReason}${byId("OFF-22200-9a4b8b29f6").keyPoint}`, /4公尺以上/u);
  assert.match(byId("OFF-22200-c81a0a2ce2").sourceRefs.find((ref) => ref.sourceId === "osha-facilities-rules").locator, /配件組合/u);
  assert.doesNotMatch(JSON.stringify(byId("OFF-22200-c81a0a2ce2")), /配管/u);
  assert.match(byId("OFF-22200-ae2e044726").correctReason, /匯入.*10.*10⁶/u);
  assert.match(byId("OFF-22200-58ab0cc18e").correctReason, /200.*50%.*100/u);
  assert.match(byId("OFF-22200-ae565778b9").correctReason, /6,?000/u);
  for (const n of [318, 319, 320, 321, 322, 323, 324, 325, 326, 327, 328]) {
    const record = wi03Records[n - 1];
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "osha-facilities-rules" && /第\d+條/u.test(ref.locator)), `wi03 Q${n} needs article locator`);
  }
});

test("wi03 batch 7 uses live official injury-statistics sources and exact guide sections", () => {
  assert.equal(academicSourceRegistry["taiwan-osha-hand-loss-days-table"].url, "https://data.gov.tw/dataset/41485");
  assert.equal(academicSourceRegistry["taiwan-osha-occupational-injury-report-guide"].url, "https://isafe.osha.gov.tw/File/GetFile?fileName=%E8%81%B7%E7%81%BD%E5%A1%AB%E8%A1%A8%E8%AA%AA%E6%98%8E.pdf&orgFileName=%E8%81%B7%E7%81%BD%E5%A1%AB%E8%A1%A8%E8%AA%AA%E6%98%8E.pdf");
  const guideRef = (id) => wi03RecordsById.get(id).sourceRefs.find((ref) => ref.sourceId === "taiwan-osha-occupational-injury-report-guide");
  assert.match(guideRef("OFF-22200-486272d82b").locator, /壹、三、（三）/u);
  assert.match(guideRef("OFF-22200-58ab0cc18e").locator, /壹、四、（二）、2、（3）、B、II/u);
  assert.match(guideRef("OFF-22200-ae565778b9").locator, /壹、三、（二）.*雙眼.*壹、四、（二）、2、（2）.*6,000/u);
  assert.match(guideRef("OFF-22200-ad0c449e02").locator, /壹、三、（四）.*一日以上/u);
  assert.match(guideRef("OFF-22200-fe9c8d77b6").locator, /壹、三、（二）.*雙眼/u);
});

test("wi03 batch 7 status totals are thirty gradable and twenty independently excluded", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(300, 350), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 30, "excluded-no-valid-option": 20 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(300, 350), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "reviewed-conflict": 20, "screened-no-keyword-hit": 18, "reviewed-no-conflict": 12 });
});

test("wi03 batch 6 excludes every unsupported or non-unique official key", () => {
  const expected = [
    "OFF-22200-85ea2cca92",
    "OFF-22200-b214cddb9c",
    "OFF-22200-4bf3e0363d",
    "OFF-22200-3c80daf145",
    "OFF-22200-e62073f1a0",
    "OFF-22200-5b33a3d5da",
    "OFF-22200-5eeb8738d0",
    "OFF-22200-7b05e94954",
    "OFF-22200-0f6034bca3",
    "OFF-22200-df1305d919",
    "OFF-22200-4bc0d7f00c",
    "OFF-22200-49ce119d1b",
    "OFF-22200-146526c722",
    "OFF-22200-c4f54049b9",
    "OFF-22200-96aceda213",
    "OFF-22200-8016c07a0d",
    "OFF-22200-aa5b8fd217",
  ];
  for (const questionId of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(record.historicalGrading, undefined, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
});

test("wi03 batch 6 historical startup-mark grading separates contemporaneous and current official evidence", () => {
  const record = wi03RecordsById.get("OFF-22200-4a8fba6c60");
  assert.equal(record.conflictAdjudication, "reviewed-conflict");
  assert.equal(record.gradingStatus, "gradable");
  assert.equal(record.historicalGrading.basisDate, "2023-02-24");
  assert.equal(record.historicalGrading.currentLawDate, "2025-05-19");
  assert.equal(record.historicalGrading.basisSourceRef.sourceId, "kinmen-healthy-workplace-startup-mark-2023");
  assert.equal(record.historicalGrading.currentLawSourceRef.sourceId, "mohw-workplace-health-promotion-transition-2025-05-19");
  assert.notEqual(record.historicalGrading.basisSourceRef.sourceId.normalize("NFKC"), record.historicalGrading.currentLawSourceRef.sourceId.normalize("NFKC"));
  assert.deepEqual(academicSourceRegistry[record.historicalGrading.basisSourceRef.sourceId].evidenceDates, ["2023-02-24"]);
  assert.deepEqual(academicSourceRegistry[record.historicalGrading.currentLawSourceRef.sourceId].evidenceDates, ["2025-05-19"]);
  assert.equal(academicSourceRegistry[record.historicalGrading.currentLawSourceRef.sourceId].url, "https://www.mohw.gov.tw/cp-16-82527-1.html");
  assert.match(academicSourceRegistry[record.historicalGrading.currentLawSourceRef.sourceId].version, /2025-05-19/);
  assert.match(`${record.correctReason} ${record.conflictNote}`, /健康需求評估/);
  assert.match(record.conflictNote, /2025.*轉型|轉型.*2025/);
});

test("wi03 batch 6 preserves exact first-aid, physical-hazard, toxicology, and health-promotion conditions", () => {
  assert.match(wi03RecordsById.get("OFF-22200-ef521227e2").correctReason, /斷肢.*濕潤.*密封.*冰水|濕潤.*密封.*冰水.*斷肢/);
  assert.match(wi03RecordsById.get("OFF-22200-0f8a1d4247").correctReason, /C\s*=\s*λ\s*[×x]\s*f/);
  assert.match(wi03RecordsById.get("OFF-22200-78a3b86e86").correctReason, /T\^4|四次方/);
  assert.match(wi03RecordsById.get("OFF-22200-04aca5a838").correctReason, /90.*90.*93\s*dB/);
  assert.match(wi03RecordsById.get("OFF-22200-3939320c25").correctReason, /血紅素.*碳氧血紅素|碳氧血紅素.*血紅素/);
  assert.match(wi03RecordsById.get("OFF-22200-62acbf5027").correctReason, /18\.5.*<\s*24|18\.5.*未滿24/);
  assert.match(wi03RecordsById.get("OFF-22200-be09b8f9bb").correctReason, /第18條第1項第12款.*三人以上/);
});

test("wi03 batch 6 status totals record seventeen independent exclusions and one historical grade", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(250, 300), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "screened-no-keyword-hit": 29, "reviewed-conflict": 18, "reviewed-no-conflict": 3 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(250, 300), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 33, "excluded-no-valid-option": 17 });
});

test("wi03 batch 6 review never infers unsupported superlatives, taxonomies, or absent locator claims", () => {
  for (const questionId of ["OFF-22200-b214cddb9c", "OFF-22200-e62073f1a0", "OFF-22200-0f6034bca3", "OFF-22200-4bc0d7f00c", "OFF-22200-49ce119d1b", "OFF-22200-146526c722", "OFF-22200-c4f54049b9", "OFF-22200-8016c07a0d", "OFF-22200-aa5b8fd217"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.match(`${record.correctReason} ${record.conflictNote}`, /(?:未|無法|不足|欠缺).*(?:唯一|直接|精確|完整)|(?:唯一|直接|精確|完整).*(?:未|無法|不足|欠缺)/, questionId);
  }
});

test("wi03 batch 3 review keeps Halon-specific proof separate from generic extinguisher effects", () => {
  const record = wi03RecordsById.get("OFF-22200-b216ce0943");
  assert.equal(record.conflictAdjudication, "reviewed-conflict");
  assert.equal(record.gradingStatus, "excluded-no-valid-option");
  assert.match(record.optionReasons.A, /化學鏈反應/);
  assert.match(`${record.correctReason} ${record.optionReasons.B} ${record.optionReasons.C} ${record.conflictNote}`, /未.*Halon|Halon.*未/);
  assert.doesNotMatch(`${record.correctReason} ${record.optionReasons.B} ${record.optionReasons.C}`, /Halon.*(?:有|具有).*(?:冷卻|稀釋).*(?:滅火機制|效果)/);
});

test("wi03 batch 3 review preserves both roof actors and the excavation entry condition", () => {
  const q118 = wi03RecordsById.get("OFF-22200-cf90637fec");
  assert.equal(q118.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q118.correctReason} ${q118.conflictNote}`, /指派專人督導/);
  assert.match(`${q118.correctReason} ${q118.conflictNote}`, /屋頂作業主管.*指揮勞工作業/);
  assert.match(`${q118.correctReason} ${q118.conflictNote}`, /A.*C|C.*A/);

  const q126 = wi03RecordsById.get("OFF-22200-2c86679b44");
  assert.equal(q126.gradingStatus, "excluded-no-valid-option");
  for (const value of [q126.correctReason, q126.keyPoint, q126.conflictNote, q126.sourceRefs.find((ref) => ref.sourceId === "construction-safety-standards")?.locator]) {
    assert.match(value, /1\.5公尺/);
    assert.match(value, /使勞工進入開挖面作業/);
    assert.match(value, /簽認|專任工程人員|執業技師/);
  }
});

test("wi03 batch 3 review rejects false statutory hierarchy and CNS attribution", () => {
  const q119Locator = wi03RecordsById.get("OFF-22200-d2ef46b2ac").sourceRefs.find((ref) => ref.sourceId === "construction-safety-standards")?.locator;
  assert.match(q119Locator, /第20條第1款、第2款第3目、第5款/);
  assert.doesNotMatch(q119Locator, /第20條第1款、第3款、第5款/);

  const q121Locator = wi03RecordsById.get("OFF-22200-d046d08a94").sourceRefs.find((ref) => ref.sourceId === "construction-safety-standards")?.locator;
  assert.match(q121Locator, /第22條第1款、第4款至第6款、第8款/);
  assert.doesNotMatch(q121Locator, /第22條第1項、第2項/);

  const q134 = wi03RecordsById.get("OFF-22200-86272bc8e9");
  const q134Locator = q134.sourceRefs.find((ref) => ref.sourceId === "construction-safety-standards")?.locator;
  assert.match(q134Locator, /背負式安全帶.*堅固錨錠.*堅固物件.*安全母索/);
  assert.doesNotMatch(`${q134.correctReason} ${q134.keyPoint} ${q134.examTip} ${q134Locator}`, /CNS 14253-1/);
});

test("wi03 batch 3 review excludes unsupported scaffold and crane component comparisons", () => {
  for (const questionId of ["OFF-22200-545ff49bac", "OFF-22200-d0bec0c4f2"]) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.match(record.conflictNote, /2026-08-20/, questionId);
    assert.match(record.conflictNote, /未.*(?:逐一|直接|完整)|(?:逐一|直接|完整).*未/, questionId);
  }
  assert.doesNotMatch(wi03RecordsById.get("OFF-22200-545ff49bac").sourceRefs.find((ref) => ref.sourceId === "construction-safety-standards")?.locator, /第59條第1款、第2款：金屬配件/);
  assert.doesNotMatch(wi03RecordsById.get("OFF-22200-d0bec0c4f2").sourceRefs.find((ref) => ref.sourceId === "lifting-equipment-safety-rules")?.locator, /及吊掛規定/);
});

test("wi03 batch 1 pins exact electrical and formula authorities", () => {
  assert.equal(academicSourceRegistry["user-electrical-installation-rules"].version, "2025-05-09");
  assert.equal(academicSourceRegistry["machinery-equipment-safety-standard"].version, "2022-05-11");
  assert.equal(academicSourceRegistry["osha-facilities-rules-2024-08-01"].version, "2024-08-01（第57條、第116條沿用至2026-12-31）");
  assert.equal(academicSourceRegistry["fda-capacitor-guide"].version, "1987-10-23");
  assert.equal(academicSourceRegistry["us-osha-air-sampling-technical-manual"].checkedAt, "2026-08-20");

  const exactLocators = new Map([
    ["OFF-22200-456a18be68", ["osha-facilities-rules", "第3條：低壓為600伏特以下"]],
    ["OFF-22200-147484fb8e", ["osha-facilities-rules-2024-08-01", "第57條第1項至第3項：清掃、上油等作業之停機、上鎖標示及殘留能量控制（沿用至2026-12-31）"]],
    ["OFF-22200-c8f9b91f19", ["osha-facilities-rules-2024-08-01", "第116條第2款、第10款、第11款：禁止搭載及離座處置（沿用至2026-12-31）"]],
    ["OFF-22200-53e66e8f17", ["user-electrical-installation-rules", "第88條第2項第1款、附表八八之一：高靈敏度型額定靈敏度電流5、10、15、30毫安培"]],
    ["OFF-22200-c5d33612ca", ["user-electrical-installation-rules", "附表八八之一：高靈敏度型額定靈敏度電流5、10、15、30毫安培"]],
    ["OFF-22200-71a2751b12", ["user-electrical-installation-rules", "附表八八之一：高速型動作時間0.1秒以內"]],
    ["OFF-22200-c5396a601c", ["user-electrical-installation-rules", "第92條、附表九二：第三種接地、對地電壓150伏特以下為100歐姆以下"]],
    ["OFF-22200-594929392a", ["us-osha-air-sampling-technical-manual", "Appendix G, Equation G-1：24.46 L/mol at 25°C (298 K) and 760 mmHg"]],
    ["OFF-22200-6dd2f720c4", ["fda-capacitor-guide", "Theory, Equation (2)：Energy (J) = 1/2 × capacitance (F) × voltage² (V²)"]],
    ["OFF-22200-d8c40942b9", ["osha-facilities-rules-2024-08-01", "第57條第1項至第3項：停機、上鎖或標示及殘留能量控制（沿用至2026-12-31）"]],
    ["OFF-22200-ef219690f1", ["osha-facilities-rules", "第4條、第73條：離心機定義；離心機應設覆蓋及連鎖，覆蓋未完全關閉不得啟動"]],
  ]);
  for (const [questionId, [sourceId, locator]] of exactLocators) {
    assert.equal(wi03RecordsById.get(questionId).sourceRefs.find((ref) => ref.sourceId === sourceId)?.locator, locator, questionId);
  }

  const q22 = wi03RecordsById.get("OFF-22200-594929392a");
  assert.equal(q22.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q22.correctReason} ${q22.keyPoint} ${q22.conflictNote}`, /24\.45.*24\.46|24\.46.*24\.45/);
  const q40 = wi03RecordsById.get("OFF-22200-6dd2f720c4");
  assert.match(`${q40.correctReason} ${q40.keyPoint}`, /0\.5CV 2/);
  assert.match(`${q40.correctReason} ${q40.keyPoint}`, /½CV²/);
  assert.match(`${q40.correctReason} ${q40.keyPoint}`, /法拉.*伏特.*焦耳/);
});

test("wi03 batch 1 excludes Q28 instead of broadening the inspection-lamp rule", () => {
  const record = wi03RecordsById.get("OFF-22200-d1cb865466");
  assert.equal(record.conflictAdjudication, "reviewed-conflict");
  assert.equal(record.gradingStatus, "excluded-no-valid-option");
  assert.match(record.conflictNote, /2026-08-20/);
  assert.match(`${record.correctReason} ${record.keyPoint} ${record.conflictNote}`, /電氣設備/);
  assert.match(`${record.correctReason} ${record.keyPoint} ${record.conflictNote}`, /檢修工作所用之手提式照明燈/);
  assert.equal(
    record.sourceRefs.find((ref) => ref.sourceId === "osha-facilities-rules")?.locator,
    "第249條：良導體機器設備內之檢修工作所用之手提式照明燈不得超過24伏特，導線耐磨絕緣且不得有接頭",
  );
});

test("wi03 batch 1 gives Q34 exact fire, wet-hand, fuse, and room authorities", () => {
  assert.equal(academicSourceRegistry["us-osha-fuse-replacement-interpretation"].version, "2001-11-19");
  assert.equal(academicSourceRegistry["nasa-fuses-electric-shock-guide"].checkedAt, "2026-08-20");
  assert.equal(
    academicSourceRegistry["us-osha-portable-fire-extinguishers"].url,
    "https://www.osha.gov/etools/evacuation-plans-procedures/emergency-standards/portable-extinguishers/about",
  );
  assert.equal(
    academicSourceRegistry["avon-fire-rescue-extinguisher-guidance"].url,
    "https://www.avonfire.gov.uk/safety/businesses/fire-safety-guidance/fire-extinguishers/",
  );
  const record = wi03RecordsById.get("OFF-22200-bff9f198ec");
  const text = [record.correctReason, ...Object.values(record.optionReasons), record.keyPoint, record.examTip, ...record.sourceRefs.map((ref) => ref.locator)].join(" ");
  assert.equal(
    record.sourceRefs.find((ref) => ref.sourceId === "fire-safety-equipment-standards")?.locator,
    "第31條第1款：視潛在火災性質設置並核算最低滅火效能值；第2款：電氣設備使用處所每100平方公尺（含未滿）另設一滅火器",
  );
  assert.equal(
    record.sourceRefs.find((ref) => ref.sourceId === "us-osha-portable-fire-extinguishers")?.locator,
    "Extinguisher Basics, Types of fire extinguishers：Electrical Equipment Fires require an extinguisher labeled C；water conducts electricity and can cause electrocution",
  );
  assert.equal(
    record.sourceRefs.find((ref) => ref.sourceId === "avon-fire-rescue-extinguisher-guidance")?.locator,
    "Fire extinguishers, Foam：Foam fire extinguishers are for Class A and B fires and are not recommended for fires involving electricity",
  );
  assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "nasa-fuses-electric-shock-guide" && ref.locator.includes("wet or sweaty hands")));
  assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "us-osha-fuse-replacement-interpretation" && ref.locator.includes("Question 1")));
  assert.doesNotMatch(text, /另計電氣設備滅火效能值/);
  assert.doesNotMatch(text, /nonconductive|不導電/);
  assert.match(record.optionReasons.C, /並非.*一律|不等於.*一律|有限條件/);
});

test("wi03 batch 1 keeps Q43 and Q50 equipment scopes distinct and non-gradable", () => {
  const q43 = wi03RecordsById.get("OFF-22200-91496dd5f0");
  assert.equal(q43.conflictAdjudication, "reviewed-conflict");
  assert.equal(q43.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q43.correctReason} ${q43.keyPoint} ${q43.conflictNote}`, /衝剪機械|衝壓機械/);
  assert.match(`${q43.correctReason} ${q43.keyPoint} ${q43.conflictNote}`, /滑塊|刀具|撞錘/);
  assert.doesNotMatch(`${q43.correctReason} ${q43.keyPoint}`, /維持安全狀態/);
  assert.equal(
    q43.sourceRefs.find((ref) => ref.sourceId === "machinery-equipment-safety-standard")?.locator,
    "第3條第2款、第20條：衝剪機械危險或異常時以人為操作使滑塊、刀具或撞錘緊急停止；第20條限具有快速停止機構之衝壓機械",
  );

  const q50 = wi03RecordsById.get("OFF-22200-cfec17491b");
  assert.equal(q50.conflictAdjudication, "reviewed-conflict");
  assert.equal(q50.gradingStatus, "excluded-no-valid-option");
  assert.match(`${q50.correctReason} ${q50.keyPoint} ${q50.conflictNote}`, /堆高機/);
  assert.match(`${q50.correctReason} ${q50.keyPoint} ${q50.conflictNote}`, /制止運行.*保持停止/);
  assert.equal(
    q50.sourceRefs.find((ref) => ref.sourceId === "machinery-equipment-safety-standard")?.locator,
    "第75條：堆高機應具有制止運行及保持停止之制動裝置",
  );
});

test("wi03 batch 1 status totals reflect eight authority exclusions and one deletion", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(0, 50), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 41, "reviewed-conflict": 8, "reviewed-no-conflict": 1 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(0, 50), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 41, "excluded-no-valid-option": 8, "excluded-source-deleted": 1 },
  );
});

test("wi03 batch 1 preserves malformed wording and adjudicates deleted or stale constructs", () => {
  const q19 = wi03RecordsById.get("OFF-22200-f009a12ffa");
  assert.equal(q19.conflictAdjudication, "reviewed-no-conflict");
  assert.equal(q19.gradingStatus, "excluded-source-deleted");

  const q25 = wi03RecordsById.get("OFF-22200-53e66e8f17");
  assert.match(`${q25.correctReason} ${q25.keyPoint}`, /高感應型/);
  assert.match(`${q25.correctReason} ${q25.keyPoint}`, /高靈敏度/);

  const q37 = wi03RecordsById.get("OFF-22200-bcb57baecb");
  assert.equal(q37.conflictAdjudication, "reviewed-conflict");
  assert.equal(q37.gradingStatus, "excluded-no-valid-option");
  assert.match(q37.conflictNote, /2026-08-20/);
  assert.match(`${q37.correctReason} ${q37.keyPoint}`, /機械防爆.*特殊防爆|特殊防爆.*機械防爆/);
});

test("batch 2 prefix remains exactly 100 wi03 records and 571 cumulative authored inputs", () => {
  assert.equal(professional.length, 932);
  assert.equal(wi01.length, 375);
  assert.equal(wi02.length, 96);
  assert.equal(wi03.length, 461);
  assert.equal(wi01.filter((question) => question.explanationStatus === "full-v2").length, 375);
  assert.equal(wi02.filter((question) => question.explanationStatus === "full-v2").length, 96);
  assert.equal(wi03.slice(0, 100).filter((question) => question.explanationStatus === "full-v2").length, 100);
  assert.equal(wi03Batch1Records.length + wi03Batch2Records.length, 100);
  assert.equal(375 + 96 + 100, 571);
});

test("wi03 batch 9 completes questions 401 through 450 in exact official source order", () => {
  const batch = wi03.slice(400, 450);
  assert.ok(wi03Records.length >= 450);
  assert.equal(wi03Batch9Records.length, 50);
  assert.deepEqual(wi03Batch9Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch9Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), batch[index].options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(batch[index].sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing independent primary source`);
  }
  assert.equal(wi03.slice(450).filter((question) => question.explanationStatus === "full-v2").length, 11);
});

test("wi03 batch 9 excludes twenty-four unsupported or non-unique keys without historical grading", () => {
  const expected = [
    "OFF-22200-2d4e99a22d", "OFF-22200-d4de035ef1", "OFF-22200-7d6f81a503", "OFF-22200-3c44ab2c12",
    "OFF-22200-9a31ae5860", "OFF-22200-d51ace4277", "OFF-22200-be908d4379", "OFF-22200-c5188b106d",
    "OFF-22200-f194cf3d7e", "OFF-22200-5188bac72c", "OFF-22200-7a4f76a494", "OFF-22200-c56843d958",
    "OFF-22200-cffe5bd19d", "OFF-22200-7c2dd8840a", "OFF-22200-6b4f1e80cd", "OFF-22200-3b0aac7cfd",
    "OFF-22200-bdf9e4bec7", "OFF-22200-abb053346e", "OFF-22200-a0bfedcaa9", "OFF-22200-1c04a5b5a3",
    "OFF-22200-7da80fb10e", "OFF-22200-8a416d8c60", "OFF-22200-e1ed010c24", "OFF-22200-3278b9cfd4",
  ];
  for (const questionId of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(record.historicalGrading, undefined, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(400, 450), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 26, "excluded-no-valid-option": 24 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(400, 450), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "screened-no-keyword-hit": 26, "reviewed-conflict": 24 });
});

test("wi03 batch 9 preserves statutory actors, thresholds, formulas, and locators", () => {
  const byId = (id) => wi03RecordsById.get(id);
  assert.match(byId("OFF-22200-2d4e99a22d").correctReason, /動壓.*速度平方/u);
  assert.match(byId("OFF-22200-fd09184e5f").sourceRefs.find((ref) => ref.sourceId === "oxygen-deficiency-rules").locator, /第5條/u);
  assert.match(byId("OFF-22200-25adcad00c").correctReason, /40.*500/u);
  assert.match(byId("OFF-22200-c969dd8ea8").sourceRefs.find((ref) => ref.sourceId === "hazardous-machinery-inspection-rules-current").locator, /第81.*105.*129.*150條/u);
  assert.match(byId("OFF-22200-b9e8189611").correctReason, /95.*4小時.*115.*140.*4\s*m\/s²/u);
  assert.ok(byId("OFF-22200-1cb087bb64").sourceRefs.some((ref) => ref.sourceId === "us-osha-combustible-dust-shib"));
  assert.match(byId("OFF-22200-b062e5329c").optionReasons.A, /清洗.*藥膏/u);
  assert.ok(byId("OFF-22200-d6b99ba1b0").sourceRefs.some((ref) => ref.sourceId === "mohw-workplace-health-promotion-transition-2025-05-19"));
  assert.ok(byId("OFF-22200-d6b99ba1b0").sourceRefs.some((ref) => ref.sourceId === "taiwan-osha-workplace-health-program"));
});

test("wi03 batch 9 excluded records do not display propositions absent from their primary locators", () => {
  const byId = (id) => wi03RecordsById.get(id);
  const sourceText = (id) => byId(id).sourceRefs.filter((ref) => ref.sourceId !== "official-bank-22200-A15").map((ref) => ref.locator).join(" ");
  const optionsText = (id) => Object.values(byId(id).optionReasons).join(" ");
  assert.doesNotMatch(optionsText("OFF-22200-2d4e99a22d"), /吸入側通常.*全壓為負|排出側.*全壓通常為正/u);
  assert.doesNotMatch(optionsText("OFF-22200-d4de035ef1"), /同一直徑.*速度.*相同|逐段下降/u);
  assert.doesNotMatch(sourceText("OFF-22200-7d6f81a503"), /turns through the housing/iu);
  assert.doesNotMatch(optionsText("OFF-22200-7d6f81a503"), /入口沿軸向|出口沿切向|方向約成垂直/u);
  assert.doesNotMatch(sourceText("OFF-22200-3c44ab2c12"), /parallel to the shaft/iu);
  assert.doesNotMatch(optionsText("OFF-22200-3c44ab2c12"), /沿軸線進出|方向相同|垂直轉向/u);
  assert.match(byId("OFF-22200-9a31ae5860").optionReasons.A, /未.*直接|無法.*判定/u);
  assert.match(byId("OFF-22200-9a31ae5860").optionReasons.B, /未.*直接|無法.*判定/u);
  assert.match(byId("OFF-22200-9a31ae5860").optionReasons.D, /未.*直接|無法.*判定/u);
  assert.match(byId("OFF-22200-d51ace4277").optionReasons.B, /未.*檢點|沒有.*檢點/u);
  assert.doesNotMatch(sourceText("OFF-22200-be908d4379"), /低壓、隔離、遙控與接地等觸電防護原則/u);
  assert.match(sourceText("OFF-22200-7a4f76a494"), /第41條.*施工架.*組配.*拆除/u);
  assert.doesNotMatch(sourceText("OFF-22200-7a4f76a494"), /人員與工程控制分工/u);
  assert.doesNotMatch([
    byId("OFF-22200-7a4f76a494").correctReason,
    ...Object.values(byId("OFF-22200-7a4f76a494").optionReasons),
    sourceText("OFF-22200-7a4f76a494"),
    byId("OFF-22200-7a4f76a494").conflictNote,
  ].join(" "), /變更/u);
  assert.match(byId("OFF-22200-6b4f1e80cd").optionReasons.C, /未.*工作許可/u);
  assert.match(byId("OFF-22200-6b4f1e80cd").optionReasons.D, /未.*危害辨識/u);
  assert.doesNotMatch(sourceText("OFF-22200-8a416d8c60"), /general ventilation controls transmission/iu);
  assert.doesNotMatch(optionsText("OFF-22200-8a416d8c60"), /屬發生源控制|屬路徑控制|屬暴露者控制/u);
  assert.doesNotMatch(sourceText("OFF-22200-e1ed010c24"), /LEV captures at source/iu);
  assert.doesNotMatch(optionsText("OFF-22200-e1ed010c24"), /屬路徑控制|屬源頭工程控制/u);
});

test("wi03 batch 10 completes questions 451 through 461 in exact official source order", () => {
  const batch = wi03.slice(450, 461);
  assert.equal(wi03Records.length, 461);
  assert.equal(wi03Batch10Records.length, 11);
  assert.deepEqual(wi03Batch10Records.map((record) => record.questionId), batch.map((question) => question.id));
  for (const [index, record] of wi03Batch10Records.entries()) {
    const validation = validateFullExplanation(batch[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(batch[index].explanationStatus, "full-v2", batch[index].id);
    assert.deepEqual(Object.keys(record.optionReasons).sort(), batch[index].options.map((option) => option.id).sort(), record.questionId);
    for (const [optionId, reason] of Object.entries(record.optionReasons)) assert.ok(reason.trim().length >= 18, `${record.questionId} option ${optionId} reason too short`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === "official-bank-22200-A15"), `${record.questionId} missing bank locator`);
    assert.ok(batch[index].sourceRefs.some((ref) => ref.grade === "A" && ref.sourceId !== "official-bank-22200-A15"), `${record.questionId} missing independent primary source`);
  }
});

test("wi03 batch 10 excludes five non-unique or unsupported keys without historical grading", () => {
  const expected = [
    "OFF-22200-1cb210fd9e",
    "OFF-22200-9d61537987",
    "OFF-22200-11762fda7d",
    "OFF-22200-84db7546c0",
    "OFF-22200-e546d4bd4e",
  ];
  for (const questionId of expected) {
    const record = wi03RecordsById.get(questionId);
    assert.equal(record.conflictAdjudication, "reviewed-conflict", questionId);
    assert.equal(record.gradingStatus, "excluded-no-valid-option", questionId);
    assert.equal(record.historicalGrading, undefined, questionId);
    assert.match(record.conflictNote, /2026-08-21/, questionId);
  }
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(450, 461), (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])), { gradable: 6, "excluded-no-valid-option": 5 });
  assert.deepEqual(Object.fromEntries(Object.entries(Object.groupBy(wi03.slice(450, 461), (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])), { "reviewed-conflict": 5, "screened-no-keyword-hit": 6 });
});

test("wi03 batch 10 preserves exact actors, units, formulas, conditions, and evidence boundaries", () => {
  const byId = (id) => wi03RecordsById.get(id);
  assert.match(byId("OFF-22200-61aad9f6fe").correctReason, /不含.*受傷當日.*返工當日.*星期日.*休假日.*停工日/u);
  assert.match(byId("OFF-22200-8da1f6d1d4").correctReason, /死亡.*永久全失能.*永久部分失能.*暫時全失能/u);
  assert.match(byId("OFF-22200-b705c55d2a").correctReason, /%LEL.*校正氣體/u);
  assert.match(byId("OFF-22200-25387d93f2").correctReason, /V\s*dC\/dt.*G.*Q.*C.*C.*穩態.*C.*G\/Q/u);
  assert.match(byId("OFF-22200-7a7b35dd86").correctReason, /H[eₑ]?.*=.*K.*VP.*C[eₑ]?.*=.*1.*1\s*\+\s*K/u);
  assert.match(byId("OFF-22200-84db7546c0").conflictNote, /現行.*4\s*µm.*D/u);
  assert.match(byId("OFF-22200-e546d4bd4e").conflictNote, /A.*推拉式.*外裝式.*未.*直接|未.*直接.*A.*推拉式.*外裝式/u);
});

test("wi03 batch 10 cumulative grading and review assertions match the completed professional corpus", () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(officialAcademicQuestions, (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 1064, "excluded-no-valid-option": 252, "excluded-source-deleted": 12 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(professional, (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 735, "excluded-no-valid-option": 190, "excluded-source-deleted": 7 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03, (question) => question.gradingStatus)).map(([status, questions]) => [status, questions.length])),
    { gradable: 307, "excluded-no-valid-option": 149, "excluded-source-deleted": 5 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(officialAcademicQuestions, (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 966, "reviewed-conflict": 264, "reviewed-no-conflict": 98 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(professional, (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 638, "reviewed-conflict": 199, "reviewed-no-conflict": 95 },
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(Object.groupBy(wi03, (question) => question.lawReviewStatus)).map(([status, questions]) => [status, questions.length])),
    { "screened-no-keyword-hit": 284, "reviewed-conflict": 152, "reviewed-no-conflict": 25 },
  );
});

test("wi03, professional, and all-subject checkpoints are exactly 461/461, 932/932, and 1328/1328 after Task 6", () => {
  assert.equal(wi03.length, 461);
  assert.equal(wi03Records.length, 461);
  assert.equal(wi03.filter((question) => question.explanationStatus === "full-v2").length, 461);
  assert.equal(professional.length, 932);
  assert.equal(professional.filter((question) => question.explanationStatus === "full-v2").length, 932);
  assert.equal(officialAcademicQuestions.length, 1328);
  assert.equal(officialAcademicQuestions.filter((question) => question.explanationStatus === "full-v2").length, 1328);
});

test("wi03 milestone eventually completes all 461 remaining questions", () => {
  assert.equal(wi03.length, 461);
  assert.equal(
    wi03Records.length,
    461,
    `missing wi03 records:\n${wi03.filter((question) => !wi03Records.some((record) => record.questionId === question.id)).map((question) => question.id).join("\n")}`,
  );
  assert.equal(wi03.filter((question) => question.explanationStatus === "full-v2").length, 461);
});

test("full Task 5 milestone eventually completes all 932 professional questions", () => {
  assert.equal(professional.length, 932);
  assert.equal(professional.filter((question) => question.explanationStatus === "full-v2").length, 932);
});
