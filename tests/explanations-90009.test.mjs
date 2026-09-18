import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import rawBank from "../data/official/90009-A11.json" with { type: "json" };
import records from "../data/explanations/90009.json" with { type: "json" };
import {
  getAcademicExplanationCoverage,
  officialAcademicQuestions,
  officialAcademicSourceInventory,
} from "../lib/questions.mjs";
import {
  selectFormalAcademicExam,
  selectQuestions,
  selectWrongReviewQuestions,
} from "../lib/exam-logic.mjs";
import { academicSourceRegistry } from "../lib/explanations/source-registry.mjs";
import { validateFullExplanation } from "../lib/explanations/schema.mjs";

const subject = officialAcademicQuestions.filter((question) => question.subjectCode === "90009");
const bankSourceId = "official-bank-90009-A11";

function byNumber(number) {
  const raw = rawBank.questions.find((question) => question.no === number);
  return subject.find((question) => question.id === `OFF-90009-${raw?.id}`);
}

test("90009 derives 97 renderable questions from 99 raw A11 records and two real image records", () => {
  assert.equal(rawBank.questions.length, 99);
  assert.deepEqual(
    rawBank.questions
      .filter((question) => question.images?.length || Object.values(question.optionImages ?? {}).flat().length)
      .map((question) => question.no),
    [69, 86],
  );
  assert.equal(officialAcademicSourceInventory.inventory["90009"], 99);
  assert.equal(subject.length, 97);
  assert.equal(byNumber(69), undefined);
  assert.equal(byNumber(86), undefined);
});

test("90009 completes every renderable question in exact A11 source order", () => {
  assert.equal(records.length, 97);
  assert.deepEqual(records.map((record) => record.questionId), subject.map((question) => question.id));

  for (let index = 0; index < records.length; index += 1) {
    const result = validateFullExplanation(subject[index], records[index], academicSourceRegistry);
    assert.deepEqual(result.errors, [], `${records[index].questionId}: ${result.errors.join("; ")}`);
    assert.equal(subject[index].explanationStatus, "full-v2");
  }
});

test("90009 independently analyzes A-D and uses substantive primary official evidence", () => {
  const ownersByText = new Map();
  for (const record of records) {
    assert.deepEqual(Object.keys(record.optionReasons).sort(), ["A", "B", "C", "D"]);
    assert.ok(record.correctReason.length >= 24, `${record.questionId} short correctReason`);
    assert.ok(record.keyPoint.length >= 16, `${record.questionId} short keyPoint`);
    assert.ok(record.examTip.length >= 16, `${record.questionId} short examTip`);
    assert.ok(record.sourceRefs.some((ref) => ref.sourceId === bankSourceId), `${record.questionId} lacks A11 provenance`);

    const substantive = record.sourceRefs.filter((ref) => ref.sourceId !== bankSourceId);
    assert.ok(substantive.length >= 1, `${record.questionId} uses only the bank PDF`);
    assert.ok(substantive.some((ref) => {
      const source = academicSourceRegistry[ref.sourceId];
      return source?.grade === "A" && source?.primaryOfficial === true;
    }), `${record.questionId} lacks primary grade-A evidence`);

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

test("90009 excludes every non-gradable record from practice, formal, and wrong-review selectors", () => {
  const excludedIds = subject.filter((question) => !question.gradable).map((question) => question.id);
  assert.ok(excludedIds.length > 0, "authority audit must retain explicit conservative exclusions");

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

test("90009 round-one audit excludes every scope-dependent or non-unique key", () => {
  const excludedNumbers = rawBank.questions
    .filter((raw) => byNumber(raw.no)?.gradingStatus === "excluded-no-valid-option")
    .map((raw) => raw.no);
  assert.deepEqual(excludedNumbers, [
    4, 27, 28, 31, 32, 34, 35, 37, 40, 43, 59, 60,
    61, 66, 67, 70, 71, 75, 76, 82, 83, 87, 94, 96, 99,
  ]);

  for (const number of [40, 43, 70, 87]) {
    assert.match(byNumber(number).explanationParts.conflictNote, /2026-08-21/u);
  }
  assert.match(byNumber(43).explanationParts.conflictNote, /費率.*效率.*負載.*氣候/u);
  assert.match(byNumber(70).explanationParts.conflictNote, /一般住宅.*高壓.*5月16日.*10月15日/u);
  assert.match(byNumber(87).explanationParts.conflictNote, /正午.*午夜.*無法/u);
  assert.equal(byNumber(16).gradable, true);
  assert.match(byNumber(16).explanationParts.correctReason, /electricity.*steam.*compressed air.*energy sources.*heat flow.*mechanisms/iu);
  assert.match(byNumber(16).explanationParts.optionReasons.D, /heat-transfer mechanism.*not an energy source/iu);
});

test("90009 round-one source audit pins retrieved content, applicability, and exact ebook pages", () => {
  const requiredPins = {
    "energy-admin-household-electricity-2025": [/住宅部門/u, /viewer第43頁.*印刷第39頁.*1至5級/u, /viewer第44頁.*印刷第40頁.*CSPF/u],
    "us-doe-eguide-energy-sources": [/ISO 50001/u, /electricity.*steam.*compressed air/iu],
    "us-doe-eguide-procurement": [/ISO 50001/u, /lifetime energy performance/iu],
    "us-doe-eguide-action-plans": [/ISO 50001/u, /planning.*implementing.*verifying/iu],
    "us-doe-frost-defrost-study": [/residential and commercial/iu, /hot gas bypass.*electric heaters.*energy inefficient/iu],
    "us-doe-office-energy-checklist": [/office/iu, /occupancy sensors.*copiers.*printers/iu],
    "us-doe-heat-flow": [/building/iu, /conduction.*convection.*radiation/iu],
    "us-doe-heat-pump-water-heaters": [/efficiency.*not.*operating-cost/iu, /move heat.*rather than generate.*many cases.*gas-fired.*significantly more energy efficient/iu],
    "us-doe-oled-glare": [/lighting/iu, /diffuse.*diffusers.*louvers.*glare/iu],
    "us-osha-carbon-monoxide-controls": [/enclosed.*vehicles/iu, /ventilation.*carbon monoxide detectors/iu],
  };

  for (const [sourceId, [scopePattern, contentPattern]] of Object.entries(requiredPins)) {
    const source = academicSourceRegistry[sourceId];
    assert.match(source?.scope ?? "", scopePattern, `${sourceId} lacks applicability scope`);
    assert.match((source?.contentPins ?? []).join(" | "), contentPattern, `${sourceId} lacks retrieved content pins`);
  }
  assert.doesNotMatch(
    `${academicSourceRegistry["us-doe-heat-pump-water-heaters"].scope} ${(academicSourceRegistry["us-doe-heat-pump-water-heaters"].contentPins ?? []).join(" ")}`,
    /location|climate|load|equipment conditions|site suitability|savings depend/iu,
  );

  const formerlyPageLess = [4, 5, 20, 27, 28, 31, 34, 37, 54, 60, 63, 64, 65, 67, 95];
  for (const number of formerlyPageLess) {
    for (const ref of byNumber(number).sourceRefs.filter((item) => item.sourceId === "energy-admin-household-electricity-2025")) {
      assert.match(ref.locator, /viewer第\d+(?:[–-]\d+)?頁.*印刷第\d+(?:[–-]\d+)?頁/u, `Q${number} still has a page-less ebook locator`);
    }
  }
  assert.ok(formerlyPageLess.some((number) => !byNumber(number).sourceRefs.some((ref) => ref.sourceId === "energy-admin-household-electricity-2025")));
  assert.ok(!records.some((record) => record.sourceRefs.some((ref) => ["us-doe-energy-management", "energy-star-commercial-refrigeration"].includes(ref.sourceId))));
});

test("90009 pins authority-sensitive numbers, units, and unsafe legacy advice", () => {
  assert.match(byNumber(1).sourceRefs[0].locator, /第2點第3款.*26℃/u);
  assert.match(byNumber(7).sourceRefs[0].locator, /第4條.*139年.*淨零/u);
  assert.match(byNumber(9).sourceRefs[0].locator, /第3條第6款.*1公噸/u);
  assert.match(byNumber(18).sourceRefs[0].locator, /夏月.*16:00.*22:00/u);
  assert.match(byNumber(24).sourceRefs[0].locator, /1度.*1\s*kWh/u);
  assert.match(byNumber(54).sourceRefs[0].locator, /1級.*CSPF.*愈高/u);
  assert.match(byNumber(58).sourceRefs[0].locator, /冷氣能力.*kW/u);
  assert.equal(byNumber(59).gradingStatus, "excluded-no-valid-option");
  assert.equal(byNumber(61).gradingStatus, "excluded-no-valid-option");
  assert.equal(byNumber(70).gradingStatus, "excluded-no-valid-option");
  assert.match(byNumber(73).explanationParts.correctReason, /水利署.*C.*良性循環/u);
  assert.equal(byNumber(76).gradingStatus, "excluded-no-valid-option");
  assert.match(byNumber(80).sourceRefs[0].locator, /1度.*1立方公尺.*1,?000公升/u);
  assert.equal(byNumber(83).gradingStatus, "excluded-no-valid-option");
  assert.match(byNumber(98).sourceRefs[0].locator, /第3條第1款/u);
});

test("90009 source registry URLs and locators point to the asserted first-party content", () => {
  const expectedUrls = {
    "energy-admin-business-ac-temperature": "https://law.moea.gov.tw/LawContent.aspx?id=GL000393",
    "energy-admin-energy-statistics-annual": "https://energy.moenv.gov.tw/energy-supply-demand/2406.html",
    "moenv-electricity-generation-mix": "https://energy.moenv.gov.tw/energy/electricity-generation-mix/2408.html",
    "commodity-inspection-act": "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0100001",
    "bsmi-hair-dryer-safety": "https://www.bsmi.gov.tw/wSite/ePaper/195/files/basic-html/page156.html",
    "us-access-board-elevator-doors": "https://www.access-board.gov/ada/",
    "us-doe-frost-defrost-study": "https://www.energy.gov/cmei/buildings/articles/analysis-frost-formation-and-novel-defrost-techniques-commercial",
    "us-doe-heat-pump-water-heaters": "https://www.energy.gov/cmei/femp/articles/heat-pump-water-heaters",
    "us-doe-eguide-energy-sources": "https://www1.eere.energy.gov/manufacturing/eguide/iso_step_2_2.html",
    "us-doe-eguide-performance-metrics": "https://www1.eere.energy.gov/manufacturing/eguide/foundational_step_2_7.html",
    "us-doe-eguide-procurement": "https://www1.eere.energy.gov/manufacturing/eguide/iso_step_3_7.html",
    "us-doe-eguide-action-plans": "https://www1.eere.energy.gov/manufacturing/eguide/iso_step_2_11.html",
    "taipower-summer-tariff-scopes": "https://hc2.taipower.com.tw/2289/2363/2388/2389/10732/normalPost",
    "us-doe-data-center-efficiency": "https://www.energy.gov/cmei/femp/2018-award-winning-champion-lessons-learned-case-study-us-department-energy-thomas",
    "us-doe-zeb-building-envelope": "https://www.energy.gov/cmei/buildings/zeb-technologies-building-envelope-architectural-considerations",
    "tfda-food-thawing": "https://www.ey.gov.tw/ofs/15881103EFD02C4/b337e321-0790-4a2e-a7bb-a6e9a9d8f8c7",
    "cdc-water-treatment-process": "https://www.cdc.gov/drinking-water/about/how-water-treatment-works.html",
    "taiwan-water-meter-unit": "https://www.water.gov.taipei/News_Content.aspx?n=30E4EDA27F6D9953&s=986FBA7FE9A45550&sms=87415A8B9CE81B16",
    "taichung-reclaimed-water-use": "https://www.taichung.gov.tw/8868/8872/9962/912244",
    "epa-watersense-home-maintenance": "https://www.epa.gov/watersense/home-maintenance",
    "epa-watersense-watering-tips": "https://www.epa.gov/watersense/watering-tips",
    "cdc-electrical-hazards-first-aid": "https://www.cdc.gov/natural-disasters/response/what-to-do-protect-yourself-from-electrical-hazards.html",
    "presidential-office-water-resources": "https://www.president.gov.tw/NEWS/14057",
  };

  for (const [sourceId, url] of Object.entries(expectedUrls)) {
    const source = academicSourceRegistry[sourceId];
    assert.equal(source?.url, url, `${sourceId} URL drifted`);
    assert.equal(source?.grade, "A", `${sourceId} is not grade A`);
    assert.equal(source?.primaryOfficial, true, `${sourceId} is not marked primary official evidence`);
  }

  assert.match(byNumber(30).sourceRefs[0].locator, /第6條第1項.*不得.*進入市場/u);
  assert.match(byNumber(35).sourceRefs[0].locator, /§407\.3\.3.*§407\.3\.5.*至少3秒/u);
  assert.equal(byNumber(40).gradingStatus, "excluded-no-valid-option");
  assert.match(byNumber(53).sourceRefs[0].locator, /第150頁.*第155頁.*易燃物/u);
  assert.match(byNumber(72).sourceRefs[0].locator, /hot aisles.*較暖溫度/u);
  assert.equal(byNumber(71).gradingStatus, "excluded-no-valid-option");
  assert.match(byNumber(83).sourceRefs[0].locator, /4[–-]60℃.*逾2小時/u);
  assert.match(byNumber(93).sourceRefs[0].locator, /coagulation.*sedimentation.*filtration.*未列boiling/u);
});

test("90009 key points and exam tips reject numbered and normalized reusable templates", () => {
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

test("Task 6 reaches strict 1328/1328 renderable coverage without changing 1330 raw inventory", () => {
  const report = getAcademicExplanationCoverage(officialAcademicQuestions);
  assert.deepEqual(report.subjects["90009"], { total: 97, fullV2: 97, incomplete: 0 });
  assert.equal(report.fullV2, 1328);
  assert.equal(report.incomplete, 0);
  assert.deepEqual(report.status, { "full-v2": 1328 });
  assert.equal(officialAcademicSourceInventory.total, 1330);
  assert.equal(officialAcademicSourceInventory.renderableTotal, 1328);
  assert.equal(officialAcademicSourceInventory.nonRenderable, 2);
});

test("strict subject and all-bank gap gates are both green after 90009", () => {
  const subjectGate = spawnSync(process.execPath, [
    "scripts/report-explanation-gaps.mjs",
    "--subject", "90009",
    "--require-complete",
  ], { encoding: "utf8" });
  assert.equal(subjectGate.status, 0, subjectGate.stderr || subjectGate.stdout);
  assert.match(subjectGate.stdout, /^90009: 97\/97 full-v2, 0 incomplete/m);

  const allGate = spawnSync(process.execPath, ["scripts/report-explanation-gaps.mjs", "--require-complete"], { encoding: "utf8" });
  assert.equal(allGate.status, 0, allGate.stderr || allGate.stdout);
  assert.match(allGate.stdout, /Source inventory: 1330 raw, 1328 renderable, 2 image-only excluded/);
  assert.match(allGate.stdout, /all subjects: 1328\/1328 full-v2, 0 incomplete/);
});
