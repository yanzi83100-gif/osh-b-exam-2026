import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import records from "../data/explanations/90008.json" with { type: "json" };
import bank from "../data/official/90008-A16.json" with { type: "json" };
import { validateFullExplanation } from "../lib/explanations/schema.mjs";
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
} from "../lib/questions.mjs";
import {
  selectFormalAcademicExam,
  selectQuestions,
  selectWrongReviewQuestions,
} from "../lib/exam-logic.mjs";

const subject = officialAcademicQuestions.filter((question) => question.subjectCode === "90008");
const recordsById = new Map(records.map((record) => [record.questionId, record]));
const bankSourceId = "official-bank-90008-A16";
const questionByNumber = (number) => subject.find((question) => question.sourceQuestionNo === number);
const byNumber = (number) => recordsById.get(questionByNumber(number)?.id);

test("90008 honestly exposes 99 local A16 records without fabricating absent question 13", () => {
  assert.equal(bank.questions.length, 99);
  assert.deepEqual(bank.questions.map((question) => question.no), [
    ...Array.from({ length: 12 }, (_, index) => index + 1),
    ...Array.from({ length: 87 }, (_, index) => index + 14),
  ]);
  assert.equal(questionByNumber(13), undefined);
  assert.equal(subject.length, 99);
});

test("90008 completes all 99 renderable questions in exact A16 source order", () => {
  assert.equal(subject[0].category, "環境保護");
  assert.equal(
    records.length,
    99,
    `missing 90008 records:\n${subject.filter((question) => !recordsById.has(question.id)).map((question) => question.id).join("\n")}`,
  );
  assert.deepEqual(records.map((record) => record.questionId), subject.map((question) => question.id));

  for (const [index, record] of records.entries()) {
    const validation = validateFullExplanation(subject[index], record, academicSourceRegistry);
    assert.equal(validation.valid, true, validation.errors.join("\n"));
    assert.equal(subject[index].explanationStatus, "full-v2", subject[index].id);
  }
});

test("90008 independently analyzes A-D and never uses the bank PDF as substantive proof", () => {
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
    assert.ok(
      question.sourceRefs.some((ref) => ref.sourceId !== bankSourceId && (/(?:\.gov(?:\.tw)?|\.org|\.int)(?:\/|$)/u.test(new URL(ref.url).hostname) || ref.sourceId.startsWith("ipcc-"))),
      `${record.questionId} needs an official government or intergovernmental source`,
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
      const normalized = value.trim().replace(/\s+/gu, " ");
      assert.equal(ownersByText.get(normalized), undefined, `${record.questionId} ${field} duplicates another field`);
      ownersByText.set(normalized, `${record.questionId} ${field}`);
    }
  }
});

test("90008 excludes every non-gradable record from practice, formal, and wrong-review selectors", () => {
  const excludedIds = subject.filter((question) => !question.gradable).map((question) => question.id);
  assert.equal(excludedIds.length, 9, "five source-deleted and four independently unsupported A16 records must be non-gradable");

  for (const random of [0, 0.01, 0.25, 0.42, 0.73, 0.999999]) {
    const practice = new Set(selectQuestions(subject, {
      stage: "must-pass",
      exam: "academic",
      limit: subject.length,
      random: () => random,
    }).map((question) => question.id));
    const wrong = new Set(selectWrongReviewQuestions(subject, excludedIds, {
      limit: excludedIds.length,
      random: () => random,
    }).map((question) => question.id));
    const formal = new Set(selectFormalAcademicExam(officialAcademicQuestions, {
      random: () => random,
    }).map((question) => question.id));

    for (const id of excludedIds) {
      assert.equal(practice.has(id), false, `${id} practice leak at ${random}`);
      assert.equal(wrong.has(id), false, `${id} wrong-review leak at ${random}`);
      assert.equal(formal.has(id), false, `${id} formal leak at ${random}`);
    }
  }
});

test("90008 grading decisions and authority-sensitive locators remain explicit", () => {
  const report = getAcademicExplanationCoverage(subject);
  assert.deepEqual(report.gradingStatuses, {
    gradable: 90,
    "excluded-no-valid-option": 4,
    "excluded-source-deleted": 5,
  });
  assert.deepEqual(report.conflicts, {
    "screened-no-keyword-hit": 90,
    "reviewed-conflict": 7,
    "reviewed-no-conflict": 2,
  });

  assert.match(byNumber(9).sourceRefs[0].locator, /第3條/u);
  assert.match(byNumber(12).sourceRefs[0].locator, /第23條/u);
  assert.match(byNumber(68).sourceRefs[0].locator, /第37條.*第38條/u);
  assert.match(byNumber(84).sourceRefs[0].locator, /第7條第2項/u);
  assert.match(byNumber(86).sourceRefs[0].locator, /第20條/u);
  assert.match(byNumber(91).sourceRefs[0].locator, /第41條/u);
  assert.match(byNumber(94).sourceRefs[0].locator, /第10條/u);

  assert.equal(byNumber(15).sourceRefs[0].sourceId, "moenv-acid-rain-definition");
  assert.match(byNumber(15).sourceRefs[0].locator, /何謂酸雨.*pH.*[＜<]5\.0/u);
  assert.equal(byNumber(15).gradingStatus, undefined);
  assert.equal(byNumber(15).conflictAdjudication, undefined);
  assert.match(byNumber(6).sourceRefs[0].locator, /第11條第6款/u);
  assert.match(byNumber(28).sourceRefs.find((ref) => ref.sourceId === "air-pollution-control-act")?.locator ?? "", /第32條第1項第5款/u);
  assert.match(byNumber(37).sourceRefs[0].locator, /第16條第1項第2款/u);
  assert.match(byNumber(76).sourceRefs[0].locator, /第16條第1項第2款/u);
  assert.match(byNumber(90).sourceRefs[0].locator, /第38條第4項第3款至第5款/u);

  assert.equal(byNumber(49).sourceRefs[0].sourceId, "us-epa-pops-food-chain");
  assert.match(byNumber(49).sourceRefs[0].locator, /POPS and the Food Chain.*biomagnification/u);
  assert.equal(byNumber(58).sourceRefs[0].sourceId, "who-dioxins-food-exposure");
  assert.match(byNumber(58).sourceRefs[0].locator, /Key facts.*90%.*(?:food|食物)/u);
  assert.equal(byNumber(39).sourceRefs[0].sourceId, "moenv-pm25-smoke-controls");

  for (const [number, sourceId] of [
    [25, "us-epa-biochemical-oxygen-demand"],
    [33, "wra-national-water-use-report-2023"],
    [35, "us-epa-refrigerant-ozone"],
    [36, "who-environmental-noise-health"],
    [46, "moenv-household-waste-three-categories"],
    [51, "us-epa-energy-recovery-incineration"],
    [56, "us-epa-used-household-batteries"],
    [70, "air-pollution-control-enforcement-rules"],
    [74, "iaq-automatic-monitoring-rules"],
    [97, "ipcc-no-regrets-measures"],
  ]) {
    assert.equal(byNumber(number).sourceRefs[0].sourceId, sourceId, `Q${number} must cite substantive evidence`);
  }
  assert.match(byNumber(74).sourceRefs[0].locator, /第2條第2款及第14條第1款.*二氧化碳/u);
  assert.match(byNumber(33).sourceRefs[0].locator, /中文摘要.*供水來源主要為地面水.*水庫水.*河川水.*北、中、南、東及離島/u);
  assert.equal(academicSourceRegistry["wra-national-water-use-report-2023"].url, "https://web.wra.gov.tw/WraLib/wSite/books_96436");

  const q70 = byNumber(70);
  assert.equal(q70.gradingStatus, undefined);
  assert.deepEqual(q70.sourceRefs.slice(0, 4).map((ref) => ref.sourceId), [
    "air-pollution-control-enforcement-rules",
    "nera-ammonia-indophenol-method",
    "nera-odor-bag-method",
    "nera-opacity-image-method",
  ]);
  assert.match(q70.optionReasons.D, /第24條.*肉眼.*A221\.70B.*影像判定.*不可混稱/u);
  assert.match(q70.sourceRefs[3].locator, /A221\.70B.*攝影.*影像分析/u);
  assert.deepEqual(
    byNumber(64).sourceRefs.slice(0, 2).map((ref) => ref.sourceId),
    ["environmental-impact-assessment-act", "environmental-impact-assessment-rules"],
  );

  const q72 = byNumber(72);
  assert.equal(q72.gradingStatus, "excluded-source-deleted");
  assert.equal(q72.conflictAdjudication, "reviewed-conflict");
  assert.deepEqual(q72.sourceRefs.slice(0, 2).map((ref) => ref.sourceId), [
    "air-quality-standards-2012",
    "air-quality-standards-current",
  ]);
  assert.match(q72.sourceRefs[0].locator, /2012-05-14.*15\s*μg\/m³/u);
  assert.match(q72.sourceRefs[1].locator, /2024-09-30.*12\s*μg\/m³/u);
  assert.equal(academicSourceRegistry["environmental-basic-act"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=O0100001");
  assert.equal(academicSourceRegistry["environmental-education-act"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=O0120001");
  assert.equal(academicSourceRegistry["noise-control-standards"].url, "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=O0030006");
  assert.equal(academicSourceRegistry["iaq-automatic-monitoring-rules"].url, "https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg027121/ch07/type1/gov60/num24/Eg.htm");
  assert.equal(academicSourceRegistry["air-quality-standards-2012"].url, "https://enews.moenv.gov.tw/moenv-news/zh-tw/News/7677");
  assert.notEqual(academicSourceRegistry["air-quality-standards-2012"].url, academicSourceRegistry["air-quality-standards-current"].url);
  assert.equal(academicSourceRegistry["moenv-green-mark-products"].url, "https://greenlifestyle.moenv.gov.tw/greenLabel/GreenMarkIntroFirst");
});

test("90008 Q70 distinguishes legal naked-eye inspection from the image-analysis method", () => {
  const q70 = byNumber(70);
  assert.equal(q70.sourceRefs[0].sourceId, "air-pollution-control-enforcement-rules");
  assert.equal(q70.sourceRefs[3].sourceId, "nera-opacity-image-method");
  assert.match(q70.correctReason, /第24條.*B.*唯一錯誤/u);
  assert.match(q70.optionReasons.D, /第24條.*肉眼.*A221\.70B.*影像判定.*不可混稱/u);
});

test("90008 Q43 exam tip has balanced punctuation and the correct A-B-C distinction", () => {
  const q43 = byNumber(43);
  assert.doesNotMatch(q43.examTip, /「[^」]*「/u);
  assert.match(q43.examTip, /A、B.*容器.*運輸.*C.*不一定/u);
});

test("90008 Q50 exam tip explains the female-only blood-feeding distinction", () => {
  const q50 = byNumber(50);
  assert.match(q50.examTip, /只有雌.*吸血.*雄.*不吸血/u);
  assert.doesNotMatch(q50.examTip, /中午.*高峰/u);
});

test("90008 Q86 exam tip distinguishes instrument calibration from institutional permission", () => {
  const q86 = byNumber(86);
  assert.match(q86.examTip, /校正.*不等於.*第20條.*許可/u);
  assert.doesNotMatch(q86.examTip, /第3條/u);
});

test("90008 key points and exam tips are question-specific rather than numbered templates", () => {
  const genericKeyPoint = /^第\d+題核心考點：.*；須依定位來源判斷各選項。$/u;
  const genericExamTip = /^作答第\d+題時，先抓「.*」這個判準，再逐項排除不符合者。$/u;
  const boilerplateExamTip = /所對應的實質效果|檢查是否混淆概念|直接對上依據|先確認題幹問的是|代回題幹最吻合|作答界線可畫在這裡|本題應鎖定|由官方定位先得到|看到「.*」要聯想到本題|不要只憑語感|答案落在|核對選項時保留/u;
  const normalizedFrames = new Map();

  for (const record of records) {
    assert.doesNotMatch(record.keyPoint, genericKeyPoint, `${record.questionId} generic keyPoint`);
    assert.doesNotMatch(record.examTip, genericExamTip, `${record.questionId} generic examTip`);
    assert.doesNotMatch(record.examTip, boilerplateExamTip, `${record.questionId} recycled exam-tip frame`);
    for (const [field, value] of [["keyPoint", record.keyPoint], ["examTip", record.examTip]]) {
      const frame = value
        .replace(/第\d+題/gu, "第#題")
        .replace(/[A-DＡ-Ｄ0-9０-９]+/gu, "#")
        .replace(/[「」『』（）()，、；：。？！\s]/gu, "")
        .slice(0, 18);
      const owners = normalizedFrames.get(`${field}:${frame}`) ?? [];
      owners.push(record.questionId);
      normalizedFrames.set(`${field}:${frame}`, owners);
    }
  }

  for (const [frame, owners] of normalizedFrames) {
    assert.ok(owners.length <= 3, `${frame} is reused by ${owners.join(", ")}`);
  }
});

test("Task 6 final checkpoint retains 90008 and completes all 97 renderable 90009 records", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(report.subjects["90008"], { total: 99, fullV2: 99, incomplete: 0 });
  assert.deepEqual(report.subjects["90009"], { total: 97, fullV2: 97, incomplete: 0 });
  assert.equal(report.fullV2, 1328);
  assert.equal(report.incomplete, 0);
  assert.deepEqual(report.status, { "full-v2": 1328 });
});

test("coverage CLI keeps 90008 and the all-bank strict gate green", () => {
  const subjectGate = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "90008",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(subjectGate.status, 0, subjectGate.stderr || subjectGate.stdout);
  assert.match(subjectGate.stdout, /^90008: 99\/99 full-v2, 0 incomplete/m);

  const allGate = spawnSync(process.execPath, ["scripts/report-explanation-gaps.mjs", "--require-complete"], { encoding: "utf8" });
  assert.equal(allGate.status, 0, allGate.stderr || allGate.stdout);
  assert.match(allGate.stdout, /all subjects: 1328\/1328 full-v2, 0 incomplete/);
});
